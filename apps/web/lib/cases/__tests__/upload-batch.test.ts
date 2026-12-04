import { afterEach, describe, expect, it, vi } from "vitest"
import {
  ALLOWED_EXTENSIONS,
  ALLOWED_FILE_TYPES_LABEL,
  checkUploadSelection,
  isAllowedFileType,
  resolveContentType,
  UNSUPPORTED_FILE_TYPE_MESSAGE,
  formatBytes,
  putFileToS3,
} from "@/lib/cases/upload-batch"

const MB = 1024 * 1024

/** A File that reports `size` without allocating it. */
function fakeFile(name: string, size: number): File {
  const file = new File([], name)
  Object.defineProperty(file, "size", { value: size })
  return file
}

const GB = 1024 * MB

describe("checkUploadSelection", () => {
  it("has no size cap when free storage is unknown or unlimited", () => {
    const files = [fakeFile("hearing.mp4", 30 * GB), fakeFile("b.pdf", 900 * MB)]
    const result = checkUploadSelection(files)
    expect(result.exceedsFreeStorage).toBe(false)
    expect(result.accepted).toEqual(files)
    expect(result.totalBytes).toBe(30 * GB + 900 * MB)
  })

  it("accepts a selection that exactly fills the free storage", () => {
    const files = [fakeFile("a.pdf", 2 * GB), fakeFile("b.pdf", 1 * GB)]
    const result = checkUploadSelection(files, 0, 3 * GB)
    expect(result.exceedsFreeStorage).toBe(false)
    expect(result.accepted).toEqual(files)
  })

  it("rejects the whole selection 1 byte over the free storage — nothing is accepted", () => {
    const files = [fakeFile("a.pdf", 2 * GB), fakeFile("b.pdf", 1 * GB + 1)]
    const result = checkUploadSelection(files, 0, 3 * GB)
    expect(result.exceedsFreeStorage).toBe(true)
    expect(result.accepted).toEqual([])
    expect(result.totalBytes).toBe(3 * GB + 1)
  })

  it("counts files already queued against the free storage", () => {
    const result = checkUploadSelection([fakeFile("b.pdf", 500 * MB)], 600 * MB, 1 * GB)
    expect(result.exceedsFreeStorage).toBe(true)
    expect(result.totalBytes).toBe(1100 * MB)
    expect(result.accepted).toEqual([])
  })

  it("drops unsupported types before taking the total", () => {
    const exe = fakeFile("setup.exe", 20 * GB)
    const pdf = fakeFile("brief.pdf", 10 * MB)
    const result = checkUploadSelection([exe, pdf], 0, 1 * GB)
    expect(result.unsupported).toEqual([exe])
    expect(result.exceedsFreeStorage).toBe(false)
    expect(result.accepted).toEqual([pdf])
    expect(result.totalBytes).toBe(10 * MB)
  })

  it("allows zero-byte files", () => {
    const result = checkUploadSelection([fakeFile("empty.txt", 0)], 0, 0)
    expect(result.accepted).toHaveLength(1)
  })
})

describe("formatBytes", () => {
  it("uses binary units, up to TB", () => {
    expect(formatBytes(0)).toBe("0 B")
    expect(formatBytes(1536)).toBe("1.5 KB")
    expect(formatBytes(350 * MB)).toBe("350 MB")
    expect(formatBytes(1.4 * GB)).toBe("1.4 GB")
    expect(formatBytes(15 * GB)).toBe("15 GB")
    expect(formatBytes(1024 * GB)).toBe("1 TB")
  })
})

describe("putFileToS3", () => {
  /** Minimal XMLHttpRequest stand-in: records the request, then plays back `script`. */
  class FakeXhr {
    static last: FakeXhr
    static script: (xhr: FakeXhr) => void
    method = ""
    url = ""
    headers: Record<string, string> = {}
    status = 0
    responseText = ""
    upload: { onprogress: ((e: { lengthComputable: boolean; loaded: number; total: number }) => void) | null } = {
      onprogress: null,
    }
    onload: (() => void) | null = null
    onerror: (() => void) | null = null
    onabort: (() => void) | null = null
    open(method: string, url: string) {
      this.method = method
      this.url = url
    }
    setRequestHeader(name: string, value: string) {
      this.headers[name] = value
    }
    send() {
      FakeXhr.last = this
      FakeXhr.script(this)
    }
  }

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("PUTs with the signed Content-Type and reports progress up to 1", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeXhr)
    FakeXhr.script = (xhr) => {
      xhr.upload.onprogress?.({ lengthComputable: true, loaded: 50, total: 100 })
      xhr.status = 200
      xhr.onload?.()
    }
    const progress: number[] = []
    await putFileToS3("https://s3.example/k", fakeFile("a.pdf", 100), "application/pdf", (f) => progress.push(f))

    expect(FakeXhr.last.method).toBe("PUT")
    expect(FakeXhr.last.headers["Content-Type"]).toBe("application/pdf")
    expect(progress).toEqual([0.5, 1])
  })

  it("rejects with S3's status, e.g. a 403 for a size that doesn't match the signed one", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeXhr)
    FakeXhr.script = (xhr) => {
      xhr.status = 403
      xhr.responseText = "<Error><Code>SignatureDoesNotMatch</Code></Error>"
      xhr.onload?.()
    }
    await expect(putFileToS3("https://s3.example/k", fakeFile("a.pdf", 1), "application/pdf")).rejects.toThrow(
      /Upload to storage failed \(403\): <Error><Code>SignatureDoesNotMatch/,
    )
  })

  it("rejects on a network error", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeXhr)
    FakeXhr.script = (xhr) => xhr.onerror?.()
    await expect(putFileToS3("https://s3.example/k", fakeFile("a.pdf", 1), "application/pdf")).rejects.toThrow(
      "Network error uploading to storage",
    )
  })
})

describe("supported file types (#990)", () => {
  it.each(["phone-photo.heic", "IMG_0001.HEIC", "screenshot.webp", "voice-memo.m4a", "recording.wav"])("accepts %s", (name) => {
    expect(isAllowedFileType(new File([], name))).toBe(true)
  })

  it("still refuses executables and says which formats are supported", () => {
    expect(isAllowedFileType(new File([], "setup.exe"))).toBe(false)
    expect(UNSUPPORTED_FILE_TYPE_MESSAGE).toMatch(/^Unsupported file type. Supported formats: .*WEBP, HEIC.*M4A.*WAV.$/)
  })

  it("names every accepted type in the message, so the list can't drift from the check", () => {
    expect(ALLOWED_FILE_TYPES_LABEL.split(", ").sort()).toEqual(ALLOWED_EXTENSIONS.map((e) => e.toUpperCase()).sort())
  })

  it("gives a file the browser left untyped a real content type", () => {
    expect(resolveContentType(new File([], "voice-memo.m4a"))).toBe("audio/mp4")
    expect(resolveContentType(new File([], "recording.wav"))).toBe("audio/wav")
    expect(resolveContentType(new File([], "phone-photo.heic"))).toBe("image/heic")
    expect(resolveContentType(new File([], "screenshot.webp"))).toBe("image/webp")
  })
})
