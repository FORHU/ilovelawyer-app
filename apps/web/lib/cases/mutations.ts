import { useEffect } from "react"
import i18next from "i18next"
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query"
import { apiFetch, apiFetchRaw } from "@/lib/fetch"
import i18n from "@/lib/i18n/i18n"
import { caseKeys, chatKeys } from "@/lib/query-keys"
import { useNotificationSocketStatus } from "@/lib/notifications/queries"
import {
  CONFIRM_BATCH_SIZE,
  chunk,
  isAllowedFileType,
  mapPoolSettled,
  putFileToS3,
  putPartToS3,
  resolveContentType,
  UNSUPPORTED_FILE_TYPE_MESSAGE,
  UPLOAD_CONCURRENCY,
} from "@/lib/cases/upload-batch"
import { terminalKeys } from "@/lib/terminal/mutations"
import { graphViewKeys } from "@/lib/graph-view/mutations"
import type { CaseSnapshot } from "@/lib/terminal/types"
import { useUploadsStore } from "@/lib/store/uploads.store"
import { folderKeys } from "@/lib/folders/queries"
import { generateId } from "@/lib/id"

export interface Party {
  id: string
  name: string
  designation: string
  /** Lawyer-entered note shown under the name (e.g. "Rep. by Hollis & Marr"). */
  descriptor?: string | null
}

/** The real shape `/api/my-cases` accepts/returns today. Type of Action and Jurisdiction are
 * not yet supported by the backend — see CONTEXT.md pending section. */
export type CaseStatus = "ACTIVE" | "ARCHIVED"

/** CLAIMANT brought the case (claimant, applicant, the prosecution); RESPONDENT defends it. */
export type ClientSide = "CLAIMANT" | "RESPONDENT"

/** The real shape `/api/my-cases` accepts/returns today. Type of Action and Jurisdiction are
 * not yet supported by the backend — see CONTEXT.md pending section. */
/** Who created a case, for "Created by". */
export interface CaseCreator {
  id: string
  name: string
  avatarUrl: string | null
  /** Still a member of the case's organization (false once they've left or been removed). */
  isMember: boolean
}

export interface CaseRecord {
  id: string
  /** The creator — attribution only. Null once their account is deleted. */
  userId: string | null
  /** The creator, resolved; null once their account is deleted (createdByName still names them). */
  createdBy?: CaseCreator | null
  createdByName?: string | null
  /** Set on a portfolio copy: the case it was copied from when its creator left that organization. */
  copiedFromCaseId?: string | null
  copiedFromOrgName?: string | null
  copiedAt?: string | null
  /** Repeat copies of the same original ("Copy 2 of 2"); null when there's only one. */
  copyVersion?: { number: number; total: number } | null
  /** The original, while the user is back in its organization; null when they can't open it. */
  original?: { id: string; organizationName: string | null; changedSinceCopy: boolean } | null
  caseName: string
  parties: Party[]
  notes: string | null
  /** England and Wales / Scotland / Northern Ireland — UK-tenant-only. */
  ukJurisdiction?: string | null
  /** Which side the lawyer acts for; the AI findings are written from it. Null when not set. */
  clientSide?: ClientSide | null
  status: CaseStatus
  /** Only the org owner and people with a grant can reach it (ilovelawyer-api #346). */
  /** The client's files that couldn't be read or copied and so weren't shared into this case
   * (FORHU/ilovelawyer-client#316). Null on a case not seeded from a client's case, and absent
   * from older API builds — both mean nothing to report. */
  unsharedClientDocumentCount?: number | null
  confidential?: boolean
  /** Whether the current user can change this case — the API's own rule, per-case grants (a
   * creator's included) counted. Only present on list responses. */
  canEdit?: boolean
  createdAt: string
  /** Last real activity on the case (edits, documents, chat, decisions, events) — not views. */
  updatedAt: string
  /** When the current user last opened this case; null if never. Only present on list responses. */
  lastOpenedAt?: string | null
}

/** Lists the current user's cases, paginated (backend default: page 1, limit 20).
 * `search` is forwarded to the backend as a `search` query param so matching happens
 * across the user's full case set, not just the cases already fetched for this page.
 * `status` defaults to "ACTIVE" (matching the backend default) so every existing caller —
 * the calendar/transcription case-linking pickers and the Terminal landing page's case
 * switcher, none of which pass this param — automatically keeps excluding archived cases
 * without needing any change. Only Case Portfolio's own Archived tab passes "ARCHIVED". */
/** Case Portfolio's sort. "opened" is the requesting user's own Last opened; cases they've never
 * opened come after, in either order. Omitted, the API sorts by "updated", "desc". */
export type CaseListSort = "created" | "updated" | "opened"
export type CaseListOrder = "asc" | "desc"

