"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Workflow, Clock, Table as TableIcon, AudioLines, Files, Scale, PanelRight, PanelRightClose, ChevronLeft, ChevronRight, ChevronDown, Loader2, Download, Search, Play, FilePen, AlertTriangle } from "lucide-react";
import { CaseBriefContent } from "@/components/case-brief/case-brief-content";
import { DraftDocumentPanel } from "@/components/drafting/draft-document-panel";
import { useAuthStore } from "@/lib/store/auth.store";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";
import { MindMap } from "@/components/chat/mind-map";
import { CaseTimelineView } from "@/components/cases/case-timeline";
import { DocumentFolderBrowser } from "@/components/cases/document-folder-browser";
import { useStudioEvidence } from "@/lib/cases/studio-evidence";
import { DecisionConfidenceBadge, DecisionDetailBody } from "@/components/shared/decision-detail";
import { ResearchTraceList } from "@/components/chat/research-trace-list";
import type { DecisionRecordPayload, FindingCategory } from "@/lib/terminal/types";
import { AudioOverviewPlayerBar } from "@/components/audio-overview-player";
import { triggerBriefDownload } from "@/lib/terminal/download-brief";
import { AudioOverviewHistory } from "@/components/audio-overview/audio-overview-history";
import { AudioOverviewViewTabs, type AudioOverviewView } from "@/components/audio-overview/audio-overview-view-tabs";
import { AudioOverviewTranscript } from "@/components/audio-overview/audio-overview-transcript";
import { activeTurnIndex, hasUsableTimings, hostBands } from "@/components/audio-overview/audio-overview-sync";
import { AUTO_MINDMAP_PROMPT } from "@/lib/chat/auto-prompts";
import { useMessagesQuery, useChatSessionQuery, useCreateConsultationMutation, sendChatMessageAndWait } from "@/lib/chat/mutations";
import { useTopicNavigator, type ConfidenceNavigatorGroup } from "@/lib/chat/use-topic-navigator";
import type { TraceStep } from "@/lib/chat/mind-map-parser";
import { confidenceSpanElementId } from "@/lib/chat/confidence";
import { ConfidenceSummary } from "@/components/chat/confidence-view";
import { useAudioOverviewPlayer } from "@/lib/chat/use-audio-overview-player";
import { useSendingConsultationsStore } from "@/lib/store/sending-consultations.store";
import { useCaseQuery, useCaseDocumentsQuery } from "@/lib/cases/mutations";
import {
  useCaseSnapshotQuery,
  useAiJobStatus,
  useLatestAudioOverviewQuery,
  usePaneRegenerate,
  useRecordAudioOverviewMutation,
  useRefreshAnalysisMutation,
} from "@/lib/terminal/mutations";
import { caseRefreshRewriting } from "@/lib/terminal/case-refresh-stage";
import { PaneLoadingState, RegenerateButton } from "@/components/terminal/panel-kit";
import { useCanContributeToCase, useCanEditCase } from "@/lib/cases/permissions";
import { useGraphViewQuery } from "@/lib/graph-view/mutations";
import { getActiveMindMap, getActiveMindMapRecord } from "@/lib/chat/mind-map-parser";
import { useMindMapExpansion, type MindMapExpansionTarget } from "@/lib/chat/use-mind-map-expansion";
import { useCaseMindMap, useGenerateCaseMindMapMutation } from "@/lib/case-workspace/case-mind-map";
import { caseMindMapStaleDetail } from "@/lib/case-workspace/case-mind-map-status";
import { chatKeys } from "@/lib/query-keys";
import { dateLocale } from "@/lib/i18n/date-locale";
import { formatMoney } from "@/lib/terminal/damages-format";
import { useCaseAiRedactionsQuery } from "@/lib/ai-redactions/queries";
import { formatRedactionCounts } from "@/lib/ai-redactions/format";

export type StudioTileKind = "documents" | "decisions" | "mindmap" | "timeline" | "dataTable" | "audioOverview" | "caseBrief" | "drafting";

interface DataTableRow {
  type: string;
  label: string;
  detail: string;
}

// Fixed review order for the Findings section of the Data Table — matches the order lawyers
// scan a case in (issue, then case-for/case-against, then how to press/defend it).
const FINDING_CATEGORY_ORDER: FindingCategory[] = [
  "LEGAL_ISSUE",
  "WEAKNESS",
  "STRENGTH",
  "ATTACK_STRATEGY",
  "DEFENSE_STRATEGY",
];

