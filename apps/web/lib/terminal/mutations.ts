import { useMutation, useQueries, useQuery, useInfiniteQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useMemo, useRef } from "react"
import { apiFetch, apiFetchRaw } from "@/lib/fetch"
import { fetchAiJobStatus } from "@/lib/terminal/ai-job-batch"
import { paneUpdatedAt } from "@/lib/terminal/pane-updated"
import { retryTerminalRead } from "@/lib/terminal/read-state"
import { whileSwitchingLanguage } from "@/lib/terminal/trace-queries"
import { useLanguageStore } from "@/lib/store/language.store"
import type { SupportedLanguage } from "@/lib/i18n/languages"
import { accountAiAllowanceKey } from "@/lib/account/ai-allowance"
import { clientRequestKeys } from "@/lib/query-keys"
import type { AudioOverviewMarkTiming, AudioOverviewTurn, AudioOverviewTurnCheck } from "@/lib/chat/mutations"
import { graphViewKeys } from "@/lib/graph-view/mutations"
import { getNotificationSocket } from "@/lib/notifications/socket"
import { useIsCaseRoomSubscribed } from "@/lib/cases/case-room"
import { useCanContributeToCase } from "@/lib/cases/permissions"
import type { CaseChangeSummary, ChangeSummaryDay } from "@/lib/terminal/change-summary"
import type { EditSession, EditsBeforeRun } from "@/lib/terminal/manual-edits"
import type {
  Annotation,
  PanelId,
  AuthorityKind,
  AuthorityStance,
  AnnotationKind,
  AnnotationTargetType,
  CaseFinding,
  CaseReconstruction,
  CaseSnapshot,
  CaseTheory,
  SnapshotRisk,
  DamageClaim,
  DamageClaimBody,
  DeadlineRule,
  DecisionRecord,
  FindingCategory,
  FindingTag,
  HearsayCategory,
  MissingEvidenceStatus,
  PresetValue,
  PrivilegeStatus,
  ProcedureSourceKind,
  ScreenPresetRow,
  SnapshotCustodyEvent,
  SnapshotEvidenceMatrixItem,
  TerminalCatalog,
  TerminalWorkspace,
  TheoryDiff,
  TheoryStance,
  Witness,
  WitnessStatus,
  WorkspaceLayout,
} from "@/lib/terminal/types"

export const terminalKeys = {
  all: ["terminal"] as const,
  catalog: () => [...terminalKeys.all, "catalog"] as const,
  // Case-scoped: each case gets its own cached list. `workspacesAll` is the shared prefix, used
  // only for invalidating every case's cached list after a mutation (React Query's
  // invalidateQueries prefix-matches by default) since a create/update/delete doesn't otherwise
  // know which case's list is currently on screen.
  workspacesAll: () => [...terminalKeys.all, "workspaces"] as const,
  workspaces: (caseId: string) => [...terminalKeys.all, "workspaces", caseId] as const,
  // Prefix shared by every screenCount's cached list, for invalidating all of them after a
  // create/delete (mirrors workspacesAll's same reasoning) — a mutation doesn't know which
  // screenCount is currently on screen.
  screenPresetsAll: () => [...terminalKeys.all, "screen-presets"] as const,
  screenPresets: (screenCount: number) => [...terminalKeys.all, "screen-presets", screenCount] as const,
  // With the app's language last, since a KR case's panes come back in it (ilovelawyer-api#963). Without
  // it, the prefix of every language's snapshot of the case, for invalidating and patching them all.
  snapshot: (caseId: string, language?: SupportedLanguage) =>
    [...terminalKeys.all, "snapshot", caseId, ...(language ? [language] : [])] as const,
  timeline: (caseId: string) =>
    [...terminalKeys.all, "timeline", caseId] as const,
  rules: () => [...terminalKeys.all, "procedure-rules"] as const,
  aiJob: (caseId: string, kind: AiGenerationKind) =>
    [...terminalKeys.all, "ai-job", caseId, kind] as const,
  theoryDiff: (caseId: string, theoryAId: string, theoryBId: string) =>
    [...terminalKeys.all, "theory-diff", caseId, ...[theoryAId, theoryBId].sort()] as const,
  annotations: (caseId: string, targetType: string, targetId: string) =>
    [...terminalKeys.all, "annotations", caseId, targetType, targetId] as const,
  caseBriefHistory: (caseId: string) =>
    [...terminalKeys.all, "case-brief-history", caseId] as const,
  latestAudioOverview: (caseId: string) =>
    [...terminalKeys.all, "latest-audio-overview", caseId] as const,
  audioOverviewHistory: (caseId: string) =>
    [...terminalKeys.all, "audio-overview-history", caseId] as const,
  changeSummaries: (caseId: string) => [...terminalKeys.all, "change-summaries", caseId] as const,
}

/** Mirrors ilovelawyer-api's AI_GENERATION_KINDS (src/constants/ai-generation-kinds.ts). */
export type AiGenerationKind =
  | "redTeam"
  | "caseReconstruction"
  | "caseRefresh"
  | "contradictions"
  | "caseStrategy"
  | "caseFinding"
  | "weaknessRegenerate"
  | "strengthRegenerate"
  | "legalIssueRegenerate"
  | "lawPrecedentRegenerate"
  | "attackRegenerate"
  | "defenseRegenerate"
  | "witnessRefresh"
  | "damagesRefresh"
  | "caseOutlook"
  | "mindMap"
  | "audioOverviewScript"
  | "citationExpand"
  | "caseTheoryPropose"
  | "theoryDiff"
  | "caseReconstructionScenes"
  | "caseReconstructionEvents"
  | "timelineGenerate"
  | "caseStrategyRefresh"
  | "witnessScoring"
  | "witnessExtract"
  | "damagesExtract"
  | "claimExtract"
  | "citationGrounds"
  | "mindMapExpand"
  | "caseMindMap"
  | "missingEvidence"

export interface AiJobStatus {
  status: "IN_PROGRESS" | "DONE" | "FAILED"
  startedAt: string
  finishedAt: string | null
  error: string | null
  /** How far an IN_PROGRESS job has got (ilovelawyer-api's AiGenerationJob.stage) — null until it
   * reports one, and always null for kinds that don't report stages. Chat-backed generations
   * (Audio Overview's script, Mind Map) go null → "answering" → "extras"; see AiJobStage. */
  stage?: AiJobStage | null
  /** The case analysis ("caseRefresh") only: when each of its steps last made its pane's content
   * (ISO times by step name) — see pane-updated.ts. */
  stepRanAt?: Record<string, string>
}

/** Chat Wonder's progress through a locked chat turn: null while it reads the case,
 * "answering" once the reply starts streaming, "extras" once the reply is done and the second
 * model call (the one that writes the audio overview script / mind map) is running. The case
 * analysis ("caseRefresh") reports which wave it's on instead — see case-refresh-stage.ts. */
export type AiJobStage = "answering" | "extras" | "wave2" | "wave3"

/** ai-job:started/progress/done/failed payload — mirrors ilovelawyer-api's AiJobSocketPayload
 * (lib/socket.ts), pushed to case:<caseId> by AiGenerationLockSvc.begin()/finish(), the single
 * choke point every one of AiGenerationQueue's 8 kinds (including the auto-triggered
 * casePostExtraction, which resolves to the "caseRefresh" lock kind) funnels through. */
interface AiJobSocketPayload {
  caseId: string
  kind: AiGenerationKind
  status: AiJobStatus["status"]
  startedAt: string
  finishedAt: string | null
  error: string | null
  stage?: AiJobStage | null
}

const AI_JOB_SOCKET_EVENTS = ["ai-job:started", "ai-job:progress", "ai-job:done", "ai-job:failed"] as const

/** How often a job cached as IN_PROGRESS is re-read — see useAiJobStatus. */
const AI_JOB_RUNNING_POLL_MS = 5_000