export function useCasesQuery(
  page = 1,
  limit = 20,
  search = "",
  status: CaseStatus = "ACTIVE",
  createdBy?: string,
  { enabled = true, sort, order }: { enabled?: boolean; sort?: CaseListSort; order?: CaseListOrder } = {},
) {
  return useQuery({
    enabled,
    queryKey: caseKeys.list({ page, limit, search, status, createdBy, sort, order }),
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), limit: String(limit), status })
      if (search) params.set("search", search)
      if (createdBy) params.set("createdBy", createdBy)
      if (sort) params.set("sort", sort)
      if (order) params.set("order", order)
      return apiFetch<{ total: number; data: CaseRecord[] }>(`/api/my-cases?${params.toString()}`)
    },
  })
}

export function useCaseQuery(id: string) {
  return useQuery({
    queryKey: caseKeys.detail(id),
    queryFn: () => apiFetch<CaseRecord>(`/api/my-cases/${id}`),
    enabled: !!id,
    // A 403/404 means the case isn't in this workspace (see CaseUnavailable) — retrying won't
    // change that, it only delays saying so.
    retry: (failureCount, error) => {
      const status = (error as { status?: number }).status
      return status !== 401 && status !== 403 && status !== 404 && failureCount < 1
    },
  })
}

/** Records "Last opened" for the current user once per mount of the page that calls it (Workspace,
 * Terminal or the case detail page). Fire-and-forget — a failure only means a stale "Last opened"
 * date, so it never surfaces an error. Invalidates the case lists so Case Portfolio shows the new
 * date when the user goes back to it instead of waiting out the 5-minute cache. */
export function useMarkCaseOpened(id: string) {
  const queryClient = useQueryClient()
  useEffect(() => {
    if (!id) return
    apiFetchRaw(`/api/my-cases/${id}/opened`, { method: "POST" })
      .then(() => queryClient.invalidateQueries({ queryKey: caseKeys.lists() }))
      .catch(() => {})
  }, [id, queryClient])
}

export interface CreateCasePayload {
  caseName: string
  /** Legacy single-string form ("Name (Designation); …"); prefer `parties`. */
  partyInvolved?: string
  parties?: { name: string; designation: string }[]
  /** The free-text court / venue from step 1 ("서울중앙지방법원"). */
  jurisdiction?: string
  /** England and Wales / Scotland / Northern Ireland — UK-tenant-only, see Case.ukJurisdiction
   * on the backend. Distinct from the free-text court/venue `jurisdiction` above. */
  ukJurisdiction?: string
  /** Which side the lawyer acts for — required, and fixed once the case exists. */
  clientSide: ClientSide
  notes?: string
  /** An organization case hidden from the rest of the firm from the start; the creator manages
   * who else can see it. Not for a portfolio case, which is already private. */
  confidential?: boolean
}

export function useCreateCaseMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateCasePayload) =>
      apiFetch<CaseRecord>("/api/my-cases", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: caseKeys.lists() })
    },
  })
}

export interface UpdateCasePayload {
  caseName?: string
  /** Replaces the case's whole party list — send every party, not just the changed one. */
  parties?: { name: string; designation: string; descriptor?: string | null }[]
  notes?: string
  /** England and Wales / Scotland / Northern Ireland — UK-tenant-only. */
  ukJurisdiction?: string
}

