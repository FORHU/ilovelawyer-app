/** Files per presign/confirm request (ilovelawyer-api DOCUMENT_UPLOAD_BATCH_MAX). Only how a selection is
 * chunked into requests — not a limit on how many files can be uploaded. */
export const CONFIRM_BATCH_SIZE = 50

/** Concurrent S3 PUTs (and per-file work after a batch presign). Stay inside the browser's ~6–10 connection pool. */
export const UPLOAD_CONCURRENCY = 8

export function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size) as T[])
  return out
}

/** Like Promise.allSettled, but at most `concurrency` fns run at once. */
export async function mapPoolSettled<T, R>(
  items: readonly T[],
  concurrency: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<PromiseSettledResult<R>[]> {
  const results: PromiseSettledResult<R>[] = new Array(items.length)
  let next = 0

  async function worker() {
    while (true) {
      const index = next++
      if (index >= items.length) return
      try {
        results[index] = { status: "fulfilled", value: await fn(items[index] as T, index) }
      } catch (reason) {
        results[index] = { status: "rejected", reason }
      }
    }
  }

  const workers = Math.min(Math.max(concurrency, 1), items.length)
  await Promise.all(Array.from({ length: workers }, () => worker()))
  return results
}

/** Windows browsers in particular often leave File.type blank for .docx/.xlsx (and others). An
 * empty Content-Type breaks the upload chain — the presign/confirm Joi schemas reject an empty
 * string, and even where they don't, the browser may substitute its own value on the actual PUT,
 * which no longer matches what was signed and gets a 403 from S3. Resolve a real value from the
 * extension once per file and reuse it for the presign request, the S3 PUT header, and the
 * confirm call's mimeType so all three always agree. */
const EXTENSION_CONTENT_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  xlsm: "application/vnd.ms-excel.sheet.macroEnabled.12",
  xlam: "application/vnd.ms-excel.addin.macroEnabled.12",
  txt: "text/plain",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  mp3: "audio/mpeg",
  mp4: "video/mp4",
  m4a: "audio/mp4",
  wav: "audio/wav",
  // A screen or webcam recording from Chrome. Transcribed, and analysed as video.
  webm: "video/webm",
  // mov (the iPhone's default), avi and mkv (common in CCTV exports) need the API's MediaConvert
  // to pull their sound out, so they are offered only once it is set up there
  // (NEXT_PUBLIC_VIDEO_CONTAINER_FORMATS=true, alongside the API's MEDIACONVERT_ROLE_ARN).
  ...(process.env.NEXT_PUBLIC_VIDEO_CONTAINER_FORMATS === "true"
    ? { mov: "video/quicktime", avi: "video/x-msvideo", mkv: "video/x-matroska" }
    : {}),
}

export function resolveContentType(file: File): string {
  if (file.type) return file.type
  const ext = file.name.split(".").pop()?.toLowerCase()
  return (ext && EXTENSION_CONTENT_TYPES[ext]) || "application/octet-stream"
}

/** The formats Document Analysis / case evidence upload declares support for. Drives both the
 * `<input accept>` hints and the actual pre-upload rejection below — `accept` alone doesn't stop
 * drag-and-drop or an "All files" picker choice, so callers must still filter through
 * `isAllowedFileType`. */
export const ALLOWED_EXTENSIONS = Object.keys(EXTENSION_CONTENT_TYPES)

/** Built from the same list as the check above, so the message can't name a type that is refused
 * or leave out one that is. Reads like ilovelawyer-api's own "Supported formats" message. */
export const ALLOWED_FILE_TYPES_LABEL = ALLOWED_EXTENSIONS.map((ext) => ext.toUpperCase()).join(", ")

export const UNSUPPORTED_FILE_TYPE_MESSAGE = `Unsupported file type. Supported formats: ${ALLOWED_FILE_TYPES_LABEL}.`

export function isAllowedFileType(file: File): boolean {
  const ext = file.name.split(".").pop()?.toLowerCase()
  return !!ext && ALLOWED_EXTENSIONS.includes(ext)
}