/** Whether a Generate/Refresh/Scan action is currently running for this case, regardless of who
 * triggered it or when — a page refresh mid-generation otherwise looks idle even though the
 * server-side call is still going (see AiGenerationJob). Always enabled while mounted, not just
 * after a click, so a fresh page load immediately shows the real state. Invalidates the snapshot
 * query the moment status flips to DONE, so a viewer who didn't click Generate themselves (a
 * second tab, or one who refreshed mid-run) still sees the fresh content land without a manual
 * refresh — every current caller wants this, so it's built in rather than left as an opt-in
 * callback.
 *
 * No polling. One fetch on mount (staleTime 0 opts out of the app's 5-minute default — see
 * providers.tsx), then purely event-driven: ai-job:started/done/failed (AI_JOB_SOCKET_EVENTS,
 * pushed to case:<caseId> by AiGenerationLockSvc.begin()/finish(), see useCaseRoom) patches this
 * query's cache directly, on EVERY viewer of this case's Terminal — not just whoever clicked
 * Generate/Refresh. Two non-polling reconciliation paths cover what a poll used to catch:
 *   1. Below — a fresh refetch the moment this case's room join is confirmed, closing the gap
 *      between the initial fetch (which can race a job that started a moment earlier) and the
 *      socket actually being ready to receive events for it.
 *   2. useNotificationSocket's reconnect handler invalidates every mounted ai-job query — a
 *      dropped/reconnected socket, or a Next soft navigation that reuses this page without truly
 *      remounting it, refetches once on that event instead of on a timer.
 * The one exception: while the cached job is IN_PROGRESS it is re-read every
 * AI_JOB_RUNNING_POLL_MS, so a done push that never arrives can't leave a panel stuck on the old
 * results until a reload (Damages and the timeline in the R v Doyle QA run). Idle, it never polls. */
export function useAiJobStatus(caseId: string, kind: AiGenerationKind) {
  const queryClient = useQueryClient()
  const pushLive = useIsCaseRoomSubscribed(caseId)
  const query = useQuery({
    queryKey: terminalKeys.aiJob(caseId, kind),
    queryFn: () => fetchAiJobStatus(caseId, kind),
    enabled: !!caseId,
    staleTime: 0,
    refetchInterval: (q) => (q.state.data?.status === "IN_PROGRESS" ? AI_JOB_RUNNING_POLL_MS : false),
  })

  const prevStatus = useRef(query.data?.status)
  useEffect(() => {
    if (prevStatus.current === "IN_PROGRESS" && query.data?.status === "DONE") {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    }
    prevStatus.current = query.data?.status
  }, [query.data?.status, caseId, queryClient])

  const wasPushLive = useRef(pushLive)
  useEffect(() => {
    if (!wasPushLive.current && pushLive) {
      queryClient.invalidateQueries({ queryKey: terminalKeys.aiJob(caseId, kind) })
    }
    wasPushLive.current = pushLive
  }, [pushLive, caseId, kind, queryClient])

  useEffect(() => {
    if (!caseId) return
    const socket = getNotificationSocket()

    const onEvent = (payload: AiJobSocketPayload) => {
      if (payload.caseId !== caseId || payload.kind !== kind) return
      queryClient.setQueryData<AiJobStatus>(terminalKeys.aiJob(caseId, kind), (prev) => ({
        status: payload.status,
        startedAt: payload.startedAt,
        finishedAt: payload.finishedAt,
        error: payload.error,
        stage: payload.stage ?? null,
        // The push doesn't carry the analysis's step times: keep the last ones read, and read the
        // new ones once the run ends.
        ...(prev?.stepRanAt ? { stepRanAt: prev.stepRanAt } : {}),
      }))
      if (kind === "caseRefresh" && payload.status !== "IN_PROGRESS") {
        void queryClient.invalidateQueries({ queryKey: terminalKeys.aiJob(caseId, kind) })
      }
    }

    AI_JOB_SOCKET_EVENTS.forEach((event) => socket.on(event, onEvent))
    return () => {
      AI_JOB_SOCKET_EVENTS.forEach((event) => socket.off(event, onEvent))
    }
  }, [caseId, kind, queryClient])

  return query
}

/** Each pane's own Regenerate: the route it calls and the job kind it runs under. Every route
 * answers at once with the job it started (202), and the pane follows that kind — so it can tell
 * its own run from the case analysis ("caseRefresh") that also rewrites it. */
const PANE_REGENERATE = {
  outlook: { path: "/outlook/generate", kind: "caseOutlook" },
  strategy: { path: "/strategy/refresh", kind: "caseStrategyRefresh" },
  timeline: { path: "/timeline/generate", kind: "timelineGenerate" },
  contradictions: { path: "/evidence/contradictions/scan", kind: "contradictions" },
  missingEvidence: { path: "/evidence/missing/regenerate", kind: "missingEvidence" },
  legalIssues: { path: "/findings/regenerate", kind: "legalIssueRegenerate", body: { category: "LEGAL_ISSUE" } },
  strengths: { path: "/findings/regenerate", kind: "strengthRegenerate", body: { category: "STRENGTH" } },
  weaknesses: { path: "/findings/regenerate", kind: "weaknessRegenerate", body: { category: "WEAKNESS" } },
  attack: { path: "/findings/regenerate", kind: "attackRegenerate", body: { category: "ATTACK_STRATEGY" } },
  defense: { path: "/findings/regenerate", kind: "defenseRegenerate", body: { category: "DEFENSE_STRATEGY" } },
  // New authorities for the Legal Issues as they stand (UK and PH; the API refuses it on KR).
  lawPrecedent: { path: "/authorities/regenerate", kind: "lawPrecedentRegenerate" },
  witnesses: { path: "/witnesses/refresh", kind: "witnessRefresh" },
  damages: { path: "/damages/refresh", kind: "damagesRefresh" },
  reconstruction: { path: "/reconstruction/generate", kind: "caseReconstruction" },
  theory: { path: "/theories/propose", kind: "caseTheoryPropose" },
  redTeam: { path: "/red-team/generate", kind: "redTeam" },
  audioOverview: { path: "/audio-overview/generate", kind: "audioOverviewScript" },
} as const satisfies Record<string, { path: string; kind: AiGenerationKind; body?: Record<string, string> }>

export type PaneRegenerateAction = keyof typeof PANE_REGENERATE

/** A pane's own Regenerate, as the shared RegenerateButton reads it. `running`: this pane's own
 * job; `busy`: the case analysis is running and about to rewrite the pane anyway (the button is
 * disabled, and the API would refuse with a 409). Regenerating one pane never updates the panes
 * built on it — they catch up at the next "Refresh analysis". When the pane's job finishes, the
 * snapshot reloads (useAiJobStatus) and so do the graph views the findings and witness panes read.
 * `readOnly`: a view-only person on a confidential case — every one of these routes takes edit
 * access, so the button is disabled rather than left to fail. */
export function usePaneRegenerate(caseId: string, action: PaneRegenerateAction) {
  const queryClient = useQueryClient()
  const readOnly = !useCanContributeToCase(caseId)
  const config: { path: string; kind: AiGenerationKind; body?: Record<string, string> } = PANE_REGENERATE[action]
  const job = useAiJobStatus(caseId, config.kind)
  const busy = useAnalysisRefreshing(caseId)
  const mutation = useMutation({
    mutationFn: () =>
      apiFetch<AiJobStatus | null>(`/api/my-cases/${caseId}${config.path}`, {
        method: "POST",
        ...(config.body ? { body: JSON.stringify(config.body) } : {}),
      }),
    onSuccess: (status) => {
      if (status) queryClient.setQueryData(terminalKeys.aiJob(caseId, config.kind), status)
      else queryClient.invalidateQueries({ queryKey: terminalKeys.aiJob(caseId, config.kind) })
    },
  })
  const prevStatus = useRef(job.data?.status)
  useEffect(() => {
    if (prevStatus.current === "IN_PROGRESS" && job.data?.status === "DONE") {
      queryClient.invalidateQueries({ queryKey: graphViewKeys.all(caseId) })
    }
    prevStatus.current = job.data?.status
  }, [job.data?.status, caseId, queryClient])
  const error = mutation.error as (Error & { status?: number }) | null
  return {
    start: () => mutation.mutate(),
    running: mutation.isPending || job.data?.status === "IN_PROGRESS",
    busy,
    readOnly,
    failed: mutation.isError || job.data?.status === "FAILED",
    errorStatus: error?.status ?? null,
  }
}