export function useUpdateCaseMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateCasePayload }) =>
      apiFetch<CaseRecord>(`/api/my-cases/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: caseKeys.lists() })
      queryClient.invalidateQueries({ queryKey: caseKeys.detail(updated.id) })
      // The Terminal reads parties (and the case name) off the snapshot, not the case record.
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(updated.id) })
    },
  })
}

export function useDeleteCaseMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      // The API returns 204 No Content — parsing it as JSON (as apiFetch would) throws.
      await apiFetchRaw(`/api/my-cases/${id}`, { method: "DELETE" })
    },
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: caseKeys.lists() })
      queryClient.removeQueries({ queryKey: caseKeys.detail(id) })
    },
  })
}

/** Puts an archive/unarchive response into the case-detail cache. Only GET /api/my-cases/:id
 * reports unsharedClientDocumentCount, so a response without it keeps the cached one — otherwise
 * Studio's "couldn't be read" note would vanish after an archive until the next refetch. */
export function setCaseDetail(queryClient: QueryClient, updated: CaseRecord) {
  queryClient.setQueryData<CaseRecord>(caseKeys.detail(updated.id), (previous) =>
    updated.unsharedClientDocumentCount === undefined && previous?.unsharedClientDocumentCount !== undefined
      ? { ...updated, unsharedClientDocumentCount: previous.unsharedClientDocumentCount }
      : updated,
  )
}

// Archiving/unarchiving are independent of delete — a case in either status can still be
// deleted, and neither action blocks anything else on the case (documents, chat, etc. all keep
// working identically regardless of status). Both invalidate caseKeys.lists() broadly (same
// pattern as useUpdateCaseMutation/useDeleteCaseMutation above) so both the Active and Archived
// tab queries refetch — the case needs to disappear from one tab and appear in the other.
export function useArchiveCaseMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiFetch<CaseRecord>(`/api/my-cases/${id}/archive`, { method: "POST" }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: caseKeys.lists() })
      setCaseDetail(queryClient, updated)
    },
  })
}

export function useUnarchiveCaseMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiFetch<CaseRecord>(`/api/my-cases/${id}/unarchive`, { method: "POST" }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: caseKeys.lists() })
      setCaseDetail(queryClient, updated)
    },
  })
}

export interface BulkActionResult<T> {
  succeeded: T[]
  failed: { id: string; error: string }[]
}

/** Bulk "Select All" archive from the Active Cases tab — one request carrying every selected id
 * (see CaseSvc.archiveMany on the backend, which also cascades into each case's documents),
 * instead of firing N parallel single-item calls. Mirrors useBulkUnarchiveCasesMutation below. */
export function useBulkArchiveCasesMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (ids: string[]) =>
      apiFetch<BulkActionResult<CaseRecord>>("/api/my-cases/archive", {
        method: "POST",
        body: JSON.stringify({ ids }),
      }),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: caseKeys.lists() })
      result.succeeded.forEach((c) => setCaseDetail(queryClient, c))
    },
  })
}

/** Bulk "Select All" restore from the Archived Cases tab — one request carrying every selected id
 * (see CaseSvc.unarchiveMany on the backend, which also cascades into each case's documents),
 * instead of firing N parallel single-item calls. */
export function useBulkUnarchiveCasesMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (ids: string[]) =>
      apiFetch<BulkActionResult<CaseRecord>>("/api/my-cases/unarchive", {
        method: "POST",
        body: JSON.stringify({ ids }),
      }),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: caseKeys.lists() })
      result.succeeded.forEach((c) => setCaseDetail(queryClient, c))
    },
  })
}

export interface UserDocument {
  id: string
  userId: string
  caseId: string | null
  name: string
  fileUrl: string | null
  s3Key?: string | null
  documentType?: string | null
  /** AI-assigned (Chat Wonder), free-form — distinct from the user-supplied `documentType`.
   * Null while extraction/categorization hasn't finished yet. */
  category?: string | null
  /** The folder the document is in (ilovelawyer-api Folder); null = the case's or consultation's root. */
  folderId?: string | null
  fileSize?: number | null
  mimeType?: string | null
  aiSummary: string | null
  /** Background text-extraction/embedding status for chat retrieval. */
  ragStatus: "PENDING" | "READY" | "FAILED"
  /** Lawyer-curated subset shown in the Case Brief export's Exhibit list — not every uploaded
   * document is an Exhibit just by being uploaded. Defaults false. */
  isExhibit: boolean
  /** Pure visibility flag, same as Case.status — an ARCHIVED document stays fully intact (RAG
   * grounding, metadata, relationships) and is only hidden from the active document view. */
  status: "ACTIVE" | "ARCHIVED"
  createdAt: string
}

export interface BulkUploadResult {
  /** Documents the backend confirmed, in the same order as the input `files` minus any that
   * failed the presign/S3-PUT step (those never reach the confirm call at all) or that confirm
   * refused. */
  confirmed: UserDocument[]
  /** Files whose presign, S3 PUT, or confirm failed, with why: each file's own reason when
   * confirm refused just that file (e.g. a .pdf that isn't really a PDF). */
  failed: { file: File; reason: string }[]
  /** Parallel to `confirmed` — which input File each confirmed document came from. */
  succeededFiles: File[]
}

/** Where one file goes: its folder, and a category that stops AI categorization (a folder
 * upload's top-level folder name, or a folder card dropped onto). */
export interface UploadFilePlacement {
  folderId?: string | null
  category?: string
}

/** POST /api/lawyer/uploads/presign's answer per file: one PUT URL, or for a large file a
 * multipart upload with a URL per part. */
type PresignedUpload =
  | { key: string; uploadUrl: string }
  | { key: string; multipart: { uploadId: string; partSize: number; parts: { partNumber: number; url: string }[] } }

/** Parts of one large file in flight at once, and tries per part before the file fails. */
const PART_CONCURRENCY = 3
const PART_ATTEMPTS = 3

export interface UploadHooks {
  signal?: AbortSignal
  onFileProgress?: (file: File, fraction: number) => void
  /** Each file's end: done (confirmed), failed, or cancelled (stopped by `signal`). */
  onFileSettled?: (file: File, status: "done" | "failed" | "cancelled", error?: string) => void
}

/** Sends one file to S3: a single PUT, or its parts (each retried) and then the API's complete.
 * A retried part keeps the bytes it had reached until the retry passes them, so the progress it
 * reports never goes backwards. */
async function sendToStorage(item: PresignedUpload, file: File, contentType: string, onProgress?: (fraction: number) => void, signal?: AbortSignal) {
  if ("uploadUrl" in item) return putFileToS3(item.uploadUrl, file, contentType, onProgress, signal)
  const { uploadId, partSize, parts } = item.multipart
  const sent = new Array<number>(parts.length).fill(0)
  const report = () => onProgress?.(sent.reduce((a, b) => a + b, 0) / Math.max(file.size, 1))
  const settled = await mapPoolSettled(parts, PART_CONCURRENCY, async (part, i) => {
    const blob = file.slice(i * partSize, Math.min(file.size, (i + 1) * partSize))
    let lastError: unknown
    for (let attempt = 0; attempt < PART_ATTEMPTS && !signal?.aborted; attempt += 1) {
      try {
        const etag = await putPartToS3(part.url, blob, (fraction) => {
          sent[i] = Math.max(sent[i] ?? 0, fraction * blob.size)
          report()
        }, signal)
        // A part S3 accepted whose ETag the browser couldn't read goes up without one; the API
        // completes it from ListParts (ilovelawyer-api#845).
        return etag ? { partNumber: part.partNumber, etag } : { partNumber: part.partNumber }
      } catch (err) {
        lastError = err
      }
    }
    throw lastError ?? new Error("Upload to storage was cancelled")
  })
  const failedPart = settled.find((r) => r.status === "rejected")
  if (failedPart) throw (failedPart as PromiseRejectedResult).reason
  const withoutEtag = settled.filter((r) => !(r as PromiseFulfilledResult<{ etag?: string }>).value.etag).length
  if (withoutEtag) {
    // Diagnostics only: the bucket's CORS doesn't expose ETag, so the API completes from ListParts.
    console.warn(`Storage didn't expose the ETag of ${withoutEtag} part(s); completing through the API (ListParts)`, { key: item.key, uploadId })
  }
  const body = JSON.stringify({ key: item.key, uploadId, parts: settled.map((r) => (r as PromiseFulfilledResult<{ partNumber: number; etag?: string }>).value) })
  await completeMultipart(body, { key: item.key, uploadId }, signal)
}

