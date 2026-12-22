import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest"

// The lawyer upload loop (uploadFilesInChunks) and the upload panel's tracking around it, with
// the API and S3 replaced by fakes.

const apiFetch = vi.fn()
const putFileToS3 = vi.fn()
const putPartToS3 = vi.fn()

vi.mock("@/lib/fetch", () => ({ apiFetch: (...args: unknown[]) => apiFetch(...args), apiFetchRaw: vi.fn() }))
vi.mock("@/lib/cases/upload-batch", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/cases/upload-batch")>()
  return {
    ...actual,
    putFileToS3: (...args: unknown[]) => putFileToS3(...args),
    putPartToS3: (...args: unknown[]) => putPartToS3(...args),
  }
})

import { runTrackedUpload, uploadFilesInChunks } from "@/lib/cases/mutations"
import { batchTotals, useUploadsStore } from "@/lib/store/uploads.store"

const MB = 1024 * 1024

function sizedFile(name: string, size: number): File {
  const file = new File(["x"], name)
  Object.defineProperty(file, "size", { value: size })
  Object.defineProperty(file, "slice", { value: (start: number, end: number) => ({ size: end - start }) })
  return file
}

function body(call: unknown[]) {
  return JSON.parse((call[1] as { body: string }).body)
}

beforeEach(() => {
  apiFetch.mockReset()
  putFileToS3.mockReset().mockResolvedValue(undefined)
  putPartToS3.mockReset()
  useUploadsStore.setState({ batches: [] })
})
afterEach(() => vi.restoreAllMocks())

