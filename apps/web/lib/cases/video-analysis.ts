import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query"
import type { Socket } from "socket.io-client"
import { apiFetch } from "@/lib/fetch"
import { caseKeys } from "@/lib/query-keys"
import type { UserDocument } from "@/lib/cases/mutations"

/** A video's analysis by gpt-6.3-astra (ilovelawyer-api VideoAnalysisSvc). The document itself is
 * READY on its transcript the whole time; the analysis is added on top of it, part by part, so the
 * case chat can answer about what the video shows. Mirrors
 * GET /api/my-cases/:caseId/documents/:documentId/video-analysis (statusForDocument). */
export interface VideoAnalysisStatus {
  documentId: string
  /** VideoAnalysisJob.status, or null when the video has no analysis job (analysis is off, or the
   * document isn't a video). */
  status: "PENDING" | "RUNNING" | "RETRY_WAIT" | "DEAD_LETTER" | "DONE" | null
  /** Why a PENDING job is waiting: CONSENT, BIG_VIDEO, USER_MONTHLY_LIMIT, TENANT_MONTHLY_LIMIT,
   * ORG_MONTHLY_CAP, or NOT_ANALYZABLE (set aside: transcript only). */
  holdReason?: string | null
  segmentsDone?: number
  segmentCount?: number
  nextAttemptAt?: string | null
  analysisReady?: boolean
  /** The analysis of the whole video, once it is DONE. */
  analysis?: string | null
  finishedAt?: string | null
  failed?: boolean
}

/** "document:video-progress" (ilovelawyer-api src/lib/socket.ts VideoProgressPayload). */
export interface VideoProgressPayload {
  documentId: string
  caseId: string | null
  consultationId: string | null
  status: Exclude<VideoAnalysisStatus["status"], null>
  stage: "segments" | "final" | "waiting" | "held" | "done"
  segmentsDone: number
  segmentCount: number
  nextAttemptAt: string | null
  holdReason: string | null
}

export const VIDEO_PROGRESS_EVENT = "document:video-progress"

const VIDEO_EXTENSIONS = ["mp4", "webm", "mov", "avi", "mkv"]

/** Whether a document is a video the API may analyze (VIDEO_DOCUMENT_EXTENSIONS / MIME types). */
export function isVideoDocument(doc: Pick<UserDocument, "name" | "mimeType">): boolean {
  if (doc.mimeType?.startsWith("video/")) return true
  const ext = doc.name.split(".").pop()?.toLowerCase()
  return !!ext && VIDEO_EXTENSIONS.includes(ext)
}

export const videoAnalysisKey = (caseId: string, documentId: string) =>
  [...caseKeys.all, "video-analysis", caseId, documentId] as const

/** The video's analysis status, for the document card after a reload. Kept fresh by the
 * document:video-progress socket event while the page is open, and by a slow poll while it runs
 * (an event is lost when the extraction worker, not the API, runs the job). */
export function useVideoAnalysis(caseId: string | null | undefined, doc: Pick<UserDocument, "id" | "name" | "mimeType" | "ragStatus">) {
  const enabled = !!caseId && doc.ragStatus === "READY" && isVideoDocument(doc)
  return useQuery({
    queryKey: videoAnalysisKey(caseId ?? "", doc.id),
    queryFn: () => apiFetch<VideoAnalysisStatus>(`/api/my-cases/${caseId}/documents/${doc.id}/video-analysis`),
    enabled,
    staleTime: 30_000,
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status === "RUNNING" || status === "RETRY_WAIT" || (status === "PENDING" && !query.state.data?.holdReason)
        ? 60_000
        : false
    },
  })
}

/** "Try again" on a failed analysis: POST .../video-analysis/retry puts the job back on the queue
 * (only a DEAD_LETTER job; it resumes from its first unfinished part). The answer is the new
 * status, so the card shows "queued" at once and the poll and socket take it from there. */