/** Tries of the multipart complete call, and the backoff between them (1s, 2s, 4s; a Retry-After
 * from the API is honored up to the 8s cap). Same as client web. */
const COMPLETE_ATTEMPTS = 4
const COMPLETE_BACKOFF_MS = 1000
const COMPLETE_BACKOFF_CAP_MS = 8_000

function errorStatus(err: unknown): number | undefined {
  const status = (err as { status?: unknown } | null)?.status
  return typeof status === "number" ? status : undefined
}

/** A complete call worth repeating on the same upload ID: the API's 503 MULTIPART_RETRYABLE
 * (S3 was slow or throttled; the upload is kept open), a gateway that gave up (502, 504), or
 * no answer at all (fetch's TypeError). Same rule as client web. A session that has ended
 * ("Session expired", 401, 403) is never retried. The API's complete is replay-safe,
 * so calling it again after a lost success is fine. */
const RETRYABLE_COMPLETE_STATUSES = [502, 503, 504]
function isRetryableComplete(err: unknown): boolean {
  const status = errorStatus(err)
  return status === undefined ? err instanceof TypeError : RETRYABLE_COMPLETE_STATUSES.includes(status)
}

/** Seconds the API asked to wait: the Retry-After header, or `retryAfter` in the error body
 * when the header isn't readable cross-origin. */
function retryAfterSeconds(err: unknown): number | undefined {
  const e = err as { retryAfter?: unknown; body?: { retryAfter?: unknown } } | null
  const value = e?.retryAfter ?? e?.body?.retryAfter
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined
}

function waitBeforeRetry(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve()
    const timer = setTimeout(done, ms)
    signal?.addEventListener("abort", done, { once: true })
    function done() {
      clearTimeout(timer)
      signal?.removeEventListener("abort", done)
      resolve()
    }
  })
}

/** POST multipart/complete, retried with backoff on a retryable failure. Parts are never re-sent
 * and nothing is released between tries. A definite failure (e.g. 409 MULTIPART_INCOMPLETE) or
 * running out of tries fails the file with the plain copy; the caller's release then aborts the
 * upload. A signed-out session (401, 403) or a network error (also after the last try: the
 * person is offline) keeps its own message. */
