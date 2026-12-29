/** A file queued for upload, as far as telling two of them apart goes. */
export interface QueuedFile {
  file: File
  /** The folder it came from when a whole folder was added ("Evidence/2024"). */
  dir?: string
}

/** The same file on disk, whether it came from a drop, the file picker or the folder picker: a
 * drop while the picker is open, then Open, hands over the same files as separate File objects. */
export function queuedKey(entry: QueuedFile): string {
  return [entry.dir ?? "", entry.file.name, entry.file.size, entry.file.lastModified].join("\u0000")
}

/** `incoming` minus the files already in `queued`, matched one to one, so a selection that really
 * holds the same file twice keeps both. */
export function withoutQueued<T extends QueuedFile>(queued: QueuedFile[], incoming: T[]): T[] {
  const taken = new Map<string, number>()
  for (const entry of queued) taken.set(queuedKey(entry), (taken.get(queuedKey(entry)) ?? 0) + 1)
  return incoming.filter((entry) => {
    const key = queuedKey(entry)
    const left = taken.get(key) ?? 0
    if (left === 0) return true
    taken.set(key, left - 1)
    return false
  })
}

/** For a page that uploads files the moment they arrive, with no queue to compare against (the
 * case Documents page): remembers what it was handed for `windowMs`, and drops the second copy
 * of a file it was just handed, as a drop while the picker is open, then Open, does. Matched one
 * to one like withoutQueued. `scope` (the target folder) keeps the same file sent to two
 * different folders apart. */
export function createRecentFiles(windowMs = 10_000, now: () => number = () => Date.now()) {
  let recent: { key: string; at: number }[] = []
  return function fresh<T extends QueuedFile>(incoming: T[], scope = ""): T[] {
    const at = now()
    recent = recent.filter((r) => at - r.at < windowMs)
    const taken = new Map<string, number>()
    for (const r of recent) taken.set(r.key, (taken.get(r.key) ?? 0) + 1)
    const result = incoming.filter((entry) => {
      const key = `${scope}\u0001${queuedKey(entry)}`
      const left = taken.get(key) ?? 0
      if (left === 0) return true
      taken.set(key, left - 1)
      return false
    })
    for (const entry of result) recent.push({ key: `${scope}\u0001${queuedKey(entry)}`, at })
    return result
  }
}
