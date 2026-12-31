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
  putPartToS3,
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
  it("has no size limit: any size, any number of files", () => {
    const files = [fakeFile("hearing.mp4", 30 * GB), ...Array.from({ length: 500 }, (_, i) => fakeFile(`p${i}.pdf`, 900 * MB))]
    const result = checkUploadSelection(files)
    expect(result.accepted).toEqual(files)
    expect(result.unsupported).toEqual([])
  })

  it("drops unsupported types only", () => {
    const exe = fakeFile("setup.exe", 20 * GB)
    const pdf = fakeFile("brief.pdf", 10 * MB)
    const empty = fakeFile("empty.txt", 0)
    const result = checkUploadSelection([exe, pdf, empty])
    expect(result.unsupported).toEqual([exe])
    expect(result.accepted).toEqual([pdf, empty])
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
    /** Response headers the page can read; S3's ETag is only here when the bucket's CORS exposes it. */
    responseHeaders: Record<string, string> = {}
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
    getResponseHeader(name: string) {
      return this.responseHeaders[name] ?? null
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

  describe("putPartToS3 (ilovelawyer-api#845)", () => {
    it("resolves with the part's ETag when storage exposes it", async () => {
      vi.stubGlobal("XMLHttpRequest", FakeXhr)
      FakeXhr.script = (xhr) => {
        xhr.status = 200
        xhr.responseHeaders.ETag = '"abc123"'
        xhr.onload?.()
      }
      await expect(putPartToS3("https://s3.example/part-1", fakeFile("p", 1))).resolves.toBe('"abc123"')
      expect(FakeXhr.last.method).toBe("PUT")
    })

    it("resolves null, not an error, when the part was stored but the ETag header can't be read", async () => {
      vi.stubGlobal("XMLHttpRequest", FakeXhr)
      FakeXhr.script = (xhr) => {
        xhr.status = 200
        xhr.onload?.()
      }
      const progress: number[] = []
      await expect(putPartToS3("https://s3.example/part-1", fakeFile("p", 1), (f) => progress.push(f))).resolves.toBeNull()
      expect(progress).toEqual([1])
    })

    it("treats an empty ETag header like a missing one", async () => {
      vi.stubGlobal("XMLHttpRequest", FakeXhr)
      FakeXhr.script = (xhr) => {
        xhr.status = 200
        xhr.responseHeaders.ETag = "  "
        xhr.onload?.()
      }
      await expect(putPartToS3("https://s3.example/part-1", fakeFile("p", 1))).resolves.toBeNull()
    })

    it("resolves null when reading the header throws", async () => {
      class ThrowingXhr extends FakeXhr {
        getResponseHeader(): string | null {
          throw new Error("Refused to get unsafe header")
        }
      }
      vi.stubGlobal("XMLHttpRequest", ThrowingXhr)
      FakeXhr.script = (xhr) => {
        xhr.status = 200
        xhr.onload?.()
      }
      await expect(putPartToS3("https://s3.example/part-1", fakeFile("p", 1))).resolves.toBeNull()
    })

    it("still rejects a non-2xx part so it's retried", async () => {
      vi.stubGlobal("XMLHttpRequest", FakeXhr)
      FakeXhr.script = (xhr) => {
        xhr.status = 503
        xhr.onload?.()
      }
      await expect(putPartToS3("https://s3.example/part-1", fakeFile("p", 1))).rejects.toThrow(/Upload to storage failed \(503\)/)
    })
  })
})

describe("supported file types (#990)", () => {
  it.each(["phone-photo.heic", "IMG_0001.HEIC", "screenshot.webp", "voice-memo.m4a", "recording.wav"])("accepts %s", (name) => {
    expect(isAllowedFileType(new File([], name))).toBe(true)
  })

  it("still refuses executables and says which formats are supported", () => {
    expect(isAllowedFileType(new File([], "setup.exe"))).toBe(false)
    expect(UNSUPPORTED_FILE_TYPE_MESSAGE).toMatch(/^Unsupported file type. Supported formats: .*WEBP, HEIC.*M4A.*WAV.*WEBM.*\.$/)
  })

  it("names every accepted type in the message, so the list can't drift from the check", () => {
    expect(ALLOWED_FILE_TYPES_LABEL.split(", ").sort()).toEqual(ALLOWED_EXTENSIONS.map((e) => e.toUpperCase()).sort())
  })

  it("gives a file the browser left untyped a real content type", () => {
    expect(resolveContentType(new File([], "voice-memo.m4a"))).toBe("audio/mp4")
    expect(resolveContentType(new File([], "recording.wav"))).toBe("audio/wav")
    expect(resolveContentType(new File([], "phone-photo.heic"))).toBe("image/heic")
    expect(resolveContentType(new File([], "screenshot.webp"))).toBe("image/webp")
    expect(resolveContentType(new File([], "screen-recording.webm"))).toBe("video/webm")
  })
})