async function completeMultipart(body: string, ids: { key: string; uploadId: string }, signal?: AbortSignal) {
  let lastError: unknown
  for (let attempt = 0; attempt < COMPLETE_ATTEMPTS; attempt += 1) {
    if (attempt > 0) {
      const retryAfter = retryAfterSeconds(lastError)
      const backoff = retryAfter !== undefined ? retryAfter * 1000 : COMPLETE_BACKOFF_MS * 2 ** (attempt - 1)
      await waitBeforeRetry(Math.min(backoff, COMPLETE_BACKOFF_CAP_MS), signal)
    }
    if (signal?.aborted) throw new Error("Upload to storage was cancelled")
    try {
      // Raw: only the status matters, so a 2xx with an empty or non-JSON body still counts as done.
      await apiFetchRaw("/api/lawyer/uploads/multipart/complete", { method: "POST", body, signal })
      return
    } catch (err) {
      lastError = err
      if (!isRetryableComplete(err)) break
    }
  }
  const status = errorStatus(lastError)
  if (status === undefined || status === 401 || status === 403) throw lastError
  console.error("Completing a multipart upload failed", { ...ids, err: lastError })
  throw new Error(i18n.t("uploads.couldNotFinish", { ns: "common" }), { cause: lastError })
}

/** POST /api/lawyer/uploads/confirm's answer: the documents made, in the order of the items that
 * passed, and each refused item with its own reason (ilovelawyer-api#888). */
export interface ConfirmUploadsResponse {
  documents: UserDocument[]
  failed: { key: string; name: string; error: string }[]
}

/** Frees the space reserved for files that won't be confirmed (failed or cancelled), and drops
 * their multipart parts, instead of leaving it held until the grant expires. Best-effort. */
async function releaseUploads(items: PresignedUpload[]) {
  if (!items.length) return
  await apiFetch("/api/lawyer/uploads/cancel", {
    method: "POST",
    body: JSON.stringify({ items: items.map((i) => ({ key: i.key, ...("multipart" in i ? { uploadId: i.multipart.uploadId } : {}) })) }),
  }).catch(() => undefined)
}

/** The lawyer app's one upload loop, used by every upload hook. Presigns in chunks of
 * CONFIRM_BATCH_SIZE through POST /api/lawyer/uploads/presign, sends each file to S3 (large ones
 * in parts) with a small concurrency pool, then confirms each chunk through
 * POST /api/lawyer/uploads/confirm. The lawyer's storage is the only limit (a chunk that doesn't
 * fit fails with the API's STORAGE_LIMIT_REACHED message); one failure doesn't block the rest.
 * `signal` stops it: files not yet confirmed are cancelled and their space released. */
export async function uploadFilesInChunks({
  files,
  caseId,
  consultationId,
  perFile,
  signal,
  onFileProgress,
  onFileSettled,
}: {
  files: File[]
  caseId?: string
  consultationId?: string
  perFile?: (file: File) => UploadFilePlacement
} & UploadHooks): Promise<BulkUploadResult> {
  const confirmed: UserDocument[] = []
  const failed: { file: File; reason: string }[] = []
  const succeededFiles: File[] = []
  const fail = (file: File, reason: string) => {
    const cancelled = !!signal?.aborted
    failed.push({ file, reason: cancelled ? "Cancelled" : reason })
    onFileSettled?.(file, cancelled ? "cancelled" : "failed", cancelled ? undefined : reason)
  }

  const allowedFiles = files.filter(isAllowedFileType)
  files.filter((f) => !isAllowedFileType(f)).forEach((file) => fail(file, UNSUPPORTED_FILE_TYPE_MESSAGE))

  for (const fileChunk of chunk(allowedFiles, CONFIRM_BATCH_SIZE)) {
    if (signal?.aborted) {
      fileChunk.forEach((file) => fail(file, "Cancelled"))
      continue
    }
    const contentTypes = fileChunk.map(resolveContentType)
    const placements = fileChunk.map((file) => perFile?.(file) ?? {})
    let items: PresignedUpload[]
    try {
      const res = await apiFetch<{ items: PresignedUpload[] }>("/api/lawyer/uploads/presign", {
        method: "POST",
        body: JSON.stringify({
          files: fileChunk.map((file, i) => ({
            filename: file.name,
            contentType: contentTypes[i],
            fileSize: file.size,
            ...(placements[i]!.folderId ? { folderId: placements[i]!.folderId } : {}),
          })),
          caseId,
          consultationId,
        }),
      })
      items = res.items
      if (!items || items.length !== fileChunk.length) throw new Error("Presign batch size mismatch")
    } catch (err) {
      const reason = err instanceof Error ? err.message : "Presign request failed"
      fileChunk.forEach((file) => fail(file, reason))
      continue
    }

    const settled = await mapPoolSettled(fileChunk, UPLOAD_CONCURRENCY, async (file, i) => {
      await sendToStorage(items[i]!, file, contentTypes[i]!, onFileProgress && ((fraction) => onFileProgress(file, fraction)), signal)
      return { file, item: items[i]!, contentType: contentTypes[i]!, placement: placements[i]! }
    })

    const unconfirmed: PresignedUpload[] = []
    const succeeded = settled.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []))
    settled.forEach((r, i) => {
      if (r.status === "rejected") {
        unconfirmed.push(items[i]!)
        fail(fileChunk[i]!, r.reason instanceof Error ? r.reason.message : String(r.reason))
      }
    })

    if (succeeded.length > 0 && signal?.aborted) {
      // Stopped after the bytes went up: don't add them to the case.
      succeeded.forEach(({ file, item }) => {
        unconfirmed.push(item)
        fail(file, "Cancelled")
      })
    } else if (succeeded.length > 0) {
      try {
        const { documents, failed: refused } = await apiFetch<ConfirmUploadsResponse>("/api/lawyer/uploads/confirm", {
          method: "POST",
          body: JSON.stringify({
            items: succeeded.map(({ file, item, contentType, placement }) => ({
              key: item.key,
              name: file.name,
              contentType,
              fileSize: file.size,
              ...(placement.folderId ? { folderId: placement.folderId } : {}),
              ...(placement.category ? { category: placement.category } : {}),
            })),
            caseId,
            consultationId,
          }),
        })
        // Only the refused files fail, each with its own reason; the rest are confirmed, and
        // `documents` lines up with them in order.
        const refusedByKey = new Map(refused.map((r) => [r.key, r.error]))
        const accepted = succeeded.filter(({ item }) => !refusedByKey.has(item.key))
        confirmed.push(...documents)
        succeededFiles.push(...accepted.map(({ file }) => file))
        accepted.forEach(({ file }) => onFileSettled?.(file, "done"))
        succeeded.forEach(({ file, item }) => {
          const reason = refusedByKey.get(item.key)
          if (reason === undefined) return
          unconfirmed.push(item)
          fail(file, reason)
        })
      } catch (err) {
        const reason = err instanceof Error ? err.message : "Confirm request failed"
        succeeded.forEach(({ file, item }) => {
          unconfirmed.push(item)
          fail(file, reason)
        })
      }
    }
    await releaseUploads(unconfirmed)
  }

  return { confirmed, failed, succeededFiles }
}

