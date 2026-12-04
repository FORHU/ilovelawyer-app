import { describe, expect, it } from "vitest"
import { collectFromEntries, collectFromFileList, isJunkFile, topLevelFolder } from "@/lib/uploads/collect-entries"

function pickedFile(path: string): File {
  const file = new File(["x"], path.split("/").pop()!)
  Object.defineProperty(file, "webkitRelativePath", { value: path })
  return file
}

/** A FileSystemEntry tree, like webkitGetAsEntry() hands a drop. `pageSize` mimics Chrome's
 * readEntries returning at most ~100 entries per call. */
function fileEntry(name: string): FileSystemEntry {
  return { name, isFile: true, isDirectory: false, file: (ok: (f: File) => void) => ok(new File(["x"], name)) } as unknown as FileSystemEntry
}
function dirEntry(name: string, children: FileSystemEntry[], pageSize = 2): FileSystemEntry {
  return {
    name,
    isFile: false,
    isDirectory: true,
    createReader: () => {
      let offset = 0
      return {
        readEntries: (ok: (batch: FileSystemEntry[]) => void) => {
          const batch = children.slice(offset, offset + pageSize)
          offset += batch.length
          ok(batch)
        },
      }
    },
  } as unknown as FileSystemEntry
}

describe("collectFromFileList (folder picker)", () => {
  it("keeps each file's folder and lists every folder, parents first", () => {
    const result = collectFromFileList([
      pickedFile("Evidence/2024/Invoices/a.pdf"),
      pickedFile("Evidence/b.pdf"),
      pickedFile("Evidence/2023/c.pdf"),
    ])
    expect(result.files.map((f) => f.dir)).toEqual(["Evidence/2024/Invoices", "Evidence", "Evidence/2023"])
    expect(result.directories).toEqual(["Evidence", "Evidence/2023", "Evidence/2024", "Evidence/2024/Invoices"])
  })

  it("skips OS clutter and hidden folders", () => {
    const result = collectFromFileList([
      pickedFile("Evidence/.DS_Store"),
      pickedFile("Evidence/Thumbs.db"),
      pickedFile("Evidence/.git/config.txt"),
      pickedFile("Evidence/a.pdf"),
    ])
    expect(result.files.map((f) => f.file.name)).toEqual(["a.pdf"])
  })

  it("treats a plain multi-file pick as loose files", () => {
    const result = collectFromFileList([new File(["x"], "a.pdf")])
    expect(result.files[0]!.dir).toBe("")
    expect(result.directories).toEqual([])
  })
})

describe("collectFromEntries (dropped folder)", () => {
  it("walks the whole tree across readEntries pages, keeping empty folders", async () => {
    const tree = dirEntry("Evidence", [
      fileEntry("a.pdf"),
      fileEntry("b.pdf"),
      fileEntry(".DS_Store"),
      dirEntry("2024", [fileEntry("c.pdf")]),
      dirEntry("Empty", []),
    ])
    const result = await collectFromEntries([tree, fileEntry("loose.pdf")])
    expect(result.files.map((f) => `${f.dir}|${f.file.name}`).sort()).toEqual(["Evidence/2024|c.pdf", "Evidence|a.pdf", "Evidence|b.pdf", "|loose.pdf"])
    expect(result.directories).toEqual(["Evidence", "Evidence/2024", "Evidence/Empty"])
  })
})

describe("helpers", () => {
  it("knows clutter and top-level folders", () => {
    expect(isJunkFile("desktop.ini")).toBe(true)
    expect(isJunkFile("brief.pdf")).toBe(false)
    expect(topLevelFolder("Evidence/2024")).toBe("Evidence")
    expect(topLevelFolder("")).toBe(undefined)
  })
})
