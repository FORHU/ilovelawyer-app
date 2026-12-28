import { describe, expect, it } from "vitest"
import { createRecentFiles, withoutQueued } from "../queued-files"

const file = (name: string, size = 10, lastModified = 1) => new File(["x".repeat(size)], name, { lastModified })

describe("withoutQueued (#1212)", () => {
  it("skips the picker's copy of files a drop already queued", () => {
    const queued = [{ file: file("a.pdf") }, { file: file("b.pdf") }]
    const incoming = [{ file: file("a.pdf") }, { file: file("b.pdf") }, { file: file("c.pdf") }]
    expect(withoutQueued(queued, incoming).map((e) => e.file.name)).toEqual(["c.pdf"])
  })

  it("keeps a file with the same name but a different size or last change", () => {
    const queued = [{ file: file("a.pdf", 10, 1) }]
    expect(withoutQueued(queued, [{ file: file("a.pdf", 11, 1) }, { file: file("a.pdf", 10, 2) }])).toHaveLength(2)
  })

  it("treats the same file in another folder as a different file", () => {
    const queued = [{ file: file("a.pdf"), dir: "Evidence" }]
    expect(withoutQueued(queued, [{ file: file("a.pdf"), dir: "Evidence" }, { file: file("a.pdf"), dir: "Other" }, { file: file("a.pdf") }]))
      .toHaveLength(2)
  })

  it("matches one to one, so only as many copies as were queued are skipped", () => {
    const queued = [{ file: file("a.pdf") }]
    expect(withoutQueued(queued, [{ file: file("a.pdf") }, { file: file("a.pdf") }])).toHaveLength(1)
  })

  it("keeps everything when nothing is queued", () => {
    expect(withoutQueued([], [{ file: file("a.pdf") }, { file: file("b.pdf") }])).toHaveLength(2)
  })
})

describe("createRecentFiles (#1212, the Documents page)", () => {
  it("drops the second copy of a file handed over again within the window, for the same folder only", () => {
    let now = 0
    const fresh = createRecentFiles(10_000, () => now)
    expect(fresh([{ file: file("a.pdf") }, { file: file("b.pdf") }], "f1")).toHaveLength(2)
    now = 2_000
    expect(fresh([{ file: file("a.pdf") }, { file: file("b.pdf") }], "f1")).toHaveLength(0)
    expect(fresh([{ file: file("a.pdf") }], "f2")).toHaveLength(1)
  })

  it("takes the same file again once the window has passed", () => {
    let now = 0
    const fresh = createRecentFiles(10_000, () => now)
    fresh([{ file: file("a.pdf") }])
    now = 10_001
    expect(fresh([{ file: file("a.pdf") }])).toHaveLength(1)
  })

  it("keeps both when one selection really holds the same file twice", () => {
    const fresh = createRecentFiles()
    expect(fresh([{ file: file("a.pdf") }, { file: file("a.pdf") }])).toHaveLength(2)
  })
})