export function useRetryVideoAnalysis(caseId: string | null | undefined, documentId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () =>
      apiFetch<VideoAnalysisStatus>(`/api/my-cases/${caseId}/documents/${documentId}/video-analysis/retry`, { method: "POST" }),
    onSuccess: (status) => queryClient.setQueryData(videoAnalysisKey(caseId ?? "", documentId), status),
  })
}

export type VideoAnalysisView =
  | { kind: "hidden" }
  | { kind: "queued" }
  | { kind: "running"; done: number; total: number }
  | { kind: "final" }
  | { kind: "waiting" }
  | { kind: "held"; reason: "consent" | "big" | "limit" }
  | { kind: "failed" }
  | { kind: "done" }

/** What the card shows for a video's analysis. Nothing when there's no job, or the video is set
 * aside (transcript only: analysis off for its uploader, a KR video, no file). */
export function viewOf(status: VideoAnalysisStatus | undefined, stage?: VideoProgressPayload["stage"]): VideoAnalysisView {
  if (!status?.status) return { kind: "hidden" }
  switch (status.status) {
    case "DONE":
      return status.analysisReady === false ? { kind: "hidden" } : { kind: "done" }
    case "DEAD_LETTER":
      return { kind: "failed" }
    case "RETRY_WAIT":
      return { kind: "waiting" }
    case "RUNNING": {
      const total = status.segmentCount ?? 0
      const done = status.segmentsDone ?? 0
      if (stage === "final" || (total > 0 && done >= total)) return { kind: "final" }
      return total > 0 ? { kind: "running", done, total } : { kind: "queued" }
    }
    case "PENDING":
      switch (status.holdReason) {
        case null:
        case undefined:
          return { kind: "queued" }
        case "CONSENT":
          return { kind: "held", reason: "consent" }
        case "BIG_VIDEO":
          return { kind: "held", reason: "big" }
        case "USER_MONTHLY_LIMIT":
        case "TENANT_MONTHLY_LIMIT":
        case "ORG_MONTHLY_CAP":
          return { kind: "held", reason: "limit" }
        default:
          return { kind: "hidden" }
      }
  }
}

// The last stage each video's progress event named, for telling "writing the final analysis"
// from "parts done" (the status route doesn't carry it). A reload forgets it.
const lastStage = new Map<string, VideoProgressPayload["stage"]>()

export function lastVideoStage(documentId: string): VideoProgressPayload["stage"] | undefined {
  return lastStage.get(documentId)
}

/** Applies one document:video-progress event to the video's cached status. The final analysis
 * text isn't in the event, so a "done" refetches the status to get it. */
export function applyVideoProgress(queryClient: QueryClient, payload: VideoProgressPayload): void {
  if (!payload.caseId) return
  lastStage.set(payload.documentId, payload.stage)
  const key = videoAnalysisKey(payload.caseId, payload.documentId)
  queryClient.setQueryData<VideoAnalysisStatus>(key, (old) => ({
    ...(old ?? { documentId: payload.documentId }),
    documentId: payload.documentId,
    status: payload.status,
    holdReason: payload.status === "PENDING" ? payload.holdReason : null,
    segmentsDone: payload.segmentsDone,
    segmentCount: payload.segmentCount,
    nextAttemptAt: payload.nextAttemptAt,
    failed: payload.status === "DEAD_LETTER",
  }))
  if (payload.stage === "done") queryClient.invalidateQueries({ queryKey: key })
}

/** Subscribes document:video-progress on the shared socket. Returns the cleanup. */
export function registerVideoAnalysisSocketHandler(socket: Socket, queryClient: QueryClient): () => void {
  const handler = (payload: VideoProgressPayload) => applyVideoProgress(queryClient, payload)
  socket.on(VIDEO_PROGRESS_EVENT, handler)
  return () => {
    socket.off(VIDEO_PROGRESS_EVENT, handler)
  }
}