export type PaneRegenerate = ReturnType<typeof usePaneRegenerate>

/** Which pane each pane-run job kind belongs to — mirrors ilovelawyer-api's PANE_REGENERATE_KINDS.
 * A pane run and the case analysis never overlap (ADR 0018): while one of these is running,
 * "Refresh analysis" waits, and its tooltip names the pane. */
const PANE_JOB_PANEL: Partial<Record<AiGenerationKind, PanelId>> = {
  caseOutlook: "command",
  caseStrategyRefresh: "procedure",
  timelineGenerate: "evidence",
  contradictions: "evidence",
  missingEvidence: "evidence",
  legalIssueRegenerate: "legalIssues",
  strengthRegenerate: "strengths",
  weaknessRegenerate: "weaknesses",
  attackRegenerate: "attackStrategy",
  defenseRegenerate: "defenseStrategy",
  lawPrecedentRegenerate: "law",
  witnessRefresh: "witnesses",
  damagesRefresh: "damages",
  caseReconstruction: "caseReconstruction",
  caseTheoryPropose: "theories",
  caseMindMap: "mindMap",
  redTeam: "redTeam",
  audioOverviewScript: "audioOverview",
}
const PANE_JOB_KINDS = Object.keys(PANE_JOB_PANEL) as AiGenerationKind[]

/** The pane whose own Regenerate is running on this case, or null. Reads the same job-status cache
 * entries useAiJobStatus uses (same keys and endpoint), so a mounted pane's live socket updates
 * show here too; a running one is re-read every 5 seconds like useAiJobStatus does. During the case
 * analysis its own steps hold some of these kinds too — the header checks the analysis first, so
 * that never reads as a pane run. */
export function useRunningPaneRegenerate(caseId: string): PanelId | null {
  const results = useQueries({
    queries: PANE_JOB_KINDS.map((kind) => ({
      queryKey: terminalKeys.aiJob(caseId, kind),
      queryFn: () => fetchAiJobStatus(caseId, kind),
      enabled: !!caseId,
      staleTime: 0,
      refetchInterval: (q: { state: { data?: AiJobStatus | null } }) => (q.state.data?.status === "IN_PROGRESS" ? AI_JOB_RUNNING_POLL_MS : false),
    })),
  })
  const index = results.findIndex((result) => result.data?.status === "IN_PROGRESS")
  return index === -1 ? null : (PANE_JOB_PANEL[PANE_JOB_KINDS[index]!] ?? null)
}

/** Panes the case analysis rewrites — loading for its whole run (ADR 0018). Law & Precedent
 * follows Legal Issues, whose findings are its grounds. */
const ANALYSIS_PANES: readonly PanelId[] = [...new Set([...Object.values(PANE_JOB_PANEL), "law"] as PanelId[])]
/** Background jobs outside the pane runs that also put panes in their loading state. */
const BACKGROUND_JOB_PANELS: Partial<Record<AiGenerationKind, readonly PanelId[]>> = {
  caseFinding: ["legalIssues", "law", "strengths", "weaknesses", "attackStrategy", "defenseStrategy"],
  witnessExtract: ["witnesses"],
  witnessScoring: ["witnesses"],
  damagesExtract: ["damages"],
}
const LOADING_JOB_KINDS = [
  "caseRefresh",
  ...PANE_JOB_KINDS,
  ...(Object.keys(BACKGROUND_JOB_PANELS) as AiGenerationKind[]),
] as AiGenerationKind[]

/** The panes showing their loading state right now — during the case analysis, a pane's own
 * Regenerate, or a background update — so the Panel Library can mark them "Updating…" as the
 * panes do. Same job-status cache entries as useAiJobStatus. */
export function useLoadingPanes(caseId: string): ReadonlySet<PanelId> {
  const results = useQueries({
    queries: LOADING_JOB_KINDS.map((kind) => ({
      queryKey: terminalKeys.aiJob(caseId, kind),
      queryFn: () => fetchAiJobStatus(caseId, kind),
      enabled: !!caseId,
      staleTime: 0,
      refetchInterval: (q: { state: { data?: AiJobStatus | null } }) => (q.state.data?.status === "IN_PROGRESS" ? AI_JOB_RUNNING_POLL_MS : false),
    })),
  })
  const key = LOADING_JOB_KINDS.filter((_, i) => results[i]?.data?.status === "IN_PROGRESS").join(",")
  return useMemo(() => {
    const running = new Set(key ? key.split(",") : [])
    const panes = new Set<PanelId>()
    if (running.has("caseRefresh")) ANALYSIS_PANES.forEach((pane) => panes.add(pane))
    for (const kind of running) {
      const pane = PANE_JOB_PANEL[kind as AiGenerationKind]
      if (pane) panes.add(pane)
      if (kind === "legalIssueRegenerate") panes.add("law")
      BACKGROUND_JOB_PANELS[kind as AiGenerationKind]?.forEach((p) => panes.add(p))
    }
    return panes
  }, [key])
}

/** When each pane's content was last made — by the case analysis or the pane's own Regenerate —
 * for the "Updated 2 hr. ago" line in its header. Reads the same job-status cache entries the
 * panes and useRunningPaneRegenerate use, so it adds no requests. */
export function usePaneUpdatedAt(caseId: string): Partial<Record<PanelId, string>> {
  const results = useQueries({
    queries: UPDATED_JOB_KINDS.map((kind) => ({
      queryKey: terminalKeys.aiJob(caseId, kind),
      queryFn: () => fetchAiJobStatus(caseId, kind),
      enabled: !!caseId,
      staleTime: 0,
      refetchInterval: (q: { state: { data?: AiJobStatus | null } }) => (q.state.data?.status === "IN_PROGRESS" ? AI_JOB_RUNNING_POLL_MS : false),
    })),
  })
  const key = JSON.stringify(results.map((r) => [r.data?.status ?? null, r.data?.finishedAt ?? null, r.data?.stepRanAt ?? null]))
  return useMemo(() => {
    const [refresh, ...runs] = JSON.parse(key) as [AiJobStatus["status"] | null, string | null, Record<string, string> | null][]
    return paneUpdatedAt(
      refresh?.[2],
      runs.flatMap(([status, finishedAt], i) => {
        if (status !== "DONE") return []
        const kind = PANE_JOB_KINDS[i]!
        const pane = PANE_JOB_PANEL[kind]!
        // Law & Precedent follows Legal Issues, whose findings are its grounds.
        return [{ panes: kind === "legalIssueRegenerate" ? [pane, "law" as PanelId] : [pane], finishedAt }]
      }),
    )
  }, [key])
}
const UPDATED_JOB_KINDS = ["caseRefresh", ...PANE_JOB_KINDS] as AiGenerationKind[]

/** A job kind from a 409 PANE_REGENERATING (the API's details.kind), as the pane it belongs to. */
export function paneForJobKind(kind: unknown): PanelId | null {
  return typeof kind === "string" ? (PANE_JOB_PANEL[kind as AiGenerationKind] ?? null) : null
}

/** The Terminal's "Refresh analysis" button: runs the whole case analysis (the same queued
 * caseRefresh job a document change starts) even when no document changed. The 202 carries the
 * new IN_PROGRESS job, written straight into the job-status cache so the button and every pane
 * switch to "updating" at once rather than on the next status read. A 409 means a run is already
 * going; a 403, that the user can't edit the case. */