/** "1 TB", "1.4 GB", "350 MB" — binary units. */
export function formatBytes(bytes: number): string {
  const units = ["B", "KB", "MB", "GB", "TB"]
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  const rounded = unit === 0 ? String(value) : value.toFixed(1).replace(/\.0$/, "")
  return `${rounded} ${units[unit]}`
}

export interface UploadSelectionCheck {
  /** Files to upload. */
  accepted: File[]
  /** Unsupported file types, dropped. */
  unsupported: File[]
}

/** The one pre-upload check every upload surface runs: drop unsupported types. There's no size or
 * count limit on lawyer uploads (decided 2026-12-04). */
export function checkUploadSelection(files: readonly File[]): UploadSelectionCheck {
  return { accepted: files.filter(isAllowedFileType), unsupported: files.filter((f) => !isAllowedFileType(f)) }
}

/** Straight to S3 — not apiFetch, so we never attach the API bearer token to a third-party URL.
 * `contentType` must be the exact value that was signed at presign time (see resolveContentType) —
 * S3 rejects a PUT whose Content-Type header doesn't match the signature with a 403. The URL also
 * signs the file's size; the browser sets Content-Length from the File itself, so they match.
 * XMLHttpRequest rather than fetch because only it reports upload progress (`onProgress`, 0–1),
 * which a file of several hundred MB needs to not look stuck. */
export function putFileToS3(
  uploadUrl: string,
  file: Blob,
  contentType: string,
  onProgress?: (fraction: number) => void,
  signal?: AbortSignal,
): Promise<void> {
  return xhrPut(uploadUrl, file, contentType, onProgress, signal).then(() => undefined)
}

/** One part of a multipart upload (ilovelawyer-api LawyerUploadSvc), to its presigned part URL.
 * Resolves with the part's ETag, or null when S3 accepted the part (2xx) but the browser can't read
 * the header — it's only readable cross-origin when the bucket's CORS config exposes ETag. A null
 * part is still sent to the complete call: the API reads the missing ETags back from S3 (ListParts,
 * ilovelawyer-api#845). Not an error, so the 100 MB part isn't uploaded again for nothing. */
export async function putPartToS3(
  partUrl: string,
  part: Blob,
  onProgress?: (fraction: number) => void,
  signal?: AbortSignal,
): Promise<string | null> {
  const etag = (await xhrPut(partUrl, part, undefined, onProgress, signal))?.trim()
  return etag || null
}

/** The response's ETag, or null when it can't be read (not exposed by CORS, or no header API). */
function readEtag(xhr: XMLHttpRequest): string | null {
  try {
    return typeof xhr.getResponseHeader === "function" ? xhr.getResponseHeader("ETag") : null
  } catch {
    return null
  }
}

function xhrPut(
  url: string,
  body: Blob,
  contentType: string | undefined,
  onProgress?: (fraction: number) => void,
  signal?: AbortSignal,
): Promise<string | null> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new Error("Upload to storage was cancelled"))
    const xhr = new XMLHttpRequest()
    xhr.open("PUT", url)
    if (contentType) xhr.setRequestHeader("Content-Type", contentType)
    if (onProgress) {
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && e.total > 0) onProgress(e.loaded / e.total)
      }
    }
    const onAbort = () => xhr.abort()
    signal?.addEventListener("abort", onAbort, { once: true })
    const cleanup = () => signal?.removeEventListener("abort", onAbort)
    xhr.onload = () => {
      cleanup()
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(1)
        resolve(readEtag(xhr))
        return
      }
      const text = typeof xhr.responseText === "string" ? xhr.responseText : ""
      reject(new Error(`Upload to storage failed (${xhr.status})${text ? `: ${text.slice(0, 200)}` : ""}`))
    }
    xhr.onerror = () => {
      cleanup()
      reject(new Error("Network error uploading to storage"))
    }
    xhr.onabort = () => {
      cleanup()
      reject(new Error("Upload to storage was cancelled"))
    }
    xhr.send(body)
  })
}