describe("uploadFilesInChunks", () => {
  it("sends a small file in one PUT and a large one in parts, then completes and confirms", async () => {
    const small = sizedFile("a.pdf", 1 * MB)
    const large = sizedFile("hearing.mp4", 250 * MB)
    let partCalls = 0
    putPartToS3.mockImplementation(async () => `"etag-${++partCalls}"`)
    apiFetch.mockImplementation(async (url: string) => {
      if (url.endsWith("/presign")) {
        return {
          items: [
            { key: "k-small", uploadUrl: "https://s3/small" },
            {
              key: "k-large",
              multipart: {
                uploadId: "up-1",
                partSize: 100 * MB,
                parts: [1, 2, 3].map((n) => ({ partNumber: n, url: `https://s3/part-${n}` })),
              },
            },
          ],
        }
      }
      if (url.endsWith("/confirm")) return { documents: [{ id: "d1" }, { id: "d2" }], failed: [] }
      return undefined
    })

    const result = await uploadFilesInChunks({ files: [small, large], caseId: "c1", perFile: () => ({ folderId: "f1", category: "Evidence" }) })

    expect(result.confirmed).toHaveLength(2)
    expect(putFileToS3).toHaveBeenCalledTimes(1)
    expect(putPartToS3).toHaveBeenCalledTimes(3)
    const complete = apiFetch.mock.calls.find(([url]) => url.endsWith("/multipart/complete"))!
    expect(body(complete)).toMatchObject({ key: "k-large", uploadId: "up-1" })
    expect(body(complete).parts).toHaveLength(3)
    const confirm = apiFetch.mock.calls.find(([url]) => url.endsWith("/confirm"))!
    expect(body(confirm).items[0]).toMatchObject({ key: "k-small", folderId: "f1", category: "Evidence" })
    const presign = apiFetch.mock.calls.find(([url]) => url.endsWith("/presign"))!
    expect(body(presign).files[1]).toMatchObject({ fileSize: 250 * MB, folderId: "f1" })
  })

  it("retries a failed part and releases the space of a file that still fails", async () => {
    const file = sizedFile("hearing.mp4", 150 * MB)
    putPartToS3.mockRejectedValue(new Error("Network error uploading to storage"))
    apiFetch.mockImplementation(async (url: string) =>
      url.endsWith("/presign")
        ? { items: [{ key: "k1", multipart: { uploadId: "up-1", partSize: 100 * MB, parts: [{ partNumber: 1, url: "p1" }, { partNumber: 2, url: "p2" }] } }] }
        : undefined,
    )
    const result = await uploadFilesInChunks({ files: [file], caseId: "c1" })
    expect(result.failed).toHaveLength(1)
    expect(putPartToS3.mock.calls.length).toBeGreaterThanOrEqual(3)
    const cancel = apiFetch.mock.calls.find(([url]) => url.endsWith("/cancel"))!
    expect(body(cancel).items).toEqual([{ key: "k1", uploadId: "up-1" }])
    expect(apiFetch.mock.calls.some(([url]) => url.endsWith("/confirm"))).toBe(false)
  })

  it("never reports less progress when a part is retried", async () => {
    const file = sizedFile("hearing.mp4", 200 * MB)
    let failedOnce = false
    putPartToS3.mockImplementation(async (url: string, _blob: Blob, onProgress?: (f: number) => void) => {
      if (url === "p1" && !failedOnce) {
        failedOnce = true
        onProgress?.(0.9)
        throw new Error("Network error uploading to storage")
      }
      onProgress?.(0.2)
      onProgress?.(1)
      return `"etag-${url}"`
    })
    apiFetch.mockImplementation(async (url: string) => {
      if (url.endsWith("/presign")) {
        return { items: [{ key: "k1", multipart: { uploadId: "up-1", partSize: 100 * MB, parts: [{ partNumber: 1, url: "p1" }, { partNumber: 2, url: "p2" }] } }] }
      }
      if (url.endsWith("/confirm")) return { documents: [{ id: "d1" }], failed: [] }
      return undefined
    })
    const seen: number[] = []
    const result = await uploadFilesInChunks({ files: [file], caseId: "c1", onFileProgress: (_f, fraction) => seen.push(fraction) })
    expect(result.confirmed).toHaveLength(1)
    expect(seen.length).toBeGreaterThan(2)
    seen.forEach((fraction, i) => expect(fraction).toBeGreaterThanOrEqual(seen[i - 1] ?? 0))
    expect(seen.at(-1)).toBe(1)
  })

  it("fails only the file confirm refused, with its own reason, and releases just that one (#1183)", async () => {
    const real = sizedFile("real.pdf", 10)
    const notes = sizedFile("notes.txt", 20)
    const fake = sizedFile("fake.pdf", 30)
    apiFetch.mockImplementation(async (url: string) => {
      if (url.endsWith("/presign")) {
        return { items: ["k-real", "k-notes", "k-fake"].map((key) => ({ key, uploadUrl: `https://s3/${key}` })) }
      }
      if (url.endsWith("/confirm")) {
        return {
          documents: [{ id: "d-real" }, { id: "d-notes" }],
          failed: [{ key: "k-fake", name: "fake.pdf", error: "fake.pdf doesn't look like a real .pdf file." }],
        }
      }
      return undefined
    })
    const settled: [string, string, string | undefined][] = []

    const result = await uploadFilesInChunks({
      files: [real, notes, fake],
      caseId: "c1",
      onFileSettled: (file, status, error) => settled.push([file.name, status, error]),
    })

    expect(result.confirmed.map((d) => d.id)).toEqual(["d-real", "d-notes"])
    expect(result.succeededFiles).toEqual([real, notes])
    expect(result.failed).toEqual([{ file: fake, reason: "fake.pdf doesn't look like a real .pdf file." }])
    expect(settled).toEqual(
      expect.arrayContaining([
        ["real.pdf", "done", undefined],
        ["notes.txt", "done", undefined],
        ["fake.pdf", "failed", "fake.pdf doesn't look like a real .pdf file."],
      ]),
    )
    const cancel = apiFetch.mock.calls.find(([url]) => url.endsWith("/cancel"))!
    expect(body(cancel).items).toEqual([{ key: "k-fake" }])
  })

  it("fails every file with its own reason when confirm refuses them all", async () => {
    const a = sizedFile("a.pdf", 10)
    const b = sizedFile("b.pdf", 10)
    apiFetch.mockImplementation(async (url: string) => {
      if (url.endsWith("/presign")) return { items: [{ key: "ka", uploadUrl: "u" }, { key: "kb", uploadUrl: "u" }] }
      if (url.endsWith("/confirm")) {
        return { documents: [], failed: [{ key: "ka", name: "a.pdf", error: "a is bad" }, { key: "kb", name: "b.pdf", error: "b is bad" }] }
      }
      return undefined
    })
    const result = await uploadFilesInChunks({ files: [a, b], caseId: "c1" })
    expect(result.confirmed).toEqual([])
    expect(result.failed.map((f) => f.reason)).toEqual(["a is bad", "b is bad"])
  })

  it("reports the storage-full message for a chunk the API refuses", async () => {
    apiFetch.mockRejectedValue(new Error("This upload is 3 GB; you have 1 GB of storage free (15 GB on your plan)."))
    const result = await uploadFilesInChunks({ files: [sizedFile("a.pdf", 1)], caseId: "c1" })
    expect(result.failed[0]!.reason).toMatch(/storage free/)
  })
})

