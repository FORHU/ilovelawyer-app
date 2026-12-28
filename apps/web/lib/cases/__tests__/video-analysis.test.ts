import { describe, expect, it, vi } from "vitest"
import { QueryClient } from "@tanstack/react-query"
import {
  applyVideoProgress,
  isVideoDocument,
  registerVideoAnalysisSocketHandler,
  videoAnalysisKey,
  viewOf,
  type VideoAnalysisStatus,
  type VideoProgressPayload,
} from "@/lib/cases/video-analysis"

const status = (s: Partial<VideoAnalysisStatus>): VideoAnalysisStatus => ({ documentId: "d1", status: "PENDING", ...s })

const progress = (p: Partial<VideoProgressPayload>): VideoProgressPayload => ({
  documentId: "d1",
  caseId: "case1",
  consultationId: null,
  status: "RUNNING",
  stage: "segments",
  segmentsDone: 1,
  segmentCount: 4,
  nextAttemptAt: null,
  holdReason: null,
  ...p,
})

describe("isVideoDocument", () => {
  it("knows a video by its type or its extension", () => {
    expect(isVideoDocument({ name: "cctv.MP4", mimeType: null })).toBe(true)
    expect(isVideoDocument({ name: "clip", mimeType: "video/quicktime" })).toBe(true)
    expect(isVideoDocument({ name: "memo.m4a", mimeType: "audio/mp4" })).toBe(false)
    expect(isVideoDocument({ name: "lease.pdf", mimeType: "application/pdf" })).toBe(false)
  })
})

describe("viewOf", () => {
  it("shows nothing with no job, or for a video kept to its transcript", () => {
    expect(viewOf(undefined).kind).toBe("hidden")
    expect(viewOf(status({ status: null })).kind).toBe("hidden")
    expect(viewOf(status({ holdReason: "NOT_ANALYZABLE" })).kind).toBe("hidden")
  })

  it("counts the parts while they run, then the final analysis", () => {
    expect(viewOf(status({ status: "RUNNING", segmentsDone: 2, segmentCount: 5 }))).toEqual({ kind: "running", done: 2, total: 5 })
    expect(viewOf(status({ status: "RUNNING", segmentsDone: 5, segmentCount: 5 })).kind).toBe("final")
    expect(viewOf(status({ status: "RUNNING", segmentsDone: 1, segmentCount: 5 }), "final").kind).toBe("final")
  })

  it("says why a video is waiting", () => {
    expect(viewOf(status({ holdReason: "CONSENT" }))).toEqual({ kind: "held", reason: "consent" })
    expect(viewOf(status({ holdReason: "BIG_VIDEO" }))).toEqual({ kind: "held", reason: "big" })
    expect(viewOf(status({ holdReason: "USER_MONTHLY_LIMIT" }))).toEqual({ kind: "held", reason: "limit" })
    expect(viewOf(status({ holdReason: null })).kind).toBe("queued")
  })

  it("is done only with an analysis, and failed when dead-lettered", () => {
    expect(viewOf(status({ status: "DONE", analysisReady: true })).kind).toBe("done")
    expect(viewOf(status({ status: "DONE", analysisReady: false })).kind).toBe("hidden")
    expect(viewOf(status({ status: "DEAD_LETTER" })).kind).toBe("failed")
    expect(viewOf(status({ status: "RETRY_WAIT" })).kind).toBe("waiting")
  })
})

describe("applyVideoProgress", () => {
  it("writes the event into the video's cached status", () => {
    const qc = new QueryClient()
    applyVideoProgress(qc, progress({ segmentsDone: 3 }))
    expect(qc.getQueryData<VideoAnalysisStatus>(videoAnalysisKey("case1", "d1"))).toMatchObject({ status: "RUNNING", segmentsDone: 3, segmentCount: 4 })
  })

  it("refetches on done, for the analysis text the event doesn't carry", () => {
    const qc = new QueryClient()
    const spy = vi.spyOn(qc, "invalidateQueries")
    applyVideoProgress(qc, progress({ status: "DONE", stage: "done", segmentsDone: 4 }))
    expect(spy).toHaveBeenCalledWith({ queryKey: videoAnalysisKey("case1", "d1") })
  })

  it("listens on the shared socket and removes its listener on cleanup", () => {
    const listeners = new Map<string, (p: VideoProgressPayload) => void>()
    const socket = {
      on: vi.fn((event: string, fn: (p: VideoProgressPayload) => void) => listeners.set(event, fn)),
      off: vi.fn((event: string) => listeners.delete(event)),
    }
    const qc = new QueryClient()
    const cleanup = registerVideoAnalysisSocketHandler(socket as never, qc)
    expect([...listeners.keys()]).toEqual(["document:video-progress"])
    listeners.get("document:video-progress")!(progress({}))
    expect(qc.getQueryData(videoAnalysisKey("case1", "d1"))).toBeTruthy()
    cleanup()
    expect(listeners.size).toBe(0)
  })
})
