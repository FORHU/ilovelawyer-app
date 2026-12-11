import { beforeEach, describe, expect, it } from "vitest"
import { batchTotals, useUploadsStore } from "@/lib/store/uploads.store"

// The upload panel's store: a file's bytes sent never go backwards (a retried part restarts its
// request at 0), while done, failed and cancelled files end as they always have.

function sizedFile(name: string, size: number): File {
  const file = new File(["x"], name)
  Object.defineProperty(file, "size", { value: size })
  return file
}
const store = () => useUploadsStore.getState()
const batch = (batchId: string) => store().batches.find((b) => b.id === batchId)!
const row = (batchId: string, file: File) => batch(batchId).rows.get(file)!

beforeEach(() => useUploadsStore.setState({ batches: [] }))

describe("uploads store progress", () => {
  it("never lowers a file's loaded bytes", () => {
    const file = sizedFile("hearing.mp4", 1000)
    store().start({ id: "b1", label: "hearing.mp4", isFolder: false, files: [file], cancel: () => {} })
    store().progress("b1", file, 0.5)
    store().progress("b1", file, 0.3)
    expect(row("b1", file).loaded).toBe(500)
    expect(batchTotals(batch("b1")).loaded).toBe(500)
    store().progress("b1", file, 0.8)
    expect(row("b1", file).loaded).toBe(800)
  })

  it("ends a done file at its full size, and keeps a failed or cancelled file's bytes", () => {
    const done = sizedFile("a.pdf", 1000)
    const failed = sizedFile("b.pdf", 1000)
    const cancelled = sizedFile("c.pdf", 1000)
    store().start({ id: "b1", label: "3 files", isFolder: false, files: [done, failed, cancelled], cancel: () => {} })
    for (const f of [done, failed, cancelled]) store().progress("b1", f, 0.4)
    store().settle("b1", done, "done")
    store().settle("b1", failed, "failed", "Network error")
    store().finish("b1")
    expect(row("b1", done)).toMatchObject({ status: "done", loaded: 1000 })
    expect(row("b1", failed)).toMatchObject({ status: "failed", loaded: 400 })
    expect(row("b1", cancelled)).toMatchObject({ status: "cancelled", loaded: 400 })
  })

  it("a new batch for the same File starts at 0", () => {
    const file = sizedFile("hearing.mp4", 1000)
    store().start({ id: "b1", label: "hearing.mp4", isFolder: false, files: [file], cancel: () => {} })
    store().progress("b1", file, 0.6)
    store().start({ id: "b2", label: "hearing.mp4", isFolder: false, files: [file], cancel: () => {} })
    expect(row("b2", file).loaded).toBe(0)
    store().progress("b2", file, 0.1)
    expect(row("b2", file).loaded).toBe(100)
  })
})