/** Runs an upload with a row in the Drive-style upload panel (UploadProgressPanel): progress per
 * file, a Cancel that stops it, and — if some files fail — a Retry that uploads only those again.
 * `run` is called with the files to send, so Retry can call it again with the failed ones. */
export async function runTrackedUpload({
  label,
  isFolder = false,
  files,
  run,
}: {
  label: string
  isFolder?: boolean
  files: File[]
  run: (files: File[], hooks: UploadHooks) => Promise<BulkUploadResult>
}): Promise<BulkUploadResult> {
  const store = useUploadsStore.getState()
  // generateId, not crypto.randomUUID: that's missing on plain-HTTP hosts other than localhost
  // (e.g. http://kr-dev.ilovelawyer.local), where it threw before any upload started.
  const id = generateId()
  const controller = new AbortController()
  store.start({ id, label, isFolder, files, cancel: () => controller.abort() })
  let result: BulkUploadResult = { confirmed: [], failed: [], succeededFiles: [] }
  try {
    result = await run(files, {
      signal: controller.signal,
      onFileProgress: (file, fraction) => useUploadsStore.getState().progress(id, file, fraction),
      onFileSettled: (file, status, error) => useUploadsStore.getState().settle(id, file, status, error),
    })
    return result
  } finally {
    const retryFiles = controller.signal.aborted ? [] : result.failed.map(({ file }) => file).filter(isAllowedFileType)
    useUploadsStore.getState().finish(id, retryFiles.length ? () => void runTrackedUpload({ label, isFolder, files: retryFiles, run }) : undefined)
  }
}

/** "3 files" or the one file's name, for an upload panel row. */
function filesLabel(files: File[]): string {
  return files.length === 1 ? files[0]!.name : i18next.t("uploads.fileCount", { ns: "common", count: files.length })
}

/** Uploads any number of files to a case, through uploadFilesInChunks (the lawyer upload
 * endpoints, where storage is the only limit). */
export function useUploadCaseDocumentsMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      files,
      caseId,
      folderId,
      category,
      onFileProgress,
      track = true,
      perFile: placeFile,
    }: {
      files: File[]
      caseId: string
      /** Each file's own folder (a folder queued in Create Case); overrides folderId/category. */
      perFile?: (file: File) => UploadFilePlacement
      /** Uploading into a folder: the documents land there and skip AI categorization. */
      folderId?: string | null
      /** A client-chosen category (skips AI categorization). */
      category?: string
      /** Each file's S3 upload progress, 0–1. */
      onFileProgress?: (file: File, fraction: number) => void
      /** Show the upload in the upload panel (default). */
      track?: boolean
    }): Promise<BulkUploadResult> => {
      const perFile = placeFile ?? (folderId || category ? () => ({ folderId, category }) : undefined)
      const send = (toSend: File[], hooks: UploadHooks) =>
        uploadFilesInChunks({
          files: toSend,
          caseId,
          perFile,
          ...hooks,
          onFileProgress: (file, fraction) => {
            hooks.onFileProgress?.(file, fraction)
            onFileProgress?.(file, fraction)
          },
        })
      return track ? runTrackedUpload({ label: filesLabel(files), files, run: send }) : send(files, {})
    },
    onSuccess: ({ confirmed }, { caseId }) => {
      if (confirmed.length > 0) {
        queryClient.invalidateQueries({ queryKey: caseKeys.timeline(caseId) })
        // The Legal Terminal's Evidence & Timeline panel reads documents from the case snapshot
        // (useCaseSnapshotQuery), a separate query from this Workspace-owned list — without this,
        // a document uploaded from the Terminal panel itself wouldn't appear there until its own
        // idle poll eventually caught up (see AI_JOB_IDLE_POLL_MS's sibling on the snapshot query).
        queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
      }
    },
  })
}