export function useRefreshAnalysisMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    // `full` reruns every step, the ones whose inputs haven't changed included (they're skipped
    // otherwise), and re-reads every document's damages.
    mutationFn: (opts?: { full?: boolean }) =>
      apiFetch<AiJobStatus | null>(`/api/my-cases/${caseId}/refresh`, {
        method: "POST",
        ...(opts?.full ? { body: JSON.stringify({ full: true }) } : {}),
      }),
    onSuccess: (status) => {
      if (status) queryClient.setQueryData(terminalKeys.aiJob(caseId, "caseRefresh"), status)
      else queryClient.invalidateQueries({ queryKey: terminalKeys.aiJob(caseId, "caseRefresh") })
    },
    // The account-level locked banner/dropdown read useAccountAiAllowanceQuery, which this refresh
    // just flipped locked server-side — refetch now instead of waiting for the next natural refetch.
    onError: (error: unknown) => {
      const code = (error as { code?: string } | null)?.code
      if (code === "ACCOUNT_ALLOWANCE_REACHED" || code === "PLAN_TRIAL_ENDED") {
        void queryClient.invalidateQueries({ queryKey: accountAiAllowanceKey })
      }
      // A client engagement's workspace copy whose AI budget is spent: refresh its meter.
      if (code === "ENGAGEMENT_AI_BUDGET_SPENT") void queryClient.invalidateQueries({ queryKey: clientRequestKeys.all })
    },
  })
}

/** Whether the case's analysis refresh ("Updating analysis…" in the Terminal header) is running.
 * It rewrites Strengths, Weaknesses, Red Team, the AI draft theory, Case Reconstruction (unless
 * edited) and the timeline, so those panes show an updating note and hold their Regenerate. */
export function useAnalysisRefreshing(caseId: string): boolean {
  return useAiJobStatus(caseId, "caseRefresh").data?.status === "IN_PROGRESS"
}

export function useTerminalCatalogQuery() {
  return useQuery({
    queryKey: terminalKeys.catalog(),
    queryFn: () => apiFetch<TerminalCatalog>("/api/terminal/catalog"),
    retry: retryTerminalRead,
  })
}

// Layouts are shared by everyone on the case, so another member's rename, new tab or deletion has
// to reach this window without a reload: re-fetched on focus and on this interval. Only the list
// (names, which tabs exist) is picked up live — the open tab's panes aren't re-hydrated under
// the person working in them; re-selecting the tab or reloading does that.
const WORKSPACES_POLL_MS = 15_000

export function useTerminalWorkspacesQuery(caseId: string) {
  return useQuery({
    queryKey: terminalKeys.workspaces(caseId),
    queryFn: () => apiFetch<TerminalWorkspace[]>(`/api/terminal/workspaces?caseId=${caseId}`),
    enabled: !!caseId,
    retry: retryTerminalRead,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: WORKSPACES_POLL_MS,
  })
}

// Backstop for the same reason as AI_JOB_IDLE_POLL_MS above: if this component also isn't
// truly remounting on the Workspace -> Terminal navigation, staleTime 0's mount-triggered
// refetch never fires, and there may be no live useAiJobStatus DONE-transition around either
// (the whole caseRefresh cycle can complete before the lawyer ever lands on the Terminal, so
// there's nothing to transition FROM). Long interval — this is the full case snapshot, not a
// cheap status ping — just enough to bound "how stale can this get while idle" instead of
// leaving it stale indefinitely. Two minutes: the snapshot is refetched anyway after the lawyer's
// own edits, on every AI job and document socket event, and on window focus, so this only covers
// a collaborator's edit or a missed socket event (Legal Terminal plan, change 12).
const SNAPSHOT_IDLE_POLL_MS = 120_000
/** While a KR case's panes are being translated into the app's language (ilovelawyer-api#963). */
const SNAPSHOT_TRANSLATION_POLL_MS = 3_000

/** staleTime 0 for the same reason as useAiJobStatus above, and for a second one specific to
 * this query: a corpus change made from the Workspace (upload/delete) can trigger an automatic
 * caseRefresh entirely while the Terminal isn't mounted at all, so there's no live
 * useAiJobStatus DONE-transition around to invalidate this on the way back in either. Without
 * its own staleTime 0, landing on the Terminal after such a change would show the pre-change
 * snapshot for up to 5 minutes regardless of what useAiJobStatus does. */
export function useCaseSnapshotQuery(caseId: string) {
  const language = useLanguageStore((s) => s.language)
  const queryKey = terminalKeys.snapshot(caseId, language)
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey,
    queryFn: () => apiFetch<CaseSnapshot>(`/api/my-cases/${caseId}/snapshot`, { headers: { "X-App-Language": language } }),
    enabled: !!caseId,
    retry: retryTerminalRead,
    staleTime: 0,
    // Switching the language keeps the panes as they are until the case comes back in the new one.
    placeholderData: whileSwitchingLanguage(queryKey),
    refetchInterval: query => {
      const data = query.state.data
      // Some lines are still being translated: ask again soon, then the panes swap to them.
      if (data?.translation === "PENDING") return SNAPSHOT_TRANSLATION_POLL_MS
      return data?.hasSharedOutlooks ? 5000 : SNAPSHOT_IDLE_POLL_MS
    },
  })
  // The Witnesses and Legal Issues panes read the graph view, which shows the same translations: once
  // the snapshot's are in, fetch it again so those panes switch too.
  const translation = query.isPlaceholderData ? undefined : query.data?.translation
  const wasPending = useRef(false)
  useEffect(() => {
    if (wasPending.current && translation !== "PENDING") queryClient.invalidateQueries({ queryKey: graphViewKeys.all(caseId) })
    wasPending.current = translation === "PENDING"
  }, [translation, caseId, queryClient])
  return query
}

/** One day's change summaries, newest first (up to the API's 50) — the "What changed" modal's
 * History for the day picked in its date picker. `day` is YYYY-MM-DD in `timeZone`, the viewer's.
 * Keyed on the newest summary's id, so a run that lands while the modal is open refetches. */
export function useChangeSummaryHistoryQuery(caseId: string, latestId: string | null, day: string, timeZone: string) {
  return useQuery({
    queryKey: [...terminalKeys.changeSummaries(caseId), "day", day, timeZone, latestId] as const,
    queryFn: () =>
      apiFetch<CaseChangeSummary[]>(
        `/api/my-cases/${caseId}/change-summaries?day=${encodeURIComponent(day)}&tz=${encodeURIComponent(timeZone)}`,
      ),
    enabled: !!caseId && !!latestId && !!day,
    staleTime: 0,
  })
}

/** The days the case has change summaries on, in the viewer's time zone, newest first — the
 * "What changed" modal's date picker. Keyed on the newest summary's id, like the History. */
export function useChangeSummaryDaysQuery(caseId: string, latestId: string | null, timeZone: string) {
  return useQuery({
    queryKey: [...terminalKeys.changeSummaries(caseId), "days", timeZone, latestId] as const,
    queryFn: () => apiFetch<ChangeSummaryDay[]>(`/api/my-cases/${caseId}/change-summaries/days?tz=${encodeURIComponent(timeZone)}`),
    enabled: !!caseId && !!latestId,
    staleTime: 0,
  })
}

/** One day's editing sessions — lawyers' manual edits, grouped — for the "What changed" modal's
 * History beside the runs. Fetched while the modal is open; keyed on the newest summary's id too,
 * so a run that lands (and splits a session) refetches. */
export function useManualEditSessionsQuery(caseId: string, latestId: string | null, day: string, timeZone: string) {
  return useQuery({
    queryKey: [...terminalKeys.changeSummaries(caseId), "edits", day, timeZone, latestId] as const,
    queryFn: () =>
      apiFetch<EditSession[]>(`/api/my-cases/${caseId}/manual-edits?day=${encodeURIComponent(day)}&tz=${encodeURIComponent(timeZone)}`),
    enabled: !!caseId && !!day,
    staleTime: 0,
  })
}

/** The edits lawyers made between the previous run and `summaryId` — a run's "N edits since the
 * previous run" line. */
export function useEditsBeforeRunQuery(caseId: string, summaryId: string | null) {
  return useQuery({
    queryKey: [...terminalKeys.changeSummaries(caseId), "edits-before", summaryId] as const,
    queryFn: () => apiFetch<EditsBeforeRun>(`/api/my-cases/${caseId}/change-summaries/${summaryId}/edits-before`),
    enabled: !!caseId && !!summaryId,
    staleTime: 60_000,
  })
}

export function useProcedureRulesQuery() {
  return useQuery({
    queryKey: terminalKeys.rules(),
    queryFn: () => apiFetch<DeadlineRule[]>("/api/terminal/procedure-rules"),
  })
}