// Findings/Damages categories are SCREAMING_SNAKE_CASE enum values (LEGAL_ISSUE,
// ATTORNEYS_FEES, ...) with no existing display-label translation anywhere in the app —
// PANEL_TITLES in lib/terminal/panel-titles.ts is the same kind of hardcoded-English precedent for
// category-ish labels, so this matches rather than introducing a new one-off i18n key per enum
// value across three languages for what's a data-density convenience view.
function formatCategory(value: string | null | undefined): string {
  // A snapshot from an API one deploy behind/ahead of this app can omit the field; a missing
  // label must not blank the whole workspace.
  if (!value) return "";
  return value
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

// Static at render time (doesn't tick live) — acceptable here since other query activity in
// this panel re-renders it often enough that the label stays close to accurate.
function formatUpdatedAt(t: (key: string, options?: Record<string, unknown>) => string, iso: string | null): string {
  if (!iso) return "";
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return t("workspace.updatedJustNow");
  if (minutes < 60) return t("workspace.updatedMinutesAgo", { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t("workspace.updatedHoursAgo", { count: hours });
  return t("workspace.updatedDaysAgo", { count: Math.floor(hours / 24) });
}

interface StudioPanelProps {
  caseId: string;
  /** Mind Map is per-consultation (see thread-picker.tsx) — whichever thread is active there
   * is what the tile renders. */
  consultationId: string | null;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  /** Expanded width in px, owned by case-workspace.tsx's useResizableWidth — applies whether
   * the tile grid or an open tile's detail view is showing, so opening Mind Map/Timeline/Data
   * Table/Audio Overview never grows the panel past the same resizable bounds (260–460px) the
   * user already controls via the divider. Ignored while collapsed (fixed slim rail). */
  width: number;
  /** True mid-drag — suppresses the width transition so the panel tracks the pointer 1:1
   * instead of easing behind it, while collapse/expand and tile open/close keep their
   * animation. */
  isResizing: boolean;
  /** Lets case-workspace.tsx auto-widen the panel (up to a point) the moment Mind Map opens —
   * its node canvas needs more room than the other three tiles do. Only ever grows the width
   * (never shrinks one the user already dragged past it), and the result stays a normal
   * user-draggable width afterwards. */
  onOpenMindMap?: () => void;
  /** Same auto-widen-once pattern as onOpenMindMap, for Data Table's 3-column layout — Type
   * and Detail auto-size to their own (short) content regardless of panel width (see the
   * table below), so this isn't needed to keep them legible; it's purely so Label's full
   * paragraph text gets more breathing room to wrap into, rather than a tall, narrow column. */
  onOpenDataTable?: () => void;
  /** Mind Map needs a consultation to send its generation prompt into. When none is active yet,
   * handleGenerateMindMap creates one on demand (same pattern as ConsultationChat's own
   * ensureConsultationId) and reports the new id back up here so case-workspace.tsx can put it
   * in the URL — the single place activeConsultationId is read from, shared by every sibling
   * (ThreadPicker, ConsultationChat) that needs to agree on which consultation is active. */
  onConsultationCreated?: (consultationId: string) => void;
  /** Below md, case-workspace.tsx renders this inside a narrow sliding drawer instead of a
   * resizable docked sidebar — there's no room for three side-by-side columns on a phone.
   * Ignores `width`/`isResizing` and fills its container instead. */
  fullWidth?: boolean;
  /** Extra classes merged onto the root `<aside>` — default "flex" carries all display
   * responsibility (case-workspace.tsx overrides it per-instance: `hidden md:flex` for the
   * docked/resizable copy, `flex md:hidden` for the always-collapsed mobile rail whose expand
   * toggle opens the mobile drawer instead of growing in place). */
  className?: string;
}

/** Case Workspace's right panel. Documents, Mind Map (per-consultation), Timeline and Data
 * Table (both existing case data, just not previously surfaced here) — plus a disabled Audio
 * Overview placeholder — not the reference design's full generative toolset (see docs/adr/0012).
 * A live tile's click triggers its action (generate/refresh) in place; the result row that
 * appears below the grid once there's something to show is what actually opens the view
 * *inline* (not a modal) with a breadcrumb back control, within the panel's existing resizable
 * width rather than growing past it — the user can still drag it wider first if a tile's content
 * (e.g. Mind Map's node canvas) needs more room. Documents is the one exception to that
 * trigger-then-result-row shape: it's already-there data (this case's Case Documents), not
 * something to generate/refresh, so its tile opens the detail view directly — the same
 * DocumentFolderBrowser this used to render in the (now Related-Cases-only) Sources panel,
 * reused as-is; only where it's surfaced moved, not how documents are stored or uploaded. */
export function StudioPanel({ caseId, consultationId, expanded, onExpandedChange, width, isResizing, onOpenMindMap, onOpenDataTable, onConsultationCreated, fullWidth = false, className = "flex" }: StudioPanelProps) {
  const { t, i18n } = useTranslation("case-portfolio");
  // The shared pane controls' wording (RegenerateButton, updating lines) lives in the Terminal's strings.
  const { t: tTerminal } = useTranslation("terminal");
  const [openTile, setOpenTile] = useState<StudioTileKind | null>(null);
  // Drafting templates exist for PH only for now (ilovelawyer-api constants/drafting-templates.ts).
  const draftingAvailable = useAuthStore((s) => s.organization?.tenantCode) === "PH";
  const [isGeneratingLocal, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState(false);
  const [audioOverviewView, setAudioOverviewView] = useState<AudioOverviewView>("current");
  // Collapsed by default — a sub-section of the Decisions tile (ilovelawyer-api#119's replay),
  // not its own tile, since it's turn-scoped the same way a decision is and would otherwise
  // compete with Decisions for the same "this turn's reasoning" attention. Keyed by promptIndex
  // (Map, same idiom as decisionOverrides below) rather than one shared boolean, now that several
  // prompts' decision groups can be open at once — a single flag would otherwise toggle every
  // group's research steps in lockstep instead of each independently.
  const [researchStepsOverrides, setResearchStepsOverrides] = useState<Map<number, boolean>>(() => new Map());
  const isResearchStepsOpen = (promptIndex: number) => researchStepsOverrides.get(promptIndex) ?? false;
  const toggleResearchSteps = (promptIndex: number) =>
    setResearchStepsOverrides((prev) => new Map(prev).set(promptIndex, !isResearchStepsOpen(promptIndex)));
  const mindMapJob = useAiJobStatus(caseId, "mindMap");
  // Combines this tab's own in-flight request with the persisted job status, so a job kicked
  // off from another tab (or this one, before a refresh) still shows as generating here too.
  const isGenerating = isGeneratingLocal || mindMapJob.data?.status === "IN_PROGRESS";
  // The composer may already have a turn in flight for this same consultation — both share one
  // Chat Wonder session per consultation, and firing a second concurrent turn onto it silently
  // orphans one of them. Same cross-panel flag the composer's own send already gates on.
  const isMindMapConsultationBusy = useSendingConsultationsStore((s) =>
    consultationId ? s.sendingConsultationIds.has(consultationId) : false,
  );

  const { data: caseRecord } = useCaseQuery(caseId);
  // Same PENDING-polling query DocumentFolderBrowser's own indexing badge uses — reused here
  // rather than duplicated, so the Documents tile and the detail view it opens always agree.
  const caseDocumentsQuery = useCaseDocumentsQuery(caseId);
  // Only a case opened from a client's case can hold the client's shared files (FORHU/ilovelawyer-app#1211).
  const sharedEvidence = useStudioEvidence(caseId, caseRecord?.id === caseId && !!caseRecord.copiedFromCaseId);
  const caseDocumentCount = caseDocumentsQuery.data?.length ?? 0;
  const documentCount = caseDocumentCount + sharedEvidence.rows.length;
  const readyDocumentCount = caseDocumentsQuery.data?.filter((doc) => doc.ragStatus === "READY").length ?? 0;
  // The case map's nodes cite documents by id (and Jev's verdicts name one); the map's detail
  // panel shows these names instead.
  const documentNames = useMemo(
    () => Object.fromEntries((caseDocumentsQuery.data ?? []).map((doc) => [doc.id, doc.name])),
    [caseDocumentsQuery.data],
  );
  // Timeline and Data Table are populated from document analysis — nothing to show (or refresh)
  // until at least one document exists.
  const noDocuments = caseDocumentCount === 0;
  const indexingDocumentCount = (caseDocumentsQuery.data?.filter((doc) => doc.ragStatus === "PENDING").length ?? 0)
    + sharedEvidence.rows.filter(row => row.processingState === "PENDING" || row.processingState === "PROCESSING").length;
  const isIndexingDocuments = indexingDocumentCount > 0;
  const documentsNote =
    documentCount === 0
      ? undefined
      : indexingDocumentCount > 0
        ? t("workspace.documentsNoteIndexing", { count: documentCount, indexing: indexingDocumentCount })
        : t("workspace.documentsNoteReady", { count: documentCount });
  // The client's files that couldn't be read weren't shared here, so the count above can be lower
  // than what the client sees (FORHU/ilovelawyer-client#316). Say so on the tile and in the panel.
  const unsharedClientDocumentCount = caseRecord?.unsharedClientDocumentCount ?? 0;
  const unsharedClientDocumentsNote =
    unsharedClientDocumentCount > 0
      ? t("workspace.unsharedClientDocuments", { count: unsharedClientDocumentCount })
      : undefined;
  // How many ID numbers the API hid from this case's text before it reached the AI (counts only).
  const aiRedactionsQuery = useCaseAiRedactionsQuery(caseId);
  const aiRedactionList = formatRedactionCounts(aiRedactionsQuery.data?.total, (type, count) => t(`aiRedactions.types.${type}`, { count }));
  const aiRedactionNote = aiRedactionList ? t("aiRedactions.caseTotal", { list: aiRedactionList }) : undefined;
  const documentsTileDetail = [unsharedClientDocumentsNote, aiRedactionNote].filter(Boolean).join(" ") || undefined;
  const { data: session } = useChatSessionQuery();
  const queryClient = useQueryClient();
  // Lifted up from CaseTimelineView (same query key, so this doesn't add a second network
  // call) so the tile's note (event count) and the header's generate button (rendered further
  // down, once the detail view is open) can both read/drive the same cache.
  const timelineQuery = useGraphViewQuery(caseId, "timeline");
  const timelineEventCount = useMemo(
    () => (timelineQuery.data?.nodes ?? []).filter((node) => node.type === "TIMELINE_EVENT").length,
    [timelineQuery.data],
  );
  // Timeline dates are extracted by a Chat Wonder call (case-strategy.service.ts) — either
  // manually (kind "timelineGenerate", triggered only from the open detail view's header refresh
  // button — the tile itself just opens that view, see StudioTile below) or automatically as one
  // step inside a document upload's post-extraction "caseRefresh" job (queues/case-post-
  // extraction.ts). Both kinds feed the same "is it generating right now" state and the same
  // refetch-on-completion below, so the tile's spinner/label and the header button react the same
  // way regardless of which path is actually running. "caseRefresh" counts only through its first
  // wave, the one that writes the dates (caseRefreshRewriting) — the rest of that run never
  // touches the timeline, so spinning through it read as a loader over a finished timeline.
  // The tile's Regenerate is the same action as the Terminal's timeline Regenerate
  // (usePaneRegenerate "timeline"): disabled while the case analysis runs, and the analysis waits for
  // it — a pane run and the analysis never overlap (ADR 0018).
  const timelineRegen = usePaneRegenerate(caseId, "timeline");
  const caseRefreshJob = useAiJobStatus(caseId, "caseRefresh");
  // Studio's tiles show "updating" exactly when their Terminal panes do: for the whole case
  // analysis run (the Terminal's panes and header use the run, not its waves). The waves only decide
  // when data reloads early — the timeline as wave 1 ends, the Data Table as waves 1 and 2 end.
  const isAnalysisRunning = caseRefreshJob.data?.status === "IN_PROGRESS";
  // A run that ended FAILED (the API's time limit, or a restart mid-run) leaves the tiles on their
  // last results, so say so and offer to run the analysis again (api#947).
  const isAnalysisFailed = caseRefreshJob.data?.status === "FAILED";
  // The job keeps one row per case, so a FAILED status is always the latest run: no run has
  // finished since. Saying when it failed keeps an old failure from reading as something that
  // just happened.
  const analysisFailedAt = isAnalysisFailed && caseRefreshJob.data?.finishedAt ? new Date(caseRefreshJob.data.finishedAt) : null;
  const analysisFailedText = analysisFailedAt && !Number.isNaN(analysisFailedAt.getTime())
    ? t("workspace.analysisFailedAt", {
      when: analysisFailedAt.toLocaleString(i18n.language, { dateStyle: "medium", timeStyle: "short" }),
    })
    : t("workspace.analysisFailed");
  const refreshAnalysis = useRefreshAnalysisMutation(caseId);
  // POST /refresh takes edit access (CaseRefreshSvc.beginQueued), which is more than contributing.
  const canEditCase = useCanEditCase(caseId);
  // While it runs: which of the three waves it's on and for how long, so a long run doesn't read
  // as frozen. Re-rendered once a minute for the minutes.
  const [analysisNow, setAnalysisNow] = useState(() => Date.now());
  useEffect(() => {
    if (!isAnalysisRunning) return;
    const timer = setInterval(() => setAnalysisNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, [isAnalysisRunning]);
  const analysisMinutes = isAnalysisRunning && caseRefreshJob.data
    ? Math.max(0, Math.floor((analysisNow - new Date(caseRefreshJob.data.startedAt).getTime()) / 60_000))
    : 0;
  const analysisStep = caseRefreshJob.data?.stage === "wave3" ? 3 : caseRefreshJob.data?.stage === "wave2" ? 2 : 1;
  const isAnalysisRewritingTimeline = caseRefreshRewriting(caseRefreshJob.data, "timeline");
  const isRegeneratingTimeline = timelineRegen.running && !timelineRegen.busy;
  const isGeneratingTimeline = isRegeneratingTimeline || isAnalysisRunning;
  // The analysis's first wave rewrites the dates; reload the timeline when that wave is over (the
  // tile's own Regenerate reloads it through usePaneRegenerate).
  const wasAnalysisRewritingTimeline = useRef(isAnalysisRewritingTimeline);
  useEffect(() => {
    if (wasAnalysisRewritingTimeline.current && !isAnalysisRewritingTimeline) {
      void timelineQuery.refetch();
    }
    wasAnalysisRewritingTimeline.current = isAnalysisRewritingTimeline;
  }, [isAnalysisRewritingTimeline, timelineQuery]);
  // Case Workspace didn't fetch the full snapshot before — Sources/Mind Map/Timeline each pull
  // their own narrower query. Data Table combines four of its already-structured sections
  // (Witnesses, Damages, Deadlines, Findings) that otherwise only have dedicated views in the
  // Legal Terminal, not here.
  const snapshotQuery = useCaseSnapshotQuery(caseId);
  // The Data Table is a view over rows the case analysis rewrites (findings in wave 1, witness
  // scores and re-rated damages in wave 2; deadlines are rule-based), so it follows the analysis
  // instead of having a Regenerate of its own: "updating" until wave 2 is over, and the rows reload
  // as each of those waves ends (the run's end, the snapshot's 30-second poll and other
  // invalidations keep it current otherwise). The snapshot refetches constantly, so the tile never
  // spins on `isFetching` — only on its first load.
  const isDataTableLoading = snapshotQuery.isLoading;
  const caseRefreshStage = caseRefreshJob.data?.status === "IN_PROGRESS" ? (caseRefreshJob.data.stage ?? "wave1") : null;
  const prevCaseRefreshStage = useRef(caseRefreshStage);
  useEffect(() => {
    const before = prevCaseRefreshStage.current;
    // wave1 → wave2: findings are final; wave2 → wave3: witnesses and damages are too.
    if (before && caseRefreshStage && before !== caseRefreshStage) void snapshotQuery.refetch();
    prevCaseRefreshStage.current = caseRefreshStage;
  }, [caseRefreshStage, snapshotQuery]);
  const dataTableRows = useMemo<DataTableRow[]>(() => {
    const snap = snapshotQuery.data;
    if (!snap) return [];
    const rows: DataTableRow[] = [];
    snap.witnesses.forEach((w) => {
      rows.push({
        type: t("workspace.dataTableTypeWitness"),
        label: w.name,
        detail: [w.role, w.contact].filter((v) => v?.trim()).join(" · ") || "—",
      });
    });
    snap.damages.forEach((d) => {
      rows.push({
        // The kind alone: "Damage · Damage" said the same word twice.
        type: d.kind === "REMEDY" ? tTerminal("damageKindRemedy") : tTerminal("damageKindDamage"),
        label: d.title,
        detail: d.amount != null ? formatMoney(d.amount, snap.damagesSummary.currency) : "—",
      });
    });
    snap.procedure.deadlines.forEach((dl) => {
      rows.push({
        type: t("workspace.dataTableTypeDeadline"),
        label: dl.label,
        detail: dl.computedDueDate ? new Date(dl.computedDueDate).toLocaleDateString(dateLocale()) : "—",
      });
    });
    // Findings arrive in whatever order the API/DB returned them (insertion order), which
    // interleaves categories — group them into the fixed review order below so all of one
    // category's rows (e.g. every Weakness) sit together instead of scattered through the table.
    const findingsByCategory = [...snap.findings].sort(
      (a, b) => FINDING_CATEGORY_ORDER.indexOf(a.category) - FINDING_CATEGORY_ORDER.indexOf(b.category),
    );
    findingsByCategory.forEach((f) => {
      rows.push({
        type: t(`workspace.dataTableFinding_${f.category}`, { defaultValue: formatCategory(f.category) }),
        label: f.label,
        // The finding's own sub-line (burden, the work that would close it, the document
        // reference) and the document it's drawn from — "AI-generated" on every row said nothing.
        detail:
          [f.detail, f.sourceLabel].filter((v) => v?.trim()).join(" · ") ||
          (f.notes === "AI" ? t("workspace.dataTableAiGenerated") : "—"),
      });
    });
    return rows;
  }, [snapshotQuery.data, t, tTerminal]);
  // Unconditional (not gated on the tile being open) so a map can start generating in the
  // background the moment a consultation exists — see the auto-generate effect below — and the
  // collapsed tile itself can show a "Generating…" spinner before the user ever opens it.
  const { data: history } = useMessagesQuery(consultationId ?? undefined);
  // Decisions, Mind Map and Audio Overview are all derived from the conversation — hidden until
  // the lawyer has sent a first prompt, so there's nothing to open that would just be empty.
  const hasPrompt = (history?.length ?? 0) > 0;
  const activeMindMap = useMemo(
    () => getActiveMindMap((history ?? []).map((m) => ({ mindMap: m.mindMap?.data }))),
    [history],
  );
  const activeMindMapRecord = useMemo(() => getActiveMindMapRecord(history ?? []), [history]);
  // The case's document-built map (ilovelawyer-api's CaseMindMapSvc, rebuilt by the post-upload
  // refresh like the timeline) is what Studio shows; a consultation's chat-generated map is only
  // the fallback while the case has none yet.
  const caseMindMap = useCaseMindMap(caseId);
  const generateCaseMindMap = useGenerateCaseMindMapMutation(caseId);
  // A view-only person on a confidential case can't build, rebuild, expand or edit the case map
  // (useCanContributeToCase; expand/edit are held back inside useMindMapExpansion). A chat-made
  // map is their own consultation's, so its chat "Generate" stays.
  const canContribute = useCanContributeToCase(caseId);
  const showingCaseMap = Boolean(caseMindMap.tree);
  const shownMindMap = caseMindMap.tree ?? activeMindMap;
  // The map's own build (blocks expand/edit), vs. what the tile, empty state and Regenerate icon
  // show: that build, or an Analysis Refresh that will end by replacing the map (see
  // useCaseMindMap's refreshWillReplace) — which says "Generating mind map…" rather than "Building".
  const isBuildingCaseMap = caseMindMap.isBuilding || generateCaseMindMap.isPending;
  const isCaseMapRegenerating = isBuildingCaseMap || caseMindMap.refreshWillReplace;
  const caseMapBusyLabel = isBuildingCaseMap ? t("caseMindMap.building") : t("workspace.mindMapGenerating");
  // Studio's Generate/Regenerate build the case map from the documents whenever the case has any
  // (CaseMindMapSvc.generateFromDocuments: document excerpts → one map call → saved case map),
  // even while a chat-generated map is on screen. Sending AUTO_MINDMAP_PROMPT instead runs a whole
  // chat turn — full legal answer plus its self-check — before the map, which took minutes. The
  // chat prompt stays only for a case with no documents to build from.
  const buildsCaseMap = showingCaseMap || readyDocumentCount > 0;
  // "Something is about to replace the shown map" — Regenerate and Expand both wait it out.
  const isShownMapBusy = isBuildingCaseMap || (!showingCaseMap && (isGenerating || isMindMapConsultationBusy));
  const mindMapExpansionTarget = useMemo<MindMapExpansionTarget | undefined>(
    () =>
      showingCaseMap && caseMindMap.map
        ? { kind: "case", caseId, expandedCount: caseMindMap.map.expandedCount ?? 0 }
        : consultationId && activeMindMapRecord
          ? { kind: "consultation", consultationId, record: activeMindMapRecord }
          : undefined,
    [showingCaseMap, caseMindMap.map, caseId, consultationId, activeMindMapRecord],
  );
  const mindMapExpansion = useMindMapExpansion(mindMapExpansionTarget, {
    disabledReason: !isShownMapBusy
      ? undefined
      : isBuildingCaseMap
        ? t("caseMindMap.rebuilding")
        : t("workspace.replyInProgressHint"),
  });

  // The message that actually carried the current map, walked the same way getActiveMindMap
  // does (most recent first) — just kept as the raw message here instead of only its map data,
  // so the result row below can show when it was generated.
  const mindMapUpdatedAt = useMemo(() => {
    const list = history ?? [];
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i]?.mindMap?.data) return list[i]!.createdAt;
    }
    return null;
  }, [history]);
  const mindMapStatusLabel = showingCaseMap && caseMindMap.map
    ? isCaseMapRegenerating
      ? caseMapBusyLabel
      : [
          t("caseMindMap.fromDocuments", { count: caseMindMap.map.documentCount }),
          formatUpdatedAt(t, caseMindMap.map.generatedAt),
        ].join(" · ")
    : isGenerating
      ? t("workspace.mindMapGenerating")
      : formatUpdatedAt(t, mindMapUpdatedAt);

  // Decision Records are already-there data (this thread's own audited turns), not something to
  // generate/refresh — same "open directly" shape as Documents, not the generate-then-result-row
  // shape the other tiles use. Every prompt that produced any, grouped and dropdown-able (same
  // shared grouping Sources panel uses — see use-topic-navigator.ts's decisionGroups) — not the
  // case-wide list (that's Legal Terminal's Decisions panel, read via useCaseSnapshotQuery, left
  // untouched by this tile). Each group carries its own researchSteps (ilovelawyer-api#119's
  // persisted replay of that same turn's research/verification trace), absent when that turn made
  // no tool calls, same as everywhere else this field shows up.
  const { decisionGroups, confidenceGroups, scrollToElementId } = useTopicNavigator(consultationId);
  // One list of prompts for this view: every prompt with Decision Records, Confidence view spans,
  // or both (a turn can have confidence without any records — those used to have no row here).
  // Newest first, same as before.
  const studioPromptGroups = useMemo(() => {
    const byPrompt = new Map<
      number,
      {
        promptIndex: number;
        promptTitle: string;
        records: DecisionRecordPayload[];
        researchSteps: TraceStep[] | undefined;
        confidence?: ConfidenceNavigatorGroup;
      }
    >();
    for (const g of decisionGroups) byPrompt.set(g.promptIndex, { ...g });
    for (const c of confidenceGroups) {
      const existing = byPrompt.get(c.promptIndex);
      if (existing) existing.confidence = c;
      else byPrompt.set(c.promptIndex, { promptIndex: c.promptIndex, promptTitle: c.promptTitle, records: [], researchSteps: undefined, confidence: c });
    }
    return [...byPrompt.values()].sort((a, b) => b.promptIndex - a.promptIndex);
  }, [decisionGroups, confidenceGroups]);
  // Clicking a "No source" sentence: Confidence view is switched on by ConfidenceSummary, then the
  // chat scrolls to that sentence's <mark> once it has rendered. On mobile, Studio and Chat are
  // separate tabs — go back to Chat first (onExpandedChange is the tab switch there).
  const jumpToConfidenceSpan = useCallback(
    (turnIndex: number, spanIndex: number, quote: string) => {
      if (fullWidth) onExpandedChange(false);
      window.setTimeout(
        () => scrollToElementId(confidenceSpanElementId(turnIndex, spanIndex), turnIndex, quote),
        fullWidth ? 200 : 60,
      );
    },
    [fullWidth, onExpandedChange, scrollToElementId],
  );
  // Newest prompt open by default, same "only an explicit toggle is stored" idiom as
  // TopicNavigatorList's own `overrides` (topic-navigator.tsx) and Sources panel's decision
  // groups (sources-panel.tsx) — kept consistent across all three so a lawyer doesn't have to
  // learn a different expand/collapse behavior per panel.
  const [decisionOverrides, setDecisionOverrides] = useState<Map<number, boolean>>(() => new Map());
  const latestDecisionPromptIndex = studioPromptGroups[0]?.promptIndex ?? null;
  const isDecisionGroupOpen = (promptIndex: number) =>
    decisionOverrides.get(promptIndex) ?? promptIndex === latestDecisionPromptIndex;
  const toggleDecisionGroup = (promptIndex: number) =>
    setDecisionOverrides((prev) => new Map(prev).set(promptIndex, !isDecisionGroupOpen(promptIndex)));

  const openStudioTile = (kind: StudioTileKind) => {
    setOpenTile(kind);
    if (!expanded) onExpandedChange(true);
    if (kind === "mindmap") onOpenMindMap?.();
    if (kind === "dataTable") onOpenDataTable?.();
    if (kind === "audioOverview") restorePlayerBar();
  };

  const createConsultation = useCreateConsultationMutation();

  // Sends the same system-driven prompt ConsultationChat's own Mind Map tab uses to trigger
  // generation (consultation-chat.tsx) — sent directly rather than routed through the embedded
  // Chat panel next door, since Studio has no way to reach into a sibling component's state.
  // ConsultationChat's `visibleMessages` filter matches on this exact string, so the turn still
  // stays hidden from the transcript regardless of which panel sent it.
  // Mind Map's generation lock and grounding are already case-scoped (AiGenerationLockSvc.run
  // keyed on caseId, not consultationId — see ilovelawyer-api's chat.service.ts), so the only
  // reason this needs a consultationId at all is that the prompt has to travel through the
  // per-consultation messages endpoint. When one isn't active yet, create it here first — same
  // pattern as ConsultationChat's own ensureConsultationId — instead of requiring the lawyer to
  // go start a chat manually before Mind Map does anything.
  const handleGenerateMindMap = useCallback(async () => {
    if (!session || isGenerating || isMindMapConsultationBusy) return;
    setIsGenerating(true);
    setGenerateError(false);
    try {
      let targetConsultationId = consultationId;
      if (!targetConsultationId) {
        const consultation = await createConsultation.mutateAsync({ caseId });
        targetConsultationId = consultation.id;
        onConsultationCreated?.(consultation.id);
      }
      await sendChatMessageAndWait(queryClient, {
        consultationId: targetConsultationId,
        sessionId: session.session_id,
        message: AUTO_MINDMAP_PROMPT,
        caseId,
      });
      await queryClient.invalidateQueries({ queryKey: chatKeys.messages(targetConsultationId) });
    } catch {
      setGenerateError(true);
    } finally {
      setIsGenerating(false);
    }
  }, [consultationId, session, isGenerating, isMindMapConsultationBusy, caseId, queryClient, createConsultation, onConsultationCreated]);

  // Rebuild from the documents (queued on the API, progress via the "caseMindMap" AI job); the
  // finished case map then replaces a chat map on screen. See buildsCaseMap.
  const regenerateShownMap = useCallback(() => {
    if (buildsCaseMap) generateCaseMindMap.mutate();
    else void handleGenerateMindMap();
  }, [buildsCaseMap, generateCaseMindMap, handleGenerateMindMap]);
  // The whole case analysis run counts, as in the Terminal's map pane — also when the run keeps the
  // map (expanded or edited), which then says so instead of "updating".
  const isMindMapTileBusy = isCaseMapRegenerating || caseMindMap.isRefreshing || (!showingCaseMap && isGenerating);
  // Something to build a map from: indexed documents (the case map), a chat (the chat-made map), or
  // a map already there or being built.
  const mindMapAvailable = hasPrompt || showingCaseMap || isCaseMapRegenerating || readyDocumentCount > 0;
  // While the map is being written, the open view shows the centered loading state in its place,
  // as every Terminal pane does; this is its line.
  const mindMapLoadingLabel = !isMindMapTileBusy
    ? undefined
    : caseMindMap.isRefreshing && !isBuildingCaseMap
      ? tTerminal("paneUpdatingWithAnalysis")
      : tTerminal("paneRegenerating");

  // Mind Map generation is request-only — no auto-fire on mount (see the matching removal in
  // consultation-chat.tsx for why: every case was showing the same generic strategy outline
  // without the lawyer having asked for it). The CTA buttons below are the only trigger now.

  // The case's newest Audio Overview, whoever wrote it — the case analysis, the Terminal pane's or
  // this tile's Regenerate, or a chat request — the same lookup as the Terminal's Audio Overview
  // pane (useLatestAudioOverviewQuery). Regenerate writes a new case-owned overview and records it
  // (usePaneRegenerate "audioOverview"): no hidden chat turn, no consultation needed. It is held
  // back while the case analysis runs, which writes one itself in its last wave.
  const latestAudioOverview = useLatestAudioOverviewQuery(caseId);
  const audioOverview = latestAudioOverview.data ?? null;
  const audioRegen = usePaneRegenerate(caseId, "audioOverview");
  const recordAudioOverview = useRecordAudioOverviewMutation(caseId);
  const isGeneratingAudioOverview = latestAudioOverview.isWritingScript || audioRegen.busy;
  const renderedAudioUrl = audioOverview?.audio?.fileUrl ?? null;
  const isRecordingAudioOverview =
    recordAudioOverview.isPending || (!renderedAudioUrl && audioOverview?.status === "IN_PROGRESS");
  const audioRecordFailed =
    !isRecordingAudioOverview && !renderedAudioUrl && (recordAudioOverview.isError || audioOverview?.status === "FAILED");
  // A script nobody recorded yet: one asked for in chat and never rendered.
  const audioScriptOnly = !isRecordingAudioOverview && !audioRecordFailed && !renderedAudioUrl && audioOverview?.status === null;
  // Something to listen to, or a document for the analysis to make one from.
  const audioOverviewAvailable = Boolean(audioOverview) || readyDocumentCount > 0 || isGeneratingAudioOverview;
  const audioOverviewStatusLabel = isGeneratingAudioOverview
    ? t("workspace.tileUpdating")
    : isRecordingAudioOverview
      ? t("workspace.audioOverviewRecording")
      : formatUpdatedAt(t, audioOverview?.createdAt ?? null);

  const {
    audioElement,
    mediaElement: audioOverviewMediaElement,
    isPlaying,
    playbackTime,
    playbackDuration,
    playbackRate,
    playerBarDismissed,
    dismissPlayerBar,
    restorePlayerBar,
    togglePlayback: toggleAudioOverviewPlayback,
    seek: seekAudioOverview,
    skip: skipAudioOverview,
    cycleRate: cycleAudioOverviewRate,
    formatDuration,
  } = useAudioOverviewPlayer(renderedAudioUrl, audioOverview?.id);

  const audioOverviewTurnCount = audioOverview?.turns.length ?? 0;
  const audioOverviewTimings = audioOverview?.turnTimings;
  const audioOverviewPosition =
    renderedAudioUrl && hasUsableTimings(audioOverviewTimings, audioOverviewTurnCount)
      ? `${String(activeTurnIndex(playbackTime, audioOverviewTimings) + 1).padStart(2, "0")} / ${String(audioOverviewTurnCount).padStart(2, "0")}`
      : undefined;

  // Playback belongs to the Audio Overview view only — leaving it (back arrow, another tile, or
  // collapsing the panel) stops the audio rather than leaving a hidden player running.
  const inAudioOverview = expanded && openTile === "audioOverview";
  useEffect(() => {
    if (!inAudioOverview) dismissPlayerBar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inAudioOverview]);

  const tileLabel =
    openTile === "documents"
      ? t("workspace.documentsTab")
      : openTile === "decisions"
        ? t("workspace.decisionsTile")
        : openTile === "mindmap"
        ? t("workspace.mindMapTile")
        : openTile === "timeline"
          ? t("workspace.timelineTile")
          : openTile === "dataTable"
            ? t("workspace.dataTableTile")
            : openTile === "audioOverview"
              ? t("workspace.audioOverviewTile")
              : openTile === "caseBrief"
                ? t("workspace.downloadCaseBrief")
                : openTile === "drafting"
                  ? t("drafting.tile")
                  : null;

  return (
    <aside
      // `className` (default "flex") carries all display responsibility — see the prop's doc
      // comment for why an unconditional `flex` can't live here directly.
      className={`h-full min-h-0 shrink-0 flex-col border-l border-border bg-card ${
        fullWidth ? "w-full" : isResizing ? "" : "transition-[width] duration-200"
      } ${!fullWidth && !expanded ? "w-14" : ""} ${className}`}
      style={expanded && !fullWidth ? { width } : undefined}
    >
      <div
        className={`flex h-14 shrink-0 items-center gap-1 border-b border-border ${
          expanded ? "justify-between px-4" : "justify-center"
        }`}
      >
        {expanded && (
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            {openTile && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => setOpenTile(null)}
                    aria-label={t("workspace.backToStudio")}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-foreground hover:bg-muted/70 dark:hover:bg-overlay-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                  >
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="left">{t("workspace.backToStudio")}</TooltipContent>
              </Tooltip>
            )}
            {openTile ? (
              <span className="flex min-w-0 items-center gap-1 text-[13px] font-semibold">
                {/* Same action as the chevron — the crumb reads as a link, so it is one. */}
                <button
                  type="button"
                  onClick={() => setOpenTile(null)}
                  className="rounded-sm text-muted-foreground hover:text-foreground hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                >
                  {t("workspace.studio")}
                </button>
                <ChevronRight className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="truncate text-foreground">{tileLabel}</span>
              </span>
            ) : (
              <span className="text-[13px] font-semibold text-foreground">{t("workspace.studio")}</span>
            )}
          </div>
        )}
        {expanded && openTile === "timeline" && (
          <RegenerateButton regen={timelineRegen} hint={tTerminal("regenerateTimelineHint")} />
        )}
        {expanded && openTile === "audioOverview" && audioOverviewView === "current" && (
          <div className="flex items-center gap-1">
          <RegenerateButton regen={audioRegen} />
          {renderedAudioUrl && playerBarDismissed && (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => {
                    restorePlayerBar();
                    toggleAudioOverviewPlayback();
                  }}
                  aria-label={t("workspace.audioOverviewTile")}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-brand-gold transition-colors hover:bg-muted dark:hover:bg-overlay-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="left">{t("workspace.audioOverviewTile")}</TooltipContent>
            </Tooltip>
          )}
          </div>
        )}
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={() => onExpandedChange(!expanded)}
              aria-label={expanded ? t("workspace.collapseStudio") : t("workspace.expandStudio")}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted dark:hover:bg-overlay-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
            >
              {expanded ? (
                <PanelRightClose className="h-4 w-4" aria-hidden="true" />
              ) : (
                <PanelRight className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </TooltipTrigger>
          <TooltipContent side="left">
            {expanded ? t("workspace.collapseStudio") : t("workspace.expandStudio")}
          </TooltipContent>
        </Tooltip>
      </div>

      {(!expanded || !openTile) && (
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3">
          {expanded && isAnalysisRunning && (
            <p className="text-xs text-muted-foreground" role="status">
              {t("workspace.analysisRunning", { step: analysisStep, count: analysisMinutes })}
            </p>
          )}
          {expanded && isAnalysisFailed && (
            <div className="flex items-center justify-between gap-3 border border-border bg-accent/40 px-3 py-2" role="alert">
              <p className="text-xs text-muted-foreground">{analysisFailedText}</p>
              {canEditCase && (
                <button
                  type="button"
                  onClick={() =>
                    refreshAnalysis.mutate(undefined, {
                      onError: () => toast.error(t("workspace.analysisRetryFailed")),
                    })
                  }
                  disabled={refreshAnalysis.isPending}
                  className="shrink-0 text-xs font-medium text-foreground underline underline-offset-2 cursor-pointer bg-transparent border-0 disabled:opacity-50"
                >
                  {t("workspace.analysisRetry")}
                </button>
              )}
            </div>
          )}
          {/* The collapsed rail has no room for those lines, so it shows one icon for each: a
           * spinner while the analysis runs, a warning when it didn't finish. Either opens Studio. */}
          {!expanded && (isAnalysisRunning || isAnalysisFailed) && (
            <div className="flex flex-col items-center">
              <button
                type="button"
                onClick={() => onExpandedChange(true)}
                aria-label={isAnalysisRunning ? t("workspace.analysisRunning", { step: analysisStep, count: analysisMinutes }) : analysisFailedText}
                title={isAnalysisRunning ? t("workspace.analysisRunning", { step: analysisStep, count: analysisMinutes }) : analysisFailedText}
                className="flex w-9 items-center justify-center rounded-xl border border-border px-0 py-2.5 hover:bg-muted dark:hover:bg-overlay-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold/50"
              >
                {isAnalysisRunning ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                )}
              </button>
            </div>
          )}
          {/* One column on phones (the mobile full-width Studio tab) — a 2-up grid there left
           * every tile's icon/label/note cramped. Two columns from tablet width up. */}
          <div className={expanded ? "grid grid-cols-1 gap-2 sm:grid-cols-2" : "flex flex-col items-center gap-2"}>
            {/* Documents is already-there data (this case's Case Documents), not something to
             * generate/refresh — so unlike the three tiles below, this one opens the detail view
             * directly instead of triggering an action first. The spinner here is purely a status
             * signal (any row still PENDING indexing), not a disable-while-busy state like the
             * other tiles' — the tile stays clickable so the lawyer can open Documents and watch
             * individual rows flip to ready, same as Mind Map's own generating indicator. */}
            <StudioTile
              icon={isIndexingDocuments ? Loader2 : Files}
              iconSpinning={isIndexingDocuments}
              label={isIndexingDocuments ? t("workspace.documentsIndexing") : t("workspace.documentsTab")}
              note={documentsNote}
              detail={documentsTileDetail}
              expanded={expanded}
              onClick={() => openStudioTile("documents")}
            />
            {/* Same "already-there data, open directly" shape as Documents above — Decision
             * Records are produced automatically per legal chat turn, nothing to generate here. */}
            {/* Always shown, like Timeline and Data Table: greyed out with the reason until this
             * chat has a legal question to have decisions from. */}
            <StudioTile
              icon={isMindMapConsultationBusy ? Loader2 : Scale}
              iconSpinning={isMindMapConsultationBusy}
              label={t("workspace.decisionsTile")}
              note={
                isMindMapConsultationBusy
                  ? t("workspace.tileUpdating")
                  : decisionGroups.length > 0
                  ? t("workspace.decisionsNoteThread", { count: decisionGroups.reduce((sum, g) => sum + g.records.length, 0) })
                  : undefined
              }
              expanded={expanded}
              disabled={!hasPrompt}
              disabledHint={!hasPrompt ? t("workspace.decisionsNeedsChatHint") : undefined}
              onClick={() => openStudioTile("decisions")}
            />
            {/* Same "open directly" shape as Documents/Timeline/Data Table below — opens the
             * detail view if a map already exists or one is being generated (the view shows the
             * current map with a spinning Regenerate, or the building state), otherwise triggers
             * the first generation. Like Timeline, it stays openable while generating — including
             * through an Analysis Refresh, which spins it for its whole run. */}
            {/* Also shown before any chat once the case has documents (or a map built from them) —
             * the case map doesn't need a prompt. With no map yet, a click builds one from the
             * documents when there are any, else falls back to the chat-generated map. Only that
             * last click is ever blocked: sending the chat prompt while another reply is running. */}
            {/* Mind Map, Timeline, Data Table and Audio Overview show loading the same way: the
             * tile keeps its name, its icon spins, and the note says "Updating…". */}
            {/* Always shown: greyed out until there is something to build a map from — indexed
             * documents (the case map) or a chat (the chat-made map). */}
            <StudioTile
              icon={isMindMapTileBusy ? Loader2 : Workflow}
              iconSpinning={isMindMapTileBusy}
              label={t("workspace.mindMapTile")}
              note={isMindMapTileBusy ? t("workspace.tileUpdating") : mindMapStatusLabel || undefined}
              expanded={expanded}
              disabled={!mindMapAvailable}
              disabledHint={!mindMapAvailable ? t("workspace.mindMapNeedsSourceHint") : undefined}
              // Only opens the view, like Timeline and Data Table: the case analysis builds the map,
              // and an empty view offers its own "Build from documents" (or chat "Generate").
              onClick={() => openStudioTile("mindmap")}
            />
            {/* Like Mind Map above, this opens the detail view directly — same "already-there
             * data" shape as Documents/Decisions — rather than triggering a generation. The tile
             * still passively reflects isGeneratingTimeline (icon spin + label) when a run is
             * already in progress, but starting one is only ever the open view's own header
             * refresh button (see studio-panel's header block for openTile === "timeline"). */}
            <StudioTile
              icon={isGeneratingTimeline ? Loader2 : Clock}
              iconSpinning={isGeneratingTimeline}
              label={t("workspace.timelineTile")}
              note={
                isGeneratingTimeline
                  ? t("workspace.tileUpdating")
                  : timelineEventCount > 0
                    ? t("workspace.timelineEventCount", { count: timelineEventCount })
                    : undefined
              }
              expanded={expanded}
              disabled={noDocuments}
              disabledHint={noDocuments ? t("workspace.needsDocumentsHint") : undefined}
              onClick={() => openStudioTile("timeline")}
            />
            {/* Same "open directly" shape as Documents: Witnesses/Damages/Deadlines/Findings are
             * lawyer-entered or written by the case analysis, and the snapshot is already kept
             * current, so a click just opens the table. While the analysis is rewriting its rows,
             * the tile says so in gold, like the map and timeline tiles. */}
            <StudioTile
              icon={isDataTableLoading || isAnalysisRunning ? Loader2 : TableIcon}
              iconSpinning={isDataTableLoading || isAnalysisRunning}
              label={t("workspace.dataTableTile")}
              note={
                isDataTableLoading || isAnalysisRunning
                  ? t("workspace.tileUpdating")
                  : dataTableRows.length > 0
                    ? t("workspace.dataTableFactCount", { count: dataTableRows.length })
                    : undefined
              }
              expanded={expanded}
              disabled={noDocuments}
              disabledHint={t("workspace.needsDocumentsHint")}
              onClick={() => openStudioTile("dataTable")}
            />
            {/* Same pattern as Documents/Case Brief below: opens the inline detail view directly
             * rather than generating in place first — that view still asks for an explicit
             * "Generate" click before kicking off script generation (see openTile ===
             * "audioOverview" below), so a bare tile click never silently starts a generation. */}
            {/* Always shown: greyed out until there's something to listen to or a document for the
             * analysis to make one from. Opens the view even while one is being written. */}
            <StudioTile
              icon={isGeneratingAudioOverview || isRecordingAudioOverview ? Loader2 : AudioLines}
              iconSpinning={isGeneratingAudioOverview || isRecordingAudioOverview}
              label={t("workspace.audioOverviewTile")}
              note={audioOverviewStatusLabel || undefined}
              expanded={expanded}
              disabled={!audioOverviewAvailable}
              disabledHint={!audioOverviewAvailable ? t("workspace.needsDocumentsHint") : undefined}
              onClick={() => openStudioTile("audioOverview")}
            />
            {/* Same pattern as Documents above: opens the inline detail view directly rather
             * than generating in place first — CaseBriefContent handles generating the preview
             * once opened. */}
            <StudioTile
              icon={Download}
              label={t("workspace.downloadCaseBrief")}
              expanded={expanded}
              onClick={() => openStudioTile("caseBrief")}
            />
            {/* PH lawyer features plan, feature 11: drafting templates, opened inline like the
             * tiles above. The draft itself is written in the case chat. PH cases only for now. */}
            {draftingAvailable && (
              <StudioTile
                icon={FilePen}
                label={t("drafting.tile")}
                note={t("drafting.tileNote")}
                expanded={expanded}
                onClick={() => openStudioTile("drafting")}
              />
            )}
          </div>
        </div>
      )}

      {expanded && openTile && (
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {openTile === "documents" ? (
            <>
              {unsharedClientDocumentsNote && (
                <p className="mb-3 break-keep text-[12px] text-muted-foreground">{unsharedClientDocumentsNote}</p>
              )}
              <DocumentFolderBrowser caseId={caseId} variant="full" sharedEvidence={sharedEvidence} />
            </>
          ) : openTile === "decisions" ? (
            isMindMapConsultationBusy ? (
              <PaneLoadingState fill>{t("workspace.decisionsGenerating")}</PaneLoadingState>
            ) : studioPromptGroups.length > 0 ? (
              <div className="flex flex-col gap-2">
                {studioPromptGroups.map((group) => {
                  const isOpen = isDecisionGroupOpen(group.promptIndex);
                  const researchStepsOpen = isResearchStepsOpen(group.promptIndex);
                  return (
                    <div key={group.promptIndex} className="rounded-md border border-border">
                      <button
                        type="button"
                        onClick={() => toggleDecisionGroup(group.promptIndex)}
                        aria-expanded={isOpen}
                        className="flex w-full items-center gap-1.5 px-3 py-2.5 text-left"
                      >
                        <ChevronDown
                          className={`h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform ${isOpen ? "" : "-rotate-90"}`}
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-foreground" title={group.promptTitle}>
                          {group.promptTitle || "Untitled prompt"}
                        </span>
                        <span className="shrink-0 text-[11px] text-muted-foreground">
                          {group.records.length > 0
                            ? t("workspace.decisionsNotePrompt", { count: group.records.length })
                            : t("workspace.confidenceOnly", { defaultValue: "Confidence view" })}
                        </span>
                      </button>
                      {isOpen && (
                        <div className="flex flex-col gap-3 border-t border-border px-3 py-2.5">
                          {group.records.length > 0 && (
                            <ul className="space-y-4">
                              {group.records.map((record, i) => (
                                <DecisionRecordCard key={record.anchor || i} payload={record} />
                              ))}
                            </ul>
                          )}
                          {group.confidence && (
                            <div className="rounded-md border border-border px-3 py-2.5">
                              <p className="mb-2 text-[12px] font-medium text-foreground">
                                {t("workspace.confidenceTitle", { defaultValue: "Where this answer came from" })}
                              </p>
                              <ConfidenceSummary
                                spans={group.confidence.spans}
                                onJump={(spanIndex, span) => jumpToConfidenceSpan(group.confidence!.index, spanIndex, span.quote)}
                              />
                            </div>
                          )}
                          {group.researchSteps && group.researchSteps.length > 0 && (
                            <div className="rounded-md border border-border px-3 py-2.5">
                              <button
                                type="button"
                                onClick={() => toggleResearchSteps(group.promptIndex)}
                                className="flex w-full items-center justify-between gap-2 text-left"
                              >
                                <span className="flex items-center gap-1.5 text-[12px] font-medium text-foreground">
                                  <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                                  {t("workspace.researchStepsTile")}
                                </span>
                                <ChevronDown
                                  className={`h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform ${researchStepsOpen ? "" : "-rotate-90"}`}
                                  aria-hidden="true"
                                />
                              </button>
                              {researchStepsOpen && (
                                <div className="mt-2.5 border-t border-border pt-2.5">
                                  <ResearchTraceList steps={group.researchSteps} variant="replay" />
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="flex h-full items-center justify-center text-sm text-muted-foreground">
                {consultationId ? t("workspace.decisionsEmpty") : t("workspace.decisionsNoConsultation")}
              </p>
            )
          ) : openTile === "caseBrief" ? (
            <CaseBriefContent caseId={caseId} />
          ) : openTile === "drafting" ? (
            <DraftDocumentPanel
              caseId={caseId}
              onDrafted={(newConsultationId) => {
                setOpenTile(null);
                onConsultationCreated?.(newConsultationId);
              }}
            />
          ) : openTile === "mindmap" ? (
            mindMapLoadingLabel ? (
              <PaneLoadingState fill>{mindMapLoadingLabel}</PaneLoadingState>
            ) : shownMindMap && (showingCaseMap || consultationId) ? (
              <div className="flex h-full flex-col gap-2">
                {(buildsCaseMap ? caseMindMap.buildFailed || generateCaseMindMap.isError : generateError) && (
                  <p className="shrink-0 text-center text-xs text-red-600 dark:text-red-400">
                    {buildsCaseMap ? t("caseMindMap.buildError") : t("workspace.mindMapGenerateError")}
                  </p>
                )}
                <div className="min-h-0 flex-1">
                  <MindMap
                    rootTitle={caseRecord?.caseName}
                    data={shownMindMap}
                    // Only scopes the canvas's localStorage cache (collapse state etc.) — the case
                    // map gets its own key so it never borrows a chat map's.
                    consultationId={showingCaseMap ? `case:${caseId}` : consultationId ?? undefined}
                    isStale={showingCaseMap ? snapshotQuery.data?.caseMindMap?.isStale : snapshotQuery.data?.mindMap.isStale}
                    staleDetail={showingCaseMap ? caseMindMapStaleDetail(t, snapshotQuery.data?.caseMindMap) : undefined}
                    // While the case analysis runs, the line above is the one indicator and
                    // Regenerate is disabled (it rebuilds the case map itself), as in the Terminal;
                    // a chat-made map (no documents) can still be regenerated through chat.
                    onRegenerate={buildsCaseMap && !canContribute ? undefined : regenerateShownMap}
                    expansion={mindMapExpansion}
                    documentNames={showingCaseMap ? documentNames : undefined}
                  />
                </div>
              </div>
            ) : readyDocumentCount > 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
                <p className="max-w-xs text-sm text-muted-foreground">
                  {canContribute ? t("caseMindMap.emptyWithDocuments") : t("caseMindMap.viewOnly")}
                </p>
                {canContribute && (
                  <button
                    type="button"
                    onClick={() => generateCaseMindMap.mutate()}
                    disabled={caseMindMap.isRefreshing}
                    title={caseMindMap.isRefreshing ? tTerminal("regenerateWhileAnalysis") : undefined}
                    className="inline-flex items-center gap-1.5 rounded-full bg-brand-navy-950 px-5 py-2.5 text-[13px] font-medium text-white shadow-md transition-colors hover:bg-[#162244] dark:bg-foreground dark:text-background dark:hover:bg-foreground/85 disabled:opacity-50"
                  >
                    {t("caseMindMap.buildCta")}
                  </button>
                )}
                {(caseMindMap.buildFailed || generateCaseMindMap.isError) && !isCaseMapRegenerating && (
                  <p className="text-xs text-red-600 dark:text-red-400">{t("caseMindMap.buildError")}</p>
                )}
              </div>
            ) : consultationId ? (
              (
                <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
                  <p className="max-w-xs text-sm text-muted-foreground">
                    {isGenerating ? t("workspace.mindMapGenerating") : t("workspace.mindMapEmpty")}
                  </p>
                  {!isGenerating && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleGenerateMindMap()}
                        disabled={!session || isMindMapConsultationBusy}
                        className="inline-flex items-center gap-1.5 rounded-full bg-brand-navy-950 px-5 py-2.5 text-[13px] font-medium text-white shadow-md transition-colors hover:bg-[#162244] dark:bg-foreground dark:text-background dark:hover:bg-foreground/85 disabled:opacity-50"
                      >
                        {t("workspace.mindMapGenerateCta")}
                      </button>
                      {isMindMapConsultationBusy && (
                        <p className="text-xs text-muted-foreground">{t("workspace.replyInProgressHint")}</p>
                      )}
                    </>
                  )}
                  {isGenerating && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden="true" />}
                  {generateError && (
                    <p className="text-xs text-red-600 dark:text-red-400">{t("workspace.mindMapGenerateError")}</p>
                  )}
                  <p className="max-w-xs text-xs text-muted-foreground">
                    {caseMindMap.retired ? t("caseMindMap.retired") : t("caseMindMap.uploadHint")}
                  </p>
                </div>
              )
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
                <p className="text-sm text-muted-foreground">{t("workspace.mindMapNoConsultation")}</p>
                <p className="max-w-xs text-xs text-muted-foreground">
                  {caseMindMap.retired ? t("caseMindMap.retired") : t("caseMindMap.uploadHint")}
                </p>
              </div>
            )
          ) : openTile === "timeline" ? (
            <div className="flex h-full min-h-0 flex-col">
              {/* CaseTimelineView shows the centered loading state itself while the dates are written. */}
              <div className="min-h-0 flex-1">
                <CaseTimelineView caseId={caseId} fill hideGenerateButton />
              </div>
            </div>
          ) : openTile === "dataTable" ? (
            <div className="flex h-full min-h-0 flex-col gap-3">
            {/* While the case analysis rewrites these rows, the centered loading state replaces them. */}
            {isAnalysisRunning ? (
              <PaneLoadingState fill>{tTerminal("paneUpdatingWithAnalysis")}</PaneLoadingState>
            ) : dataTableRows.length > 0 ? (
              <div className="overflow-x-auto">
                {/* Type holds a short label ("Weakness") and Detail a bounded, wrapping sub-line
                 * (see its <td>) — Label holds a full paragraph. Giving all three equal footing (the previous `w-full` +
                 * min-width-floor version) meant Label's long content pushed Type and Detail
                 * down to a sliver regardless of how wide the table was allowed to get. `w-1` +
                 * `whitespace-nowrap` on the narrow columns is the standard plain-<table> trick
                 * for the opposite: with nothing constraining their width, table-layout:auto
                 * sizes each column to its own content, so a non-wrapping column's "natural"
                 * width is just its longest cell — short and predictable here — and Label (left
                 * unconstrained) absorbs whatever space is left over and wraps normally. No
                 * table-wide min-width needed; overflow-x-auto above still catches the rare
                 * genuinely-long Type/Detail value instead of crushing it. */}
                <table className="w-full border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-border text-left text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <th className="w-1 py-2 pr-3 whitespace-nowrap">{t("workspace.dataTableColType")}</th>
                      <th className="py-2 pr-3">{t("workspace.dataTableColLabel")}</th>
                      <th className="py-2 whitespace-nowrap">{t("workspace.dataTableColDetail")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dataTableRows.map((row, i) => (
                      <tr key={i} className="border-b border-border/60 last:border-0">
                        <td className="py-2 pr-3 align-top whitespace-nowrap text-muted-foreground">{row.type}</td>
                        <td className="py-2 pr-3 align-top text-foreground">{row.label}</td>
                        {/* Wraps within a bounded width now that it carries the finding's own
                            sub-line and source, not a one-word tag. */}
                        <td className="min-w-32 max-w-64 py-2 align-top text-[12px] leading-snug text-muted-foreground">{row.detail}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="flex h-full items-center justify-center text-sm text-muted-foreground">
                {t("workspace.dataTableEmpty")}
              </p>
            )}
            </div>
          ) : (
            <div className="flex h-full flex-col gap-3">
              <AudioOverviewViewTabs view={audioOverviewView} onChange={setAudioOverviewView} />
              <div className="min-h-0 flex-1">
                {audioOverviewView === "history" ? <AudioOverviewHistory caseId={caseId} /> : isGeneratingAudioOverview ? (
              <PaneLoadingState fill>
                {audioRegen.running && !audioRegen.busy ? tTerminal("paneRegenerating") : tTerminal("paneUpdatingWithAnalysis")}
              </PaneLoadingState>
            ) : audioOverview ? (
              <div className="flex h-full flex-col gap-3">
                {isRecordingAudioOverview ? (
                  <div
                    role="status"
                    className="flex shrink-0 items-center gap-2 rounded-md border border-progress/40 bg-progress/10 px-3 py-2 text-xs font-medium text-progress"
                  >
                    <Loader2 className="h-3 w-3 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                    {t("workspace.audioOverviewRecording")}
                  </div>
                ) : (audioRecordFailed || audioScriptOnly) && !audioRegen.readOnly ? (
                  <div
                    role={audioRecordFailed ? "alert" : undefined}
                    className={`flex shrink-0 items-center gap-2 rounded-md border py-2 pr-2 pl-3 text-xs ${
                      audioRecordFailed ? "border-danger bg-danger/7 text-danger" : "border-border text-muted-foreground"
                    }`}
                  >
                    {audioRecordFailed ? t("workspace.audioOverviewRenderError") : t("workspace.audioOverviewHistoryScriptOnlyNote")}
                    <button
                      type="button"
                      onClick={() => recordAudioOverview.mutate(audioOverview.id)}
                      className={`ml-auto h-6 shrink-0 rounded-full border bg-transparent px-2.5 text-[10px] font-semibold uppercase tracking-[0.08em] ${
                        audioRecordFailed ? "border-danger text-danger" : "border-border text-foreground"
                      }`}
                    >
                      {audioRecordFailed ? t("workspace.audioOverviewRetryRecording") : t("workspace.audioOverviewRenderAudio")}
                    </button>
                  </div>
                ) : null}
                <div className="-mx-3 flex min-h-0 flex-1 flex-col">
                  <AudioOverviewTranscript
                    turns={audioOverview.turns}
                    checks={audioOverview.checks}
                    turnTimings={audioOverview.turnTimings}
                    sentenceTimings={audioOverview.sentenceTimings}
                    wordTimings={audioOverview.wordTimings}
                    currentTime={playbackTime}
                    duration={playbackDuration}
                    onSeek={renderedAudioUrl ? seekAudioOverview : undefined}
                    caption={t("workspace.audioOverviewCaption", {
                      date: new Date(audioOverview.createdAt).toLocaleString(dateLocale(), { dateStyle: "medium", timeStyle: "short" }),
                      count: audioOverview.turns.length,
                    })}
                  />
                </div>
              </div>
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-4 px-4 text-center">
                <div
                  className="relative flex h-16 w-16 items-center justify-center rounded-full border border-brand-gold/40 bg-brand-gold/10"
                  aria-hidden="true"
                >
                  <AudioLines className="h-7 w-7 text-brand-gold" />
                </div>
                <div className="flex max-w-xs flex-col gap-1.5">
                  <p className="text-[15px] font-semibold text-foreground">{t("workspace.audioOverviewAutoEmpty")}</p>
                  <p className="text-[13px] leading-relaxed text-muted-foreground">{t("workspace.audioOverviewAutoEmptyHint")}</p>
                </div>
              </div>
            )}
              </div>
            </div>
          )}
        </div>
      )}

      {expanded && openTile === "audioOverview" && renderedAudioUrl && !playerBarDismissed && (
        <AudioOverviewPlayerBar
          title={t("workspace.audioOverviewTile")}
          position={audioOverviewPosition}
          bands={hostBands(audioOverview?.turns ?? [], audioOverview?.turnTimings, playbackDuration)}
          isPlaying={isPlaying}
          currentTime={playbackTime}
          duration={playbackDuration}
          playbackRate={playbackRate}
          onTogglePlay={toggleAudioOverviewPlayback}
          onSeek={seekAudioOverview}
          onSkip={skipAudioOverview}
          onCycleRate={cycleAudioOverviewRate}
          onClose={dismissPlayerBar}
          onDownload={() => triggerBriefDownload(renderedAudioUrl, "audio-overview.mp3")}
          waveformUrl={renderedAudioUrl}
          waveformMedia={audioOverviewMediaElement}
          formatDuration={formatDuration}
        />
      )}

      {/* One <audio> for the whole panel — not rendered with the native `controls` UI; the
       * mini player row and the detail view (both below) drive it via the shared player hook, so
       * playback started from one keeps going (and stays reflected) if you open/close the detail
       * view mid-play. */}
      {audioElement}
    </aside>
  );
}

// Read-only — same conclusion+badge header and DecisionDetailBody body as the case-level
// DecisionCard (decisions-panel.tsx) and the chat DecisionDrawer, minus dispute/annotations:
// this thread's decision hasn't necessarily been promoted into the case graph (only happens for
// case-linked consultations), so there's no case-level row here to dispute against yet.
function DecisionRecordCard({ payload }: { payload: DecisionRecordPayload }) {
  return (
    <li className="@container rounded-lg border border-border px-4 py-4">
      {/* Stacked (badge above, full-width text) below the container's own `@sm` — not the
       * viewport's — since this renders inside both the mobile Studio tab and a resizable
       * desktop panel that can be narrower than the viewport implies. Side-by-side once there's
       * room; `flex-col-reverse` keeps the badge visually first without reordering the DOM. */}
      <div className="flex flex-col-reverse items-start gap-1.5 @sm:flex-row @sm:items-start @sm:justify-between @sm:gap-3">
        <p className="leading-5 font-medium text-foreground @sm:flex-1">{payload.conclusion}</p>
        <DecisionConfidenceBadge confidence={payload.confidence} />
      </div>
      <div className="mt-3">
        <DecisionDetailBody payload={payload} />
      </div>
    </li>
  );
}

function StudioTile({
  icon: Icon,
  iconSpinning = false,
  label,
  note,
  detail,
  expanded,
  onClick,
  disabled = false,
  disabledHint,
}: {
  icon: typeof Workflow;
  /** Spins the icon in place — used for a Loader2 icon while a tile is generating in the
   * background, so the collapsed rail itself communicates progress without needing the tile
   * open (see the Mind Map tile's auto-generate effect above). */
  iconSpinning?: boolean;
  label: string;
  /** Secondary status line under the label (e.g. "3 file(s)", "6 event(s)") — omitted when
   * there's nothing real to report yet, rather than showing a placeholder. Collapsed rail has
   * no room for it regardless. */
  note?: string;
  /** A muted sentence under the note that may wrap (the note itself is one truncated line). */
  detail?: string;
  expanded: boolean;
  onClick?: () => void;
  disabled?: boolean;
  disabledHint?: string;
}) {
  const railLabel = [label, note, detail].filter(Boolean).join(" · ");
  const tile = expanded ? (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex w-full flex-col gap-2.5 rounded-xl border border-border p-3 text-left transition-colors enabled:hover:bg-muted dark:enabled:hover:bg-overlay-hover enabled:hover:border-brand-gold/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold/50 disabled:opacity-50 disabled:cursor-default"
    >
      <Icon className={`h-4 w-4 shrink-0 text-brand-gold ${iconSpinning ? "animate-spin" : ""}`} aria-hidden="true" />
      {/* w-full (not items-start's shrink-to-fit) so this wrapper is actually width-constrained
       * by the tile — otherwise min-w-0/truncate below have no smaller width to clip against,
       * and a long label like "Generating audio overview…" renders at its full natural width
       * and visually spills out of the card instead of ellipsis-truncating in place. */}
      <span className="flex w-full min-w-0 flex-col gap-0.5">
        <span className="truncate text-[13px] font-medium text-foreground">{label}</span>
        {note && <span className="truncate text-[11px] text-muted-foreground">{note}</span>}
        {detail && <span className="break-keep text-[11px] text-muted-foreground">{detail}</span>}
      </span>
    </button>
  ) : (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      // The rail shows only the icon — name it (with its status) for screen readers and on hover.
      aria-label={railLabel}
      title={railLabel}
      className="flex w-9 items-center justify-center rounded-xl border border-border px-0 py-2.5 transition-colors enabled:hover:bg-muted dark:enabled:hover:bg-overlay-hover enabled:hover:border-brand-gold/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold/50 disabled:opacity-50 disabled:cursor-default"
    >
      <Icon className={`h-4 w-4 shrink-0 text-brand-gold ${iconSpinning ? "animate-spin" : ""}`} aria-hidden="true" />
    </button>
  );

  // Only wrap in a tooltip when a caller has something to say beyond what's already visible on
  // the tile itself (e.g. a busy tile's label already reads "Generating…"/"Refreshing…" — a
  // tooltip repeating that would just be a redundant, portaled duplicate that can render on top
  // of the case's own tab bar above this panel, with no boundary tying it to the panel's bounds).
  if (!disabled || !disabledHint) return tile;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{tile}</TooltipTrigger>
      <TooltipContent side={expanded ? "top" : "left"}>{disabledHint}</TooltipContent>
    </Tooltip>
  );
}