/** Uploads any number of files without requiring a caseId — unlike
 * useUploadCaseDocumentsMutation, which is case-only — through uploadFilesInChunks.
 * `consultationId` is sent on both presign (S3 key scoping, ADR 0011) and confirm (DB link). */
export function useUploadDocumentsMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      files,
      caseId,
      consultationId,
      onFileProgress,
      perFile,
    }: {
      files: File[]
      caseId?: string
      consultationId?: string
      /** Each file's S3 upload progress, 0–1. */
      onFileProgress?: (file: File, fraction: number) => void
      /** Each file's folder (a folder attached in the chat composer). */
      perFile?: (file: File) => UploadFilePlacement
    }): Promise<BulkUploadResult> => {
      return uploadFilesInChunks({ files, caseId, consultationId, onFileProgress, perFile })
    },
      // Splice the confirmed batch into the cache so the rows show instantly, then refetch once.
      // The refetch is not redundant: confirm runs per batch, so an early batch's documents can
      // finish extracting (and push document:ready, see document-socket.ts) BEFORE this runs —
      // and the spliced rows carry the ragStatus from their confirm response (PENDING), which
      // would overwrite that event and leave the badge stuck now that polling is a slow fallback.
    onSuccess: ({ confirmed }, { caseId, consultationId, perFile }) => {
      if (perFile && confirmed.length > 0) queryClient.invalidateQueries({ queryKey: folderKeys.all })
      if (caseId && confirmed.length > 0) {
        queryClient.setQueryData<UserDocument[]>(caseKeys.timeline(caseId), (old) =>
          old ? [...confirmed, ...old] : old,
        )
        queryClient.invalidateQueries({ queryKey: caseKeys.timeline(caseId) })
      }
      if (consultationId && confirmed.length > 0) {
        queryClient.invalidateQueries({ queryKey: chatKeys.documents(consultationId) })
      }
    },
  })
}

// While the shared socket is connected, ilovelawyer-api pushes document:started/ready/failed as
// the extraction queue works (see document-socket.ts), so polling is only a safety net — for a
// teammate's upload (pushes go to the uploader's room only), a missed event, or a second API
// instance. Without a socket it's the only signal, so it keeps the original 4s cadence.
const INDEXING_POLL_SOCKET_MS = 30_000
const INDEXING_POLL_NO_SOCKET_MS = 4_000

function refetchWhileIndexing(socketConnected: boolean) {
  return (query: { state: { data?: UserDocument[] } }) =>
    query.state.data?.some((doc) => doc.ragStatus === "PENDING")
      ? socketConnected
        ? INDEXING_POLL_SOCKET_MS
        : INDEXING_POLL_NO_SOCKET_MS
      : false
}

/** Lists the documents attached to a case. Uploading (useUploadCaseDocumentMutation)
 * invalidates `caseKeys.timeline(caseId)`, so this refetches automatically afterward.
 * The indexing badge flips to ready from document:* socket events; while any row is PENDING
 * this also polls as a fallback (see refetchWhileIndexing). */
export function useCaseDocumentsQuery(caseId: string) {
  const socketConnected = useNotificationSocketStatus() === "connected"
  return useQuery({
    queryKey: caseKeys.timeline(caseId),
    queryFn: () => apiFetch<UserDocument[]>(`/api/documents?caseId=${caseId}`),
    enabled: !!caseId,
    refetchInterval: refetchWhileIndexing(socketConnected),
  })
}

/** Archived counterpart of useCaseDocumentsQuery — separate query key so the Active and
 * Archived document views can be cached and refetched independently. */
export function useArchivedCaseDocumentsQuery(caseId: string, enabled = true) {
  return useQuery({
    queryKey: caseKeys.archivedTimeline(caseId),
    queryFn: () => apiFetch<UserDocument[]>(`/api/documents?caseId=${caseId}&status=ARCHIVED`),
    enabled: enabled && !!caseId,
  })
}

export function useConsultationDocumentsQuery(consultationId: string | undefined) {
  const socketConnected = useNotificationSocketStatus() === "connected"
  return useQuery({
    queryKey: chatKeys.documents(consultationId ?? ""),
    queryFn: () => apiFetch<UserDocument[]>(`/api/documents?consultationId=${consultationId}`),
    enabled: !!consultationId,
    refetchInterval: refetchWhileIndexing(socketConnected),
  })
}