export function useCreateWorkspaceMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: {
      caseId: string
      name: string
      preset?: PresetValue
      layoutJson?: WorkspaceLayout
    }) =>
      apiFetch<TerminalWorkspace>("/api/terminal/workspaces", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.workspacesAll() })
    },
  })
}

// Updates an existing workspace's layout in place — distinct from useCreateWorkspaceMutation,
// which always makes a new named row. Backend already supports this (PATCH .../:id).
export function useUpdateWorkspaceMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      ...body
    }: {
      id: string
      name?: string
      preset?: PresetValue
      layoutJson?: WorkspaceLayout
    }) =>
      apiFetch<TerminalWorkspace>(`/api/terminal/workspaces/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.workspacesAll() })
    },
  })
}

/** Renames a layout tab. Separate from useUpdateWorkspaceMutation so the tab strip can show the
 * new name immediately (optimistic write into every cached workspaces list) and roll back if the
 * PATCH fails — autosaves never send `name`, so they can't clobber a rename in flight. */
export function useRenameWorkspaceMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      apiFetch<TerminalWorkspace>(`/api/terminal/workspaces/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ name }),
      }),
    onMutate: async ({ id, name }) => {
      await queryClient.cancelQueries({ queryKey: terminalKeys.workspacesAll() })
      const previous = queryClient.getQueriesData<TerminalWorkspace[]>({ queryKey: terminalKeys.workspacesAll() })
      queryClient.setQueriesData<TerminalWorkspace[]>({ queryKey: terminalKeys.workspacesAll() }, (list) =>
        list?.map((w) => (w.id === id ? { ...w, name } : w)),
      )
      return { previous }
    },
    onError: (_error, _vars, context) => {
      for (const [key, data] of context?.previous ?? []) queryClient.setQueryData(key, data)
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.workspacesAll() })
    },
  })
}

export function useApplyWorkspaceMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<TerminalWorkspace>(`/api/terminal/workspaces/${id}/apply`, {
        method: "POST",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.workspacesAll() })
    },
  })
}

export function useResetWorkspaceMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ caseId, preset }: { caseId: string; preset?: PresetValue }) =>
      apiFetch<TerminalWorkspace>("/api/terminal/workspaces/reset", {
        method: "POST",
        body: JSON.stringify(preset ? { caseId, preset } : { caseId }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.workspacesAll() })
    },
  })
}

export function useDeleteWorkspaceMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await apiFetchRaw(`/api/terminal/workspaces/${id}`, { method: "DELETE" })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.workspacesAll() })
    },
  })
}

// System presets (userId: null, seeded) and this caller's own, for the given screen count —
// see lib/terminal/screen-presets.ts, which wraps each row into a ScreenPresetDef.
export function useScreenPresetsQuery(screenCount: number) {
  return useQuery({
    queryKey: terminalKeys.screenPresets(screenCount),
    queryFn: () => apiFetch<ScreenPresetRow[]>(`/api/terminal/screen-presets?screenCount=${screenCount}`),
    enabled: screenCount > 0,
  })
}

export function useCreateScreenPresetMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: { name: string; description?: string; screens: { arrangement: string; panelIds: string[]; columns?: string[][] }[] }) =>
      apiFetch<ScreenPresetRow>("/api/terminal/screen-presets", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.screenPresetsAll() })
    },
  })
}

export function useDeleteScreenPresetMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await apiFetchRaw(`/api/terminal/screen-presets/${id}`, { method: "DELETE" })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.screenPresetsAll() })
    },
  })
}

// No frontend caller left — auto-refresh (corpus-change triggered) replaced the lawyer-facing
// "Refresh analysis" button entirely. POST /api/my-cases/:caseId/refresh itself still exists
// server-side (CaseTerminalCtrl.refresh) as a deliberate ops/support escape hatch (curl-able
// directly), it's just no longer wrapped in a typed hook here since nothing in the UI calls it.

export interface CaseTimelineEvent {
  id: string
  caseId: string
  title: string
  occurredOn: string | null
  description: string | null
  status: string
  source: "AI" | "LAWYER" | "CALENDAR"
}

export function useCaseTimelineQuery(caseId: string) {
  return useQuery({
    queryKey: terminalKeys.timeline(caseId),
    queryFn: () =>
      apiFetch<CaseTimelineEvent[]>(`/api/my-cases/${caseId}/timeline`),
    enabled: !!caseId,
  })
}

export function useCreateTimelineMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: {
      title: string
      occurredOn?: string
      description?: string
      documentId?: string
      pageNumber?: number
    }) =>
      apiFetch(`/api/my-cases/${caseId}/timeline`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
      queryClient.invalidateQueries({ queryKey: terminalKeys.timeline(caseId) })
      queryClient.invalidateQueries({ queryKey: graphViewKeys.all(caseId) })
    },
  })
}

export function useUpdateTimelineMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, occurredOn }: { id: string; occurredOn: string }) =>
      apiFetch(`/api/my-cases/${caseId}/timeline/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ occurredOn }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
      queryClient.invalidateQueries({ queryKey: terminalKeys.timeline(caseId) })
      queryClient.invalidateQueries({ queryKey: graphViewKeys.all(caseId) })
    },
  })
}

// Manual "Generate timeline" trigger — re-runs the same document-date extraction the automatic
// post-upload pipeline runs (queues/case-post-extraction.ts on the backend), for when a lawyer
// wants it re-derived without waiting for the next corpus change. Queued server-side
// (AiGenerationQueue/SQS): this POST returns once the job is claimed (AiJobStatus,
// IN_PROGRESS), not once the timeline is actually updated — the caller pairs
// this with useAiJobStatus(caseId, "timelineGenerate") and invalidates the timeline/graph-view
// queries itself once that flips to DONE, since useAiJobStatus only auto-invalidates the snapshot.
export function useGenerateTimelineMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () =>
      apiFetch<AiJobStatus>(`/api/my-cases/${caseId}/timeline/generate`, { method: "POST" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.aiJob(caseId, "timelineGenerate") })
    },
  })
}

export function useCreateRiskMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: {
      title: string
      severity:
        | "FATAL"
        | "MAJOR"
        | "UNVERIFIED"
        | "MISSING_EVIDENCE"
        | "DEADLINE"
    }) =>
      apiFetch(`/api/my-cases/${caseId}/risks`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

export function useUpdateRiskMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ riskId, ...body }: { riskId: string; title?: string; severity?: SnapshotRisk["severity"] }) =>
      apiFetch(`/api/my-cases/${caseId}/risks/${riskId}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

export function useDeleteRiskMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (riskId: string) => apiFetch(`/api/my-cases/${caseId}/risks/${riskId}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

export type ContradictionStatus = "OPEN" | "RESOLVED" | "DISMISSED"

// A contradiction's triage status. The server carries it over to the same contradiction when a
// later scan finds it again (see EvidenceIntelligenceSvc.scanContradictionsInner).
export function useUpdateContradictionMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; status: ContradictionStatus; resolutionNote?: string | null }) =>
      apiFetch(`/api/my-cases/${caseId}/evidence/contradictions/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
      queryClient.invalidateQueries({ queryKey: graphViewKeys.all(caseId) })
    },
  })
}

/** A missing-evidence gap's triage. Unlike a contradiction's, this isn't carried over when the
 * gap is regenerated — see ilovelawyer-api's MissingEvidenceRepo.replaceAiItems. */
export function useUpdateMissingEvidenceMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; status: MissingEvidenceStatus; resolutionNote?: string | null }) =>
      apiFetch(`/api/my-cases/${caseId}/evidence/missing/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

export interface UpdateEvidenceMatrixPayload {
  documentId: string
  authenticity?: string
  admissibility?: string
  probative?: string
  originalFile?: boolean
  needsVerify?: boolean
  notes?: string
  privilegeStatus?: PrivilegeStatus
  hearsayCategory?: HearsayCategory
  sponsoringWitnessId?: string | null
}

export function useUpdateEvidenceMatrixMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ documentId, ...body }: UpdateEvidenceMatrixPayload) =>
      apiFetch<SnapshotEvidenceMatrixItem>(
        `/api/my-cases/${caseId}/evidence/matrix/${documentId}`,
        {
          method: "PUT",
          body: JSON.stringify(body),
        }
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

export function useAddCustodyEventMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      documentId,
      ...body
    }: {
      documentId: string
      custodianName: string
      action: string
      occurredAt: string
      notes?: string
    }) =>
      apiFetch<SnapshotCustodyEvent>(
        `/api/my-cases/${caseId}/evidence/matrix/${documentId}/custody`,
        {
          method: "POST",
          body: JSON.stringify(body),
        }
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

export function useDeleteCustodyEventMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      documentId,
      eventId,
    }: {
      documentId: string
      eventId: string
    }) => {
      await apiFetchRaw(
        `/api/my-cases/${caseId}/evidence/matrix/${documentId}/custody/${eventId}`,
        {
          method: "DELETE",
        }
      )
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

export function useCheckCitationMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: { quotedText: string; citedReference?: string; officialText?: string; pinpoint?: string }) =>
      apiFetch(`/api/my-cases/${caseId}/citations`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

export function useAddAuthorityMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: {
      kind: AuthorityKind
      stance: AuthorityStance
      title: string
      subtitle?: string
      citation?: string
      rationale?: string
      findingId?: string | null
    }) =>
      apiFetch(`/api/my-cases/${caseId}/authorities`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

export function useUpdateAuthorityMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      ...body
    }: {
      id: string
      stance?: AuthorityStance
      // A field left out is kept; "" clears it (title excepted — the API rejects an empty one).
      title?: string
      subtitle?: string
      citation?: string
      rationale?: string
      findingId?: string | null
    }) =>
      apiFetch(`/api/my-cases/${caseId}/authorities/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

export function useRemoveAuthorityMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await apiFetchRaw(`/api/my-cases/${caseId}/authorities/${id}`, { method: "DELETE" })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

// Both refresh the snapshot, which the Law panel reads citations from. An edit is re-verified
// server-side, so the row comes back with a fresh status and authority link.
function invalidateCitations(queryClient: ReturnType<typeof useQueryClient>, caseId: string) {
  queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
}

export function useUpdateCitationMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      ...body
    }: {
      id: string
      quotedText?: string
      citedReference?: string | null
      officialText?: string | null
      pinpoint?: string | null
    }) =>
      apiFetch(`/api/my-cases/${caseId}/citations/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    onSuccess: () => invalidateCitations(queryClient, caseId),
  })
}

export function useDeleteCitationMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/api/my-cases/${caseId}/citations/${id}`, { method: "DELETE" }),
    onSuccess: () => invalidateCitations(queryClient, caseId),
  })
}

export function useCreateDeadlineMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: {
      ruleCode: string
      triggerDate: string
      sourceTimelineEventId?: string
    }) =>
      apiFetch(`/api/my-cases/${caseId}/procedure/deadlines`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

export function useCreateProcedureItemMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: {
      kind: string
      label: string
      sourceLabel?: string
      sourceKind?: ProcedureSourceKind
      sourceId?: string
      sourceKey?: string
    }) =>
      apiFetch(`/api/my-cases/${caseId}/procedure/items`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

export function useUpdateProcedureItemMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, done }: { id: string; done: boolean }) =>
      apiFetch(`/api/my-cases/${caseId}/procedure/items/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ done }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
      // Ticking a to-do sent from another panel settles that item too (a defense Answered, a
      // witness's statement received…); Legal Issues and Witnesses read the graph view.
      queryClient.invalidateQueries({ queryKey: graphViewKeys.all(caseId) })
    },
  })
}

// One click to recompute every deadline flagged stale. Still an explicit lawyer action — a due
// date is a legal fact, so it never changes on its own. A date that moves loses its earlier
// confirmations server-side, so the snapshot refresh shows them as needing confirmation again.
export function useRecomputeStaleDeadlinesMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () =>
      apiFetch<{ recomputed: { id: string }[]; failed: { id: string; error: string }[] }>(
        `/api/my-cases/${caseId}/procedure/deadlines/recompute-stale`,
        { method: "POST" }
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

export function useConfirmDeadlineMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (deadlineId: string) =>
      apiFetch(
        `/api/my-cases/${caseId}/procedure/deadlines/${deadlineId}/confirm`,
        {
          method: "POST",
          body: JSON.stringify({ confirmed: true }),
        }
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

export function useRecomputeDeadlineMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (deadlineId: string) =>
      apiFetch(
        `/api/my-cases/${caseId}/procedure/deadlines/${deadlineId}/recompute`,
        {
          method: "POST",
        }
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

// Backs five Terminal panels (Legal Issues / Weaknesses / Strengths / Attack Strategies /
// Defense Strategies) — one CaseFinding table filtered by category, same as the backend.
export function useCreateFindingMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: { category: FindingCategory; label: string; detail?: string | null; tag?: FindingTag | null }) =>
      apiFetch<CaseFinding>(`/api/my-cases/${caseId}/findings`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
      queryClient.invalidateQueries({ queryKey: graphViewKeys.all(caseId) })
    },
  })
}

export function useUpdateFindingMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      ...body
    }: {
      id: string
      label?: string
      detail?: string | null
      tag?: FindingTag | null
      position?: number | null
    }) =>
      apiFetch<CaseFinding>(`/api/my-cases/${caseId}/findings/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
      queryClient.invalidateQueries({ queryKey: graphViewKeys.all(caseId) })
    },
  })
}

/** Jev's check of one saved finding, on request. Only Legal Issues has one so far; the API
 * answers 409 while USE_JEV_LEGAL_ISSUES is off. */
export function useJevCheckFindingMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<CaseFinding>(`/api/my-cases/${caseId}/findings/${id}/jev-check`, { method: "POST" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
      queryClient.invalidateQueries({ queryKey: graphViewKeys.all(caseId) })
    },
  })
}

export function useDeleteFindingMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await apiFetchRaw(`/api/my-cases/${caseId}/findings/${id}`, {
        method: "DELETE",
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
      queryClient.invalidateQueries({ queryKey: graphViewKeys.all(caseId) })
    },
  })
}

export function useCreateWitnessMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: {
      name: string
      role?: string
      summary?: string
      status?: WitnessStatus
      credibility?: number
      contact?: string
      notes?: string
    }) =>
      apiFetch<Witness>(`/api/my-cases/${caseId}/witnesses`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
      queryClient.invalidateQueries({ queryKey: graphViewKeys.all(caseId) })
    },
  })
}

