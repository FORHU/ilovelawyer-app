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