describe("runTrackedUpload", () => {
  it("shows the upload in the panel and offers Retry for the files that failed", async () => {
    const ok = sizedFile("ok.pdf", 10)
    const bad = sizedFile("bad.pdf", 20)
    const run = vi.fn(async (files: File[], hooks: { onFileSettled?: (f: File, s: "done" | "failed", e?: string) => void }) => {
      files.forEach((f) => hooks.onFileSettled?.(f, f === bad ? "failed" : "done", f === bad ? "boom" : undefined))
      return { confirmed: [], succeededFiles: files.filter((f) => f !== bad), failed: files.includes(bad) ? [{ file: bad, reason: "boom" }] : [] }
    })

    await runTrackedUpload({ label: "2 files", files: [ok, bad], run })

    const [batch] = useUploadsStore.getState().batches
    expect(batchTotals(batch!)).toMatchObject({ done: 1, failed: 1, active: false })
    expect(batch!.retry).toBeTypeOf("function")
    batch!.retry!()
    await vi.waitFor(() => expect(run).toHaveBeenCalledTimes(2))
    expect(run.mock.calls[1]![0]).toEqual([bad])
  })

  it("works where crypto.randomUUID is missing (plain HTTP on a non-localhost host)", async () => {
    // What a non-secure page gets: crypto exists, randomUUID doesn't.
    const original = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(globalThis.crypto), "randomUUID")
    Object.defineProperty(globalThis.crypto, "randomUUID", { value: undefined, configurable: true })
    onTestFinished(() => {
      delete (globalThis.crypto as { randomUUID?: unknown }).randomUUID
      if (original && !("randomUUID" in globalThis.crypto)) Object.defineProperty(globalThis.crypto, "randomUUID", original)
    })
    const file = sizedFile("a.pdf", 10)
    const result = await runTrackedUpload({
      label: "a.pdf",
      files: [file],
      run: async (files, hooks) => {
        files.forEach((f) => hooks.onFileSettled?.(f, "done"))
        return { confirmed: [], failed: [], succeededFiles: files }
      },
    })
    expect(result.succeededFiles).toEqual([file])
    expect(batchTotals(useUploadsStore.getState().batches[0]!)).toMatchObject({ done: 1, failed: 0 })
  })

  it("cancels: the panel's Cancel aborts the signal and offers no Retry", async () => {
    const file = sizedFile("a.pdf", 10)
    const run = vi.fn(
      (files: File[], hooks: { signal?: AbortSignal }) =>
        new Promise<{ confirmed: never[]; failed: { file: File; reason: string }[]; succeededFiles: File[] }>((resolve) => {
          hooks.signal!.addEventListener("abort", () => resolve({ confirmed: [], succeededFiles: [], failed: files.map((f) => ({ file: f, reason: "Cancelled" })) }))
        }),
    )
    const done = runTrackedUpload({ label: "a.pdf", files: [file], run })
    useUploadsStore.getState().batches[0]!.cancel!()
    await done
    const [batch] = useUploadsStore.getState().batches
    expect(batch!.retry).toBeUndefined()
    expect(batchTotals(batch!).active).toBe(false)
  })
})