export function useUpdateWitnessMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      ...body
    }: {
      id: string
      status?: WitnessStatus
      credibilityOverride?: number | null
      statementDueOn?: string | null
      statementReceived?: boolean
      needsDone?: { key: string; documentId: string; note?: string }[]
    }) =>
      apiFetch<Witness>(`/api/my-cases/${caseId}/witnesses/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
      queryClient.invalidateQueries({ queryKey: graphViewKeys.all(caseId) })
    },
  })
}

// A lawyer sets (or, with answer null, clears) their own answer for one rubric factor. The API
// recalculates the score straight away; no model call, no rescore.
export function useSetWitnessFactorMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, factor, answer, note }: { id: string; factor: string; answer: string | null; note?: string }) =>
      apiFetch<Witness>(`/api/my-cases/${caseId}/witnesses/${id}/factors/${factor}`, {
        method: "PATCH",
        body: JSON.stringify({ answer, note: note ?? "" }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
      queryClient.invalidateQueries({ queryKey: graphViewKeys.all(caseId) })
    },
  })
}

export function useDeleteWitnessMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await apiFetchRaw(`/api/my-cases/${caseId}/witnesses/${id}`, {
        method: "DELETE",
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
      queryClient.invalidateQueries({ queryKey: graphViewKeys.all(caseId) })
    },
  })
}

export function useCreateDamageMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: DamageClaimBody & Required<Pick<DamageClaimBody, "kind" | "title">>) =>
      apiFetch<DamageClaim>(`/api/my-cases/${caseId}/damages`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

// Refreshes the whole snapshot: marking an entry awarded ticks its Case Strategy to-dos, and a new
// due date moves them.
export function useUpdateDamageMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: DamageClaimBody & { id: string }) =>
      apiFetch<DamageClaim>(`/api/my-cases/${caseId}/damages/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

// Accepts an AI-proposed entry, so it counts in the total.
export function useAcceptDamageMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiFetch<DamageClaim>(`/api/my-cases/${caseId}/damages/${id}/accept`, { method: "POST" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

export function useDeleteDamageMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await apiFetchRaw(`/api/my-cases/${caseId}/damages/${id}`, {
        method: "DELETE",
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

export interface UpdateReconstructionPayload {
  narrative?: string
  narrativeCourt?: string
  narrativeOpposing?: string
}

// Any of the three registers can be edited independently.
export function useUpdateReconstructionMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: UpdateReconstructionPayload) =>
      apiFetch<CaseReconstruction>(`/api/my-cases/${caseId}/reconstruction`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

// Grounded Reconstruction Rung 1 (differentiation program, Phase 3) — a scene-by-scene break
// of the case's most consequential episode, built from the timeline + evidence, each element
// individually sourced. Queued server-side (AiGenerationQueue/SQS): this POST returns once the
// job is claimed, and useAiJobStatus invalidates the snapshot once the job flips to DONE.
export function useGenerateReconstructionScenesMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () =>
      apiFetch<AiJobStatus>(`/api/my-cases/${caseId}/reconstruction/scenes`, { method: "POST" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.aiJob(caseId, "caseReconstructionScenes") })
    },
  })
}

// The dated event chain (Events tab) — built from the case's documents alone, no narrative
// required (unlike scenes/table-read above, which are folded into `reconstruction`). Queued the
// same way as useGenerateReconstructionScenesMutation. A 422 here isn't a bug to retry: it means
// documents are missing or still processing — see ReconstructionEventBlocker and the events
// endpoint's own EventPrerequisiteInput on the backend.
export function useGenerateReconstructionEventsMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () =>
      apiFetch<AiJobStatus>(`/api/my-cases/${caseId}/reconstruction/events`, { method: "POST" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.aiJob(caseId, "caseReconstructionEvents") })
    },
  })
}

// ── Case Theories (differentiation program, Phase 2) ──────────────────────────────────────
// Theories/claims/assumptions/openQuestions themselves come straight off the case snapshot
// (snapshot.theories), the same way findings/witnesses/damages do — no separate list query.

export function useCreateTheoryMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: { title: string; thesis: string }) =>
      apiFetch<CaseTheory>(`/api/my-cases/${caseId}/theories`, { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

export function useUpdateTheoryMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; title?: string; thesis?: string }) =>
      apiFetch<CaseTheory>(`/api/my-cases/${caseId}/theories/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

function useTheoryLifecycleMutation(caseId: string, action: "publish" | "retire" | "fork") {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<CaseTheory>(`/api/my-cases/${caseId}/theories/${id}/${action}`, { method: "POST" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

// Server allows this for the caller's own theories and for AI-proposed ones (CaseTheorySvc.remove).
export function useDeleteTheoryMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiFetch<void>(`/api/my-cases/${caseId}/theories/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

export const usePublishTheoryMutation = (caseId: string) => useTheoryLifecycleMutation(caseId, "publish")
export const useRetireTheoryMutation = (caseId: string) => useTheoryLifecycleMutation(caseId, "retire")
// Copies an AI-proposed (or another lawyer's) theory into a new DRAFT owned by the caller —
// the only way to turn it into something editable/publishable (CaseTheorySvc.fork).
export const useForkTheoryMutation = (caseId: string) => useTheoryLifecycleMutation(caseId, "fork")

export function useAddTheoryClaimMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ theoryId, ...body }: { theoryId: string; statement: string; stance: TheoryStance; graphNodeId?: string }) =>
      apiFetch(`/api/my-cases/${caseId}/theories/${theoryId}/claims`, { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

export function useAddTheoryAssumptionMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ theoryId, statement }: { theoryId: string; statement: string }) =>
      apiFetch(`/api/my-cases/${caseId}/theories/${theoryId}/assumptions`, { method: "POST", body: JSON.stringify({ statement }) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

export function useAddTheoryOpenQuestionMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ theoryId, question }: { theoryId: string; question: string }) =>
      apiFetch(`/api/my-cases/${caseId}/theories/${theoryId}/open-questions`, { method: "POST", body: JSON.stringify({ question }) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

// Claims, assumptions and open questions share one edit/delete shape — only the path segment
// and the text field's name differ (claims can also change stance).
export type TheoryItemKind = "claims" | "assumptions" | "open-questions"

export function useUpdateTheoryItemMutation(caseId: string, kind: TheoryItemKind) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ theoryId, id, ...body }: { theoryId: string; id: string; statement?: string; question?: string; stance?: TheoryStance }) =>
      apiFetch(`/api/my-cases/${caseId}/theories/${theoryId}/${kind}/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

export function useDeleteTheoryItemMutation(caseId: string, kind: TheoryItemKind) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ theoryId, id }: { theoryId: string; id: string }) =>
      apiFetch<void>(`/api/my-cases/${caseId}/theories/${theoryId}/${kind}/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

/** Cached reconciler output for one pair of theories — `null` while no diff has been generated
 * yet for that pair (or the pair supplied is empty). Not part of the case snapshot: a diff is
 * generated per pair on demand, not eagerly for every combination. */
export function useTheoryDiffQuery(caseId: string, theoryAId: string, theoryBId: string) {
  return useQuery({
    queryKey: terminalKeys.theoryDiff(caseId, theoryAId, theoryBId),
    queryFn: () =>
      apiFetch<TheoryDiff | null>(
        `/api/my-cases/${caseId}/theories/diff?theoryAId=${theoryAId}&theoryBId=${theoryBId}`,
      ),
    enabled: !!caseId && !!theoryAId && !!theoryBId && theoryAId !== theoryBId,
  })
}

// Queued server-side (AiGenerationQueue/SQS) — the caller is responsible for
// invalidating terminalKeys.theoryDiff once useAiJobStatus(caseId, "theoryDiff") flips to DONE
// (see TheoriesPanel), since which pair just finished isn't encoded in the job status itself.
export function useGenerateTheoryDiffMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: { theoryAId: string; theoryBId: string }) =>
      apiFetch<AiJobStatus>(`/api/my-cases/${caseId}/theories/diff`, { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.aiJob(caseId, "theoryDiff") })
    },
  })
}

// ── Annotations (differentiation program, Phase 2) ────────────────────────────────────────
// Comments/disputes/alternative-readings on any case element — a decision, a graph node, an
// edge, a document chunk. Scoped per-target (not read off the snapshot, unlike theories) since
// most targets have many annotations and a panel only ever needs the ones for what it's showing.

export function useAnnotationsQuery(caseId: string, targetType: AnnotationTargetType, targetId: string) {
  return useQuery({
    queryKey: terminalKeys.annotations(caseId, targetType, targetId),
    queryFn: () =>
      apiFetch<Annotation[]>(`/api/my-cases/${caseId}/annotations?targetType=${targetType}&targetId=${targetId}`),
    enabled: !!caseId && !!targetId,
  })
}

export function useCreateAnnotationMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: { targetType: AnnotationTargetType; targetId: string; kind?: AnnotationKind; body: string }) =>
      apiFetch<Annotation>(`/api/my-cases/${caseId}/annotations`, { method: "POST", body: JSON.stringify(body) }),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.annotations(caseId, variables.targetType, variables.targetId) })
    },
  })
}

function useAnnotationStatusMutation(caseId: string, action: "resolve" | "reopen") {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id }: { id: string; targetType: AnnotationTargetType; targetId: string }) =>
      apiFetch<Annotation>(`/api/my-cases/${caseId}/annotations/${id}/${action}`, { method: "POST" }),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.annotations(caseId, variables.targetType, variables.targetId) })
    },
  })
}

export const useResolveAnnotationMutation = (caseId: string) => useAnnotationStatusMutation(caseId, "resolve")
export const useReopenAnnotationMutation = (caseId: string) => useAnnotationStatusMutation(caseId, "reopen")

