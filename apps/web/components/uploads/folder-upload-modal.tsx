"use client"

import { useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { Folder, FolderUp, Loader2, X } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog"
import { formatBytes, isAllowedFileType } from "@/lib/cases/upload-batch"
import { collectFromEntries, collectFromFileList, dropHasDirectory, takeDropEntries, type CollectedUpload } from "@/lib/uploads/collect-entries"

/**
 * The app's own "Upload folder" step, used everywhere a folder can be uploaded (Documents, chat,
 * Create Case, Terminal panes). Dragging a folder in needs no browser prompt at all. "Browse"
 * opens the browser's folder picker, and Chrome then always asks its own "Upload N files to this
 * site?" — a site can't replace or skip that question. Either way, nothing uploads until the
 * person checks the summary here and presses Upload.
 */
export function FolderUploadModal({
  open,
  onClose,
  destination,
  onUpload,
}: {
  open: boolean
  onClose: () => void
  /** Where the folder will go, e.g. "Documents › Evidence" or "this message". */
  destination?: string
  onUpload: (collected: CollectedUpload) => void
}) {
  const { t } = useTranslation("common")
  const inputRef = useRef<HTMLInputElement>(null)
  const [collected, setCollected] = useState<CollectedUpload | null>(null)
  const [reading, setReading] = useState(false)
  const [dragOver, setDragOver] = useState(false)

  const close = () => {
    setCollected(null)
    setDragOver(false)
    onClose()
  }

  const tops = collected ? [...new Set(collected.files.map((f) => f.dir.split("/")[0]).filter(Boolean))] : []
  const supported = collected ? collected.files.filter((f) => isAllowedFileType(f.file)) : []
  const skipped = collected ? collected.files.length - supported.length : 0
  const bytes = supported.reduce((n, f) => n + f.file.size, 0)
  const name = tops.length === 1 ? tops[0]! : t("folderUpload.severalFolders", { defaultValue: "{{count}} folders", count: tops.length })

  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("folderUpload.title", { defaultValue: "Upload folder" })}</DialogTitle>
          <DialogDescription>
            {destination
              ? t("folderUpload.into", { defaultValue: "Its folders and files go into {{destination}}, with their names kept.", destination })
              : t("folderUpload.hint", { defaultValue: "Its folders and files are kept as they are." })}
          </DialogDescription>
        </DialogHeader>

        {!collected ? (
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setDragOver(true)
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragOver(false)
              // Entries must be taken now: the browser empties dataTransfer once this returns.
              const entries = dropHasDirectory(e.dataTransfer) ? takeDropEntries(e.dataTransfer) : null
              if (!entries) return
              setReading(true)
              collectFromEntries(entries)
                .then(setCollected)
                .finally(() => setReading(false))
            }}
            className={`flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
              dragOver ? "border-brand-gold bg-brand-gold/5" : "border-border"
            }`}
          >
            {reading ? (
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-hidden="true" />
            ) : (
              <FolderUp className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
            )}
            <p className="text-sm text-foreground">{t("folderUpload.drop", { defaultValue: "Drag a folder here" })}</p>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="rounded-full border border-border px-3.5 py-1.5 text-[12px] text-muted-foreground hover:border-foreground/30 hover:text-foreground"
            >
              {t("folderUpload.browse", { defaultValue: "Or browse for a folder" })}
            </button>
            <p className="text-[11px] text-muted-foreground">
              {t("folderUpload.browserAsks", { defaultValue: "When you browse, your browser asks once to confirm. Dragging skips that." })}
            </p>
            <input
              ref={inputRef}
              type="file"
              multiple
              className="hidden"
              {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
              onChange={(e) => {
                const files = Array.from(e.target.files ?? [])
                e.target.value = ""
                if (files.length) setCollected(collectFromFileList(files))
              }}
            />
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3 rounded-xl border border-border p-3">
              <Folder className="h-5 w-5 shrink-0 text-brand-gold" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-foreground">{name}</p>
                <p className="text-[12px] tabular-nums text-muted-foreground">
                  {t("folderUpload.summary", {
                    defaultValue: "{{files}} files · {{folders}} folders · {{size}}",
                    files: supported.length,
                    folders: collected.directories.length,
                    size: formatBytes(bytes),
                  })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCollected(null)}
                className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label={t("folderUpload.pickAnother", { defaultValue: "Choose another folder" })}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            {skipped > 0 && (
              <p className="text-[12px] text-amber-700 dark:text-amber-300">
                {t("folderUpload.skipped", { defaultValue: "{{count}} file(s) of an unsupported type will be skipped.", count: skipped })}
              </p>
            )}
            {supported.length === 0 && collected.directories.length === 0 && (
              <p className="text-[12px] text-destructive">{t("folderUpload.nothing", { defaultValue: "This folder has nothing to upload." })}</p>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={close} className="rounded-full px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground">
            {t("folderUpload.cancel", { defaultValue: "Cancel" })}
          </button>
          <button
            type="button"
            disabled={!collected || (supported.length === 0 && collected.directories.length === 0)}
            onClick={() => {
              if (!collected) return
              onUpload(collected)
              close()
            }}
            className="rounded-full bg-brand-gold px-4 py-1.5 text-sm font-semibold text-brand-gold-foreground hover:bg-brand-gold/85 disabled:opacity-50"
          >
            {t("folderUpload.upload", { defaultValue: "Upload" })}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
