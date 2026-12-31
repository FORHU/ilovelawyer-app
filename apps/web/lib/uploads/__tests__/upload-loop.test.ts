import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest"

// The lawyer upload loop (uploadFilesInChunks) and the upload panel's tracking around it, with
// the API and S3 replaced by fakes.

const apiFetch = vi.fn()
const putFileToS3 = vi.fn()
const putPartToS3 = vi.fn()

// apiFetchRaw (used for multipart/complete) goes through the same fake; its result is ignored.
vi.mock("@/lib/fetch", () => ({ apiFetch: (...args: unknown[]) => apiFetch(...args), apiFetchRaw: (...args: unknown[]) => apiFetch(...args) }))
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

  it("completes parts whose ETag couldn't be read without one, uploading each part once (ilovelawyer-api#845)", async () => {
    const file = sizedFile("hearing.mp4", 250 * MB)
    // Part 2's ETag was readable, parts 1 and 3 weren't (bucket CORS doesn't expose ETag).
    putPartToS3.mockImplementation(async (url: string) => (url === "p2" ? '"etag-2"' : null))
    apiFetch.mockImplementation(async (url: string) => {
      if (url.endsWith("/presign")) {
        return {
          items: [
            {
              key: "k1",
              multipart: { uploadId: "up-1", partSize: 100 * MB, parts: [1, 2, 3].map((n) => ({ partNumber: n, url: `p${n}` })) },
            },
          ],
        }
      }
      if (url.endsWith("/confirm")) return { documents: [{ id: "d1" }], failed: [] }
      return undefined
    })

    const result = await uploadFilesInChunks({ files: [file], caseId: "c1" })

    expect(result.failed).toEqual([])
    expect(result.confirmed).toHaveLength(1)
    expect(putPartToS3).toHaveBeenCalledTimes(3)
    const complete = apiFetch.mock.calls.find(([url]) => url.endsWith("/multipart/complete"))!
    expect(body(complete)).toEqual({
      key: "k1",
      uploadId: "up-1",
      parts: [{ partNumber: 1 }, { partNumber: 2, etag: '"etag-2"' }, { partNumber: 3 }],
    })
    expect(apiFetch.mock.calls.some(([url]) => url.endsWith("/cancel"))).toBe(false)
  })

  it("sends a ~1 GB file's 11 parts once each, sized from the part size, with no ETags readable", async () => {
    const file = sizedFile("trial.mp4", 1024 * MB)
    const partNumbers = Array.from({ length: 11 }, (_, i) => i + 1)
    putPartToS3.mockResolvedValue(null)
    apiFetch.mockImplementation(async (url: string) => {
      if (url.endsWith("/presign")) {
        return { items: [{ key: "k1", multipart: { uploadId: "up-1", partSize: 100 * MB, parts: partNumbers.map((n) => ({ partNumber: n, url: `p${n}` })) } }] }
      }
      if (url.endsWith("/confirm")) return { documents: [{ id: "d1" }], failed: [] }
      return undefined
    })

    const result = await uploadFilesInChunks({ files: [file], caseId: "c1" })

    expect(result.confirmed).toHaveLength(1)
    expect(putPartToS3).toHaveBeenCalledTimes(11)
    const sizes = putPartToS3.mock.calls.map(([, blob]) => (blob as { size: number }).size)
    expect(sizes.reduce((a, b) => a + b, 0)).toBe(1024 * MB)
    expect(sizes.at(-1)).toBe(24 * MB)
    const complete = apiFetch.mock.calls.find(([url]) => url.endsWith("/multipart/complete"))!
    expect(body(complete).parts).toEqual(partNumbers.map((partNumber) => ({ partNumber })))
  })

  it("fails the file at once with plain copy when the API can't complete it, and releases the upload", async () => {
    const file = sizedFile("hearing.mp4", 150 * MB)
    putPartToS3.mockResolvedValue(null)
    apiFetch.mockImplementation(async (url: string) => {
      if (url.endsWith("/presign")) {
        return { items: [{ key: "k1", multipart: { uploadId: "up-1", partSize: 100 * MB, parts: [{ partNumber: 1, url: "p1" }, { partNumber: 2, url: "p2" }] } }] }
      }
      if (url.endsWith("/multipart/complete")) throw Object.assign(new Error("Part 2 is missing from storage"), { status: 400 })
      return undefined
    })
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    const settledWith: (string | undefined)[] = []

    const result = await uploadFilesInChunks({ files: [file], caseId: "c1", onFileSettled: (_f, _s, error) => settledWith.push(error) })

    expect(result.failed).toEqual([{ file, reason: "Upload couldn't be finished. Please try again or contact support." }])
    expect(settledWith).toEqual(["Upload couldn't be finished. Please try again or contact support."])
    expect(putPartToS3).toHaveBeenCalledTimes(2)
    expect(apiFetch.mock.calls.filter(([url]) => url.endsWith("/multipart/complete"))).toHaveLength(1)
    const cancel = apiFetch.mock.calls.find(([url]) => url.endsWith("/cancel"))!
    expect(body(cancel).items).toEqual([{ key: "k1", uploadId: "up-1" }])
    expect(apiFetch.mock.calls.some(([url]) => url.endsWith("/confirm"))).toBe(false)
  })

  it.each([
    ["a signed-out session", Object.assign(new Error("Session expired"), { status: 401 })],
    ["a network error", new TypeError("Failed to fetch")],
  ])("keeps the real message when completing fails with %s", async (_label, error) => {
    putPartToS3.mockResolvedValue(null)
    apiFetch.mockImplementation(async (url: string) => {
      if (url.endsWith("/presign")) {
        return { items: [{ key: "k1", multipart: { uploadId: "up-1", partSize: 100 * MB, parts: [{ partNumber: 1, url: "p1" }] } }] }
      }
      if (url.endsWith("/multipart/complete")) throw error
      return undefined
    })
    vi.useFakeTimers()
    onTestFinished(() => void vi.useRealTimers())
    const running = uploadFilesInChunks({ files: [sizedFile("a.mp4", 100 * MB + 1)], caseId: "c1" })
    await vi.runAllTimersAsync()
    const result = await running
    expect(result.failed[0]!.reason).toBe(error.message)
  })

  describe("completing after the parts went up (ET06)", () => {
    const COPY = "Upload couldn't be finished. Please try again or contact support."
    const retryable = () => Object.assign(new Error("Storage is busy"), { status: 503, code: "MULTIPART_RETRYABLE" })

    /** A 2-part upload whose complete call answers with `complete(attempt)` (throw to fail). */
    async function upload(complete: (attempt: number) => unknown) {
      vi.useFakeTimers()
      onTestFinished(() => void vi.useRealTimers())
      vi.spyOn(console, "error").mockImplementation(() => undefined)
      putPartToS3.mockResolvedValue('"etag"')
      let attempts = 0
      apiFetch.mockImplementation(async (url: string) => {
        if (url.endsWith("/presign")) {
          return { items: [{ key: "k1", multipart: { uploadId: "up-1", partSize: 100 * MB, parts: [{ partNumber: 1, url: "p1" }, { partNumber: 2, url: "p2" }] } }] }
        }
        if (url.endsWith("/multipart/complete")) return complete(++attempts)
        if (url.endsWith("/confirm")) return { documents: [{ id: "d1" }], failed: [] }
        return undefined
      })
      const running = uploadFilesInChunks({ files: [sizedFile("hearing.mp4", 150 * MB)], caseId: "c1" })
      await vi.runAllTimersAsync()
      const result = await running
      const calls = (suffix: string) => apiFetch.mock.calls.filter(([url]) => url.endsWith(suffix))
      return { result, completes: calls("/multipart/complete"), cancels: calls("/cancel"), confirms: calls("/confirm") }
    }

    it("retries complete once after a 503 and confirms, without re-sending parts or releasing", async () => {
      const { result, completes, cancels, confirms } = await upload((n) => {
        if (n === 1) throw retryable()
      })
      expect(result.confirmed).toHaveLength(1)
      expect(result.failed).toEqual([])
      expect(completes).toHaveLength(2)
      expect(body(completes[1]!)).toEqual(body(completes[0]!))
      expect(putPartToS3).toHaveBeenCalledTimes(2)
      expect(cancels).toHaveLength(0)
      expect(confirms).toHaveLength(1)
    })

    it("fails the file with the plain copy after four 503s, then releases the upload", async () => {
      const { result, completes, cancels, confirms } = await upload(() => {
        throw retryable()
      })
      expect(completes).toHaveLength(4)
      expect(result.failed.map((f) => f.reason)).toEqual([COPY])
      expect(putPartToS3).toHaveBeenCalledTimes(2)
      expect(cancels).toHaveLength(1)
      expect(body(cancels[0]!).items).toEqual([{ key: "k1", uploadId: "up-1" }])
      expect(confirms).toHaveLength(0)
    })

    it("fails at once on a 409 MULTIPART_INCOMPLETE and releases", async () => {
      const { result, completes, cancels } = await upload(() => {
        throw Object.assign(new Error("Part 2 is missing"), { status: 409, code: "MULTIPART_INCOMPLETE" })
      })
      expect(completes).toHaveLength(1)
      expect(result.failed.map((f) => f.reason)).toEqual([COPY])
      expect(cancels).toHaveLength(1)
    })

    it.each([502, 504])("retries complete after a gateway %s", async (status) => {
      const { result, completes, cancels } = await upload((n) => {
        if (n === 1) throw Object.assign(new Error("Gateway"), { status })
      })
      expect(completes).toHaveLength(2)
      expect(result.confirmed).toHaveLength(1)
      expect(cancels).toHaveLength(0)
    })

    it("doesn't retry an error that isn't a network failure or a retryable status", async () => {
      const { result, completes } = await upload(() => {
        throw new Error("Session expired")
      })
      expect(completes).toHaveLength(1)
      expect(result.failed.map((f) => f.reason)).toEqual(["Session expired"])
    })

    it("reads retryAfter from the error body when the header isn't readable", async () => {
      vi.useFakeTimers()
      onTestFinished(() => void vi.useRealTimers())
      putPartToS3.mockResolvedValue('"etag"')
      let attempts = 0
      apiFetch.mockImplementation(async (url: string) => {
        if (url.endsWith("/presign")) return { items: [{ key: "k1", multipart: { uploadId: "up-1", partSize: 100 * MB, parts: [{ partNumber: 1, url: "p1" }] } }] }
        if (url.endsWith("/multipart/complete") && ++attempts === 1) throw Object.assign(retryable(), { body: { retryAfter: 3 } })
        if (url.endsWith("/confirm")) return { documents: [{ id: "d1" }], failed: [] }
        return undefined
      })
      const running = uploadFilesInChunks({ files: [sizedFile("a.mp4", 100 * MB + 1)], caseId: "c1" })
      await vi.advanceTimersByTimeAsync(2_900)
      expect(attempts).toBe(1)
      await vi.advanceTimersByTimeAsync(200)
      expect(attempts).toBe(2)
      expect((await running).confirmed).toHaveLength(1)
    })

    it("stops waiting and doesn't retry once the upload is cancelled", async () => {
      vi.useFakeTimers()
      onTestFinished(() => void vi.useRealTimers())
      putPartToS3.mockResolvedValue('"etag"')
      let attempts = 0
      apiFetch.mockImplementation(async (url: string) => {
        if (url.endsWith("/presign")) return { items: [{ key: "k1", multipart: { uploadId: "up-1", partSize: 100 * MB, parts: [{ partNumber: 1, url: "p1" }] } }] }
        if (url.endsWith("/multipart/complete")) {
          attempts += 1
          throw retryable()
        }
        return undefined
      })
      const controller = new AbortController()
      const running = uploadFilesInChunks({ files: [sizedFile("a.mp4", 100 * MB + 1)], caseId: "c1", signal: controller.signal })
      await vi.advanceTimersByTimeAsync(500)
      controller.abort()
      const result = await running
      expect(attempts).toBe(1)
      expect(result.failed.map((f) => f.reason)).toEqual(["Cancelled"])
      const complete = apiFetch.mock.calls.find(([url]) => url.endsWith("/multipart/complete"))!
      expect((complete[1] as { signal?: AbortSignal }).signal).toBe(controller.signal)
    })

    it("retries complete after a network error", async () => {
      const { result, completes, cancels } = await upload((n) => {
        if (n === 1) throw new TypeError("Failed to fetch")
      })
      expect(completes).toHaveLength(2)
      expect(result.confirmed).toHaveLength(1)
      expect(cancels).toHaveLength(0)
    })

    it("waits the API's Retry-After, capped at 8s, before trying again", async () => {
      vi.useFakeTimers()
      onTestFinished(() => void vi.useRealTimers())
      putPartToS3.mockResolvedValue('"etag"')
      let attempts = 0
      apiFetch.mockImplementation(async (url: string) => {
        if (url.endsWith("/presign")) return { items: [{ key: "k1", multipart: { uploadId: "up-1", partSize: 100 * MB, parts: [{ partNumber: 1, url: "p1" }] } }] }
        if (url.endsWith("/multipart/complete") && ++attempts === 1) throw Object.assign(retryable(), { retryAfter: 60 })
        if (url.endsWith("/confirm")) return { documents: [{ id: "d1" }], failed: [] }
        return undefined
      })
      const running = uploadFilesInChunks({ files: [sizedFile("a.mp4", 100 * MB + 1)], caseId: "c1" })
      // Retry-After 60 is capped at 8s, like client web.
      await vi.advanceTimersByTimeAsync(7_900)
      expect(attempts).toBe(1)
      await vi.advanceTimersByTimeAsync(200)
      expect(attempts).toBe(2)
      expect((await running).confirmed).toHaveLength(1)
    })
  })

  it("retries a part that fails once, then completes", async () => {
    const file = sizedFile("hearing.mp4", 150 * MB)
    let firstTry = true
    putPartToS3.mockImplementation(async (url: string) => {
      if (url === "p1" && firstTry) {
        firstTry = false
        throw new Error("Network error uploading to storage")
      }
      return null
    })
    apiFetch.mockImplementation(async (url: string) => {
      if (url.endsWith("/presign")) {
        return { items: [{ key: "k1", multipart: { uploadId: "up-1", partSize: 100 * MB, parts: [{ partNumber: 1, url: "p1" }, { partNumber: 2, url: "p2" }] } }] }
      }
      if (url.endsWith("/confirm")) return { documents: [{ id: "d1" }], failed: [] }
      return undefined
    })

    const result = await uploadFilesInChunks({ files: [file], caseId: "c1" })

    expect(result.confirmed).toHaveLength(1)
    expect(putPartToS3.mock.calls.filter(([url]) => url === "p1")).toHaveLength(2)
    expect(putPartToS3.mock.calls.filter(([url]) => url === "p2")).toHaveLength(1)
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