// Decision Records are never generated on demand — they're produced automatically per legal chat turn. A lawyer can only dispute one
// (register disagreement, keep the record) or reactivate it; editing/reassigning authorship isn't
// offered, matching how CaseFinding's AI-authored rows are handled elsewhere in this file.
export function useDisputeDecisionMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, note }: { id: string; note?: string }) =>
      apiFetch<DecisionRecord>(`/api/my-cases/${caseId}/decisions/${id}/dispute`, {
        method: "POST",
        body: JSON.stringify({ note }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

export function useReactivateDecisionMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id }: { id: string }) =>
      apiFetch<DecisionRecord>(`/api/my-cases/${caseId}/decisions/${id}/reactivate`, {
        method: "POST",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

export type CaseBriefFormat = "docx" | "pdf"

export interface CaseBriefExportResult {
  file: { id: string; fileUrl: string }
}

// Generates the Case Brief fresh from the live snapshot on every call — not cached, since the
// export is meant to reflect the case as it stands right now. Called with format=pdf for the
// inline preview, and separately with format=docx/pdf for the two download actions (see
// CaseBriefExportSvc on the backend). Every call — preview or download alike — is recorded
// server-side as a history entry; see useCaseBriefHistoryQuery below.
export function useExportCaseBriefMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (format: CaseBriefFormat) =>
      apiFetch<CaseBriefExportResult>(`/api/my-cases/${caseId}/export?format=${format}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.caseBriefHistory(caseId) })
    },
  })
}

export interface CaseBriefHistoryEntry {
  id: string
  format: CaseBriefFormat
  createdAt: string
  file: { id: string; fileUrl: string | null }
}

interface CaseBriefHistoryPage {
  items: CaseBriefHistoryEntry[]
  nextCursor: string | null
}

const CASE_BRIEF_HISTORY_PAGE_SIZE = 20

/** Every past generation for this case (preview and download calls alike), most recent first —
 * so a lawyer can redownload something they made earlier instead of only ever having the latest
 * render. Each entry's fileUrl is re-presigned server-side on every fetch, since a URL minted at
 * generation time may have already expired.
 * Cursor-paginated, infinite-scroll style (not numbered pages) — same shape as
 * useInfiniteNotificationsQuery, but that one's own "view all" page drives loading via a manual
 * Load More button; this one's caller (CaseBriefHistory) triggers fetchNextPage from an
 * IntersectionObserver sentinel instead, since that's what was actually asked for here. `limit`
 * is always sent explicitly (never omitted) — the backend's nextCursor only gets computed when
 * the caller passes a limit, mirroring NotificationSvc.list's own contract. */
export function useCaseBriefHistoryQuery(caseId: string, enabled = true) {
  return useInfiniteQuery({
    queryKey: terminalKeys.caseBriefHistory(caseId),
    queryFn: ({ pageParam }: { pageParam: string | null }) => {
      const params = new URLSearchParams({ limit: String(CASE_BRIEF_HISTORY_PAGE_SIZE) })
      if (pageParam) params.set("cursor", pageParam)
      return apiFetch<CaseBriefHistoryPage>(`/api/my-cases/${caseId}/export/history?${params.toString()}`)
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    enabled,
  })
}

export interface AudioOverviewHistoryEntry {
  id: string
  /** The chat message it belongs to — null for one the case analysis wrote (`source: "analysis"`). */
  messageId: string | null
  consultationId: string | null
  /** Who made it: the case analysis, or a lawyer's chat/Studio request. */
  source: "analysis" | "chat"
  createdAt: string
  status: "IN_PROGRESS" | "COMPLETED" | "FAILED" | null
  turns: AudioOverviewTurn[]
  checks: AudioOverviewTurnCheck[]
  /** Cumulative start second of each turn (ilovelawyer-api's turnStartTimes), index-aligned with
   * `turns` — null until the audio has been rendered. */
  turnTimings: number[] | null
  /** Per turn, where each sentence starts in the audio (Polly sentence speech marks) — null until
   * the audio has been rendered, and on overviews rendered before sentence timings existed. */
  sentenceTimings: AudioOverviewMarkTiming[][] | null
  /** Per turn, where each word starts in the audio (Polly word speech marks) — null until the
   * audio has been rendered, and on overviews rendered before word timings existed. */
  wordTimings: AudioOverviewMarkTiming[][] | null
  /** null until the audio has been rendered (the script alone is generated first). */
  audio: { id: string; fileUrl: string } | null
}

interface AudioOverviewHistoryPage {
  items: AudioOverviewHistoryEntry[]
  nextCursor: string | null
}

const AUDIO_OVERVIEW_HISTORY_PAGE_SIZE = 20

/** The case's newest Audio Overview from either source — what the Terminal's Audio Overview pane
 * shows. Re-read while its audio is being recorded, and whenever the case analysis or a chat
 * request finishes writing a new one (both hold the "audioOverviewScript" job). */
export function useLatestAudioOverviewQuery(caseId: string) {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: terminalKeys.latestAudioOverview(caseId),
    queryFn: () => apiFetch<AudioOverviewHistoryEntry | null>(`/api/my-cases/${caseId}/audio-overview/latest`),
    enabled: !!caseId,
    refetchInterval: (q) => (q.state.data?.status === "IN_PROGRESS" && !q.state.data.audio ? 5000 : false),
  })
  const scriptJob = useAiJobStatus(caseId, "audioOverviewScript")
  const refreshJob = useAiJobStatus(caseId, "caseRefresh")
  const prev = useRef({ script: scriptJob.data?.status, refresh: refreshJob.data?.status })
  useEffect(() => {
    const finished = (before: string | undefined, now: string | undefined) => before === "IN_PROGRESS" && now === "DONE"
    if (finished(prev.current.script, scriptJob.data?.status) || finished(prev.current.refresh, refreshJob.data?.status)) {
      queryClient.invalidateQueries({ queryKey: terminalKeys.latestAudioOverview(caseId) })
      queryClient.invalidateQueries({ queryKey: terminalKeys.audioOverviewHistory(caseId) })
    }
    prev.current = { script: scriptJob.data?.status, refresh: refreshJob.data?.status }
  }, [scriptJob.data?.status, refreshJob.data?.status, caseId, queryClient])
  return { ...query, isWritingScript: scriptJob.data?.status === "IN_PROGRESS" }
}

/** Records (or re-records after a failure) one of the case's Audio Overviews — either source —
 * through the case route. The only recording action left in the Terminal, and the one the History
 * list uses for its "Render audio" / "Try again". */
export function useRecordAudioOverviewMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (overviewId: string) =>
      apiFetch<{ status: "IN_PROGRESS" }>(`/api/my-cases/${caseId}/audio-overview/${overviewId}/recording`, { method: "POST" }),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: terminalKeys.latestAudioOverview(caseId) })
      queryClient.invalidateQueries({ queryKey: terminalKeys.audioOverviewHistory(caseId) })
    },
  })
}

/** Every Audio Overview generated for the case, newest first — same infinite-query shape as
 * useCaseBriefHistoryQuery (limit always sent, since the backend only computes nextCursor when
 * given one). Always refetched on mount, and invalidated when a new overview is written
 * (useLatestAudioOverviewQuery) or a recording is started (useRecordAudioOverviewMutation). */
export function useAudioOverviewHistoryQuery(caseId: string, enabled = true) {
  return useInfiniteQuery({
    queryKey: terminalKeys.audioOverviewHistory(caseId),
    queryFn: ({ pageParam }: { pageParam: string | null }) => {
      const params = new URLSearchParams({ limit: String(AUDIO_OVERVIEW_HISTORY_PAGE_SIZE) })
      if (pageParam) params.set("cursor", pageParam)
      return apiFetch<AudioOverviewHistoryPage>(`/api/my-cases/${caseId}/audio-overview/history?${params.toString()}`)
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    refetchOnMount: "always",
    // A row whose audio is still rendering (started from here or elsewhere) flips to Ready on its
    // own, rather than staying stuck until the panel remounts.
    refetchInterval: (query) =>
      query.state.data?.pages.some((page) => page.items.some((item) => item.status === "IN_PROGRESS" && !item.audio))
        ? 5000
        : false,
    enabled,
  })
}
