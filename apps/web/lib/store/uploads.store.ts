import { create } from "zustand"

export type UploadFileStatus = "uploading" | "done" | "failed" | "cancelled"

export interface UploadFileRow {
  name: string
  size: number
  /** Bytes sent to S3 so far. */
  loaded: number
  status: UploadFileStatus
  error?: string
}

/** One upload the person started: a folder, or a set of files. Rows are keyed by the File
 * object, so progress callbacks (which hand back the File) find their row. */
export interface UploadBatch {
  id: string
  /** "Evidence" for a folder, "3 files", or a single file's name. */
  label: string
  isFolder: boolean
  rows: Map<File, UploadFileRow>
  startedAt: number
  /** Set while it runs; aborts the S3 uploads still in flight and releases their space. */
  cancel?: () => void
  /** Set once it ends with failures: uploads only the failed files again, as a new batch. */
  retry?: () => void
}

interface UploadsState {
  batches: UploadBatch[]
  start: (batch: { id: string; label: string; isFolder: boolean; files: File[]; cancel: () => void }) => void
  progress: (batchId: string, file: File, fraction: number) => void
  settle: (batchId: string, file: File, status: Exclude<UploadFileStatus, "uploading">, error?: string) => void
  finish: (batchId: string, retry?: () => void) => void
  dismiss: (batchId: string) => void
  clearFinished: () => void
}

function updateBatch(batches: UploadBatch[], id: string, fn: (b: UploadBatch) => UploadBatch): UploadBatch[] {
  return batches.map((b) => (b.id === id ? fn(b) : b))
}

/** Uploads in progress across the whole app, for the Drive-style panel (UploadProgressPanel).
 * Lives outside React Query because it isn't server data, and outside any one page so an upload
 * keeps showing while the person moves between cases. */
export const useUploadsStore = create<UploadsState>((set) => ({
  batches: [],
  start: ({ id, label, isFolder, files, cancel }) =>
    set((state) => ({
      batches: [
        ...state.batches,
        {
          id,
          label,
          isFolder,
          startedAt: Date.now(),
          cancel,
          rows: new Map(files.map((file) => [file, { name: file.name, size: file.size, loaded: 0, status: "uploading" as const }])),
        },
      ],
    })),
  progress: (batchId, file, fraction) =>
    set((state) => ({
      batches: updateBatch(state.batches, batchId, (b) => {
        const row = b.rows.get(file)
        if (!row || row.status !== "uploading") return b
        const rows = new Map(b.rows)
        // Never go backwards: a retried part restarts its request at 0, and the panel holds still
        // until the retry catches up.
        rows.set(file, { ...row, loaded: Math.max(row.loaded, Math.round(row.size * fraction)) })
        return { ...b, rows }
      }),
    })),
  settle: (batchId, file, status, error) =>
    set((state) => ({
      batches: updateBatch(state.batches, batchId, (b) => {
        const row = b.rows.get(file)
        if (!row) return b
        const rows = new Map(b.rows)
        rows.set(file, { ...row, status, error, loaded: status === "done" ? row.size : row.loaded })
        return { ...b, rows }
      }),
    })),
  finish: (batchId, retry) =>
    set((state) => ({
      batches: updateBatch(state.batches, batchId, (b) => {
        // Anything still "uploading" when the batch ends never reached confirm.
        const rows = new Map(b.rows)
        for (const [file, row] of rows) if (row.status === "uploading") rows.set(file, { ...row, status: "cancelled" })
        return { ...b, rows, cancel: undefined, retry }
      }),
    })),
  dismiss: (batchId) => set((state) => ({ batches: state.batches.filter((b) => b.id !== batchId) })),
  clearFinished: () => set((state) => ({ batches: state.batches.filter((b) => b.cancel) })),
}))

/** Totals for a batch, for its row and the panel header. */
export function batchTotals(batch: UploadBatch) {
  let size = 0
  let loaded = 0
  let done = 0
  let failed = 0
  let cancelled = 0
  for (const row of batch.rows.values()) {
    size += row.size
    loaded += row.status === "done" ? row.size : row.loaded
    if (row.status === "done") done += 1
    if (row.status === "failed") failed += 1
    if (row.status === "cancelled") cancelled += 1
  }
  return { size, loaded, done, failed, cancelled, count: batch.rows.size, active: !!batch.cancel }
}
