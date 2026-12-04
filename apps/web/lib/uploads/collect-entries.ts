/** A picked or dropped file and the folder it came from, relative to what was picked or dropped:
 * "Evidence/2024" for Evidence/2024/invoice.pdf, "" for a loose file. */
export interface CollectedFile {
  file: File
  dir: string
}

export interface CollectedUpload {
  files: CollectedFile[]
  /** Every folder found, parents before children, empty ones included where the browser shows
   * them (a drop does; the folder picker can't see empty folders). */
  directories: string[]
}

/** OS clutter that never belongs in a case: dropped silently, not reported as unsupported. */
export function isJunkFile(name: string): boolean {
  return name.startsWith(".") || /^(thumbs\.db|desktop\.ini)$/i.test(name)
}

function parentDirs(dir: string): string[] {
  if (!dir) return []
  const parts = dir.split("/")
  return parts.map((_, i) => parts.slice(0, i + 1).join("/"))
}

function finish(files: CollectedFile[], extraDirs: string[] = []): CollectedUpload {
  const dirs = new Set<string>()
  for (const d of [...extraDirs, ...files.map((f) => f.dir)]) for (const p of parentDirs(d)) dirs.add(p)
  // Parents first: shorter paths (fewer segments) sort ahead.
  const directories = [...dirs].sort((a, b) => a.split("/").length - b.split("/").length || a.localeCompare(b))
  return { files, directories }
}

/** From `<input type="file" webkitdirectory>`: each File carries its path in webkitRelativePath
 * ("Evidence/2024/invoice.pdf"). A plain multi-file pick has none, so every file is loose. */
export function collectFromFileList(list: readonly File[]): CollectedUpload {
  const files: CollectedFile[] = []
  for (const file of list) {
    if (isJunkFile(file.name)) continue
    const path = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name
    const segments = path.split("/").filter(Boolean)
    // Hidden folders (".git", "__MACOSX"-style dot folders) are skipped with everything in them.
    if (segments.slice(0, -1).some((s) => s.startsWith("."))) continue
    files.push({ file, dir: segments.slice(0, -1).join("/") })
  }
  return finish(files)
}

/** Whether a drop holds at least one folder. Synchronous: call it inside the drop handler. */
export function dropHasDirectory(dataTransfer: DataTransfer): boolean {
  return Array.from(dataTransfer.items ?? []).some((item) => item.kind === "file" && item.webkitGetAsEntry?.()?.isDirectory)
}

function readAll(reader: FileSystemDirectoryReader): Promise<FileSystemEntry[]> {
  // readEntries returns at most ~100 entries per call; keep calling until it returns none.
  return new Promise((resolve, reject) => {
    const all: FileSystemEntry[] = []
    const next = () =>
      reader.readEntries((batch) => {
        if (!batch.length) return resolve(all)
        all.push(...batch)
        next()
      }, reject)
    next()
  })
}

function fileOf(entry: FileSystemFileEntry): Promise<File> {
  return new Promise((resolve, reject) => entry.file(resolve, reject))
}

/** Takes the drop's entries. Must be called synchronously inside the drop handler: the browser
 * empties `dataTransfer` once the handler returns. The walk itself is async (collectFromEntries). */
export function takeDropEntries(dataTransfer: DataTransfer): FileSystemEntry[] {
  return Array.from(dataTransfer.items ?? [])
    .filter((item) => item.kind === "file")
    .map((item) => item.webkitGetAsEntry?.())
    .filter((entry): entry is FileSystemEntry => !!entry)
}

/** Walks dropped files and folders, recreating the tree (empty folders included). */
export async function collectFromEntries(entries: FileSystemEntry[]): Promise<CollectedUpload> {
  const files: CollectedFile[] = []
  const dirs: string[] = []
  const walk = async (entry: FileSystemEntry, dir: string): Promise<void> => {
    if (entry.name.startsWith(".")) return
    if (entry.isFile) {
      if (isJunkFile(entry.name)) return
      files.push({ file: await fileOf(entry as FileSystemFileEntry), dir })
      return
    }
    if (entry.isDirectory) {
      const path = dir ? `${dir}/${entry.name}` : entry.name
      dirs.push(path)
      const children = await readAll((entry as FileSystemDirectoryEntry).createReader())
      for (const child of children) await walk(child, path)
    }
  }
  for (const entry of entries) await walk(entry, "")
  return finish(files, dirs)
}

/** The top-level folder a file came from ("Evidence" for Evidence/2024): stored as its category,
 * which stops AI categorization (folder upload keeps the uploaded name, decided 2026-12-04). */
export function topLevelFolder(dir: string): string | undefined {
  return dir ? dir.split("/")[0] : undefined
}