/** Toggles a Case Document's Mark-as-Exhibit flag — the only editable field on a document today.
 * PATCH /api/documents/:id needs edit access to the document's case, same as delete/archive in
 * this endpoint family (ilovelawyer-api #345) — see canEditCases for who that is. */
export function useUpdateCaseDocumentMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ documentId, isExhibit }: { documentId: string; caseId: string; isExhibit: boolean }) => {
      await apiFetchRaw(`/api/documents/${documentId}`, {
        method: "PATCH",
        body: JSON.stringify({ isExhibit }),
      })
    },
    onSuccess: (_data, { documentId, caseId, isExhibit }) => {
      queryClient.setQueryData<UserDocument[]>(caseKeys.timeline(caseId), (old) =>
        old ? old.map((d) => (d.id === documentId ? { ...d, isExhibit } : d)) : old,
      )
    },
  })
}

export function useDeleteCaseDocumentMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ documentId }: { documentId: string; caseId: string }) => {
      await apiFetchRaw(`/api/documents/${documentId}`, { method: "DELETE" })
    },
    onSuccess: (_data, { documentId, caseId }) => {
      // Filter the deleted id out of the cache in place rather than invalidating — same
      // reasoning as the upload mutations above: no need for a refetch to learn what we
      // already know just deleted successfully. Deletable from either the active or the
      // Archived view (DocumentFileCard's delete button works in both), so both caches need
      // the patch — whichever one didn't contain this id is an unaffected no-op filter.
      queryClient.setQueryData<UserDocument[]>(caseKeys.timeline(caseId), (old) =>
        old ? old.filter((d) => d.id !== documentId) : old,
      )
      queryClient.setQueryData<UserDocument[]>(caseKeys.archivedTimeline(caseId), (old) =>
        old ? old.filter((d) => d.id !== documentId) : old,
      )
      // Same patch applied to the Legal Terminal's case snapshot — see the matching comment on
      // useUploadCaseDocumentsMutation's onSuccess for why this second query needs it too.
      queryClient.setQueriesData<CaseSnapshot>({ queryKey: terminalKeys.snapshot(caseId) }, (old) =>
        old ? { ...old, documents: old.documents.filter((d) => d.id !== documentId) } : old,
      )
      // The API clears documentId on this document's timeline events, so refetch them too.
      queryClient.invalidateQueries({ queryKey: graphViewKeys.all(caseId) })
    },
  })
}

// Archiving/unarchiving is a visibility flag: RAG grounding and chat still see an archived
// document, but the case snapshot (Legal Terminal counts, Evidence list, risk analysis) excludes
// it — so these also invalidate terminalKeys.snapshot, or the Terminal keeps a stale count.
export function useArchiveCaseDocumentMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ documentId }: { documentId: string; caseId: string }) =>
      apiFetch<UserDocument>(`/api/documents/${documentId}/archive`, { method: "POST" }),
    onSuccess: (_updated, { documentId, caseId }) => {
      queryClient.setQueryData<UserDocument[]>(caseKeys.timeline(caseId), (old) =>
        old ? old.filter((d) => d.id !== documentId) : old,
      )
      queryClient.invalidateQueries({ queryKey: caseKeys.archivedTimeline(caseId) })
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

export function useUnarchiveCaseDocumentMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ documentId }: { documentId: string; caseId: string }) =>
      apiFetch<UserDocument>(`/api/documents/${documentId}/unarchive`, { method: "POST" }),
    onSuccess: (_updated, { documentId, caseId }) => {
      queryClient.setQueryData<UserDocument[]>(caseKeys.archivedTimeline(caseId), (old) =>
        old ? old.filter((d) => d.id !== documentId) : old,
      )
      queryClient.invalidateQueries({ queryKey: caseKeys.timeline(caseId) })
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}

/** Bulk "Select All" restore from the Archived documents view — one request carrying every
 * selected id (see DocumentSvc.unarchiveMany on the backend), instead of firing N parallel
 * single-item calls like the (backend-endpoint-less) bulk archive flow above does. */
export function useBulkUnarchiveCaseDocumentsMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ documentIds }: { documentIds: string[]; caseId: string }) =>
      apiFetch<BulkActionResult<UserDocument>>("/api/documents/unarchive", {
        method: "POST",
        body: JSON.stringify({ ids: documentIds }),
      }),
    onSuccess: (result, { caseId }) => {
      const restoredIds = new Set(result.succeeded.map((d) => d.id))
      queryClient.setQueryData<UserDocument[]>(caseKeys.archivedTimeline(caseId), (old) =>
        old ? old.filter((d) => !restoredIds.has(d.id)) : old,
      )
      queryClient.invalidateQueries({ queryKey: caseKeys.timeline(caseId) })
      queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
    },
  })
}
