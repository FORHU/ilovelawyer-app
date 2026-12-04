"use client"

import { useState } from "react"
import { useTranslation } from "react-i18next"
import { ChevronLeft, ChevronRight, Folder, Loader2 } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog"
import { useFolderPathQuery, useFoldersQuery } from "@/lib/folders/queries"

/** Drive's "Move to": browse the case's folders and pick where the items go — the top level or
 * any folder. Folders being moved are hidden from the list, so nothing can be moved into itself
 * (the API refuses moving into a subfolder too). Starts in `startFolderId`. */
export function MoveToFolderDialog({
  caseId,
  open,
  title,
  startFolderId,
  hiddenFolderIds,
  isMoving,
  onClose,
  onMove,
}: {
  caseId: string
  open: boolean
  /** "Move 3 items" / "Move invoice.pdf". */
  title: string
  startFolderId: string | null
  hiddenFolderIds?: ReadonlySet<string>
  isMoving: boolean
  onClose: () => void
  onMove: (folderId: string | null) => void
}) {
  const { t } = useTranslation("case-portfolio")
  const [folderId, setFolderId] = useState<string | null>(startFolderId)
  const { data: folders, isLoading } = useFoldersQuery({ caseId }, folderId, open)
  const { data: path } = useFolderPathQuery(folderId)
  const current = path?.[path.length - 1]
  const visible = (folders ?? []).filter((f) => !hiddenFolderIds?.has(f.id))
  const here = folderId === startFolderId

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{t("detail.moveHint", { defaultValue: "Pick a folder, then Move here." })}</DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-1 text-sm">
          {folderId ? (
            <button
              type="button"
              onClick={() => setFolderId(current?.parentId ?? null)}
              className="flex min-w-0 items-center gap-1 rounded-md py-0.5 font-semibold text-foreground hover:text-brand-gold"
            >
              <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{current?.name ?? "…"}</span>
            </button>
          ) : (
            <span className="font-semibold text-foreground">{t("detail.documents")}</span>
          )}
        </div>
        <ul className="max-h-72 min-h-24 overflow-y-auto rounded-lg border border-border">
          {isLoading && !folders ? (
            <li className="p-3 text-sm text-muted-foreground">{t("detail.loading")}</li>
          ) : visible.length === 0 ? (
            <li className="p-3 text-sm text-muted-foreground">{t("detail.noSubfolders", { defaultValue: "No folders here." })}</li>
          ) : (
            visible.map((folder) => (
              <li key={folder.id}>
                <button
                  type="button"
                  onClick={() => setFolderId(folder.id)}
                  className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-muted dark:hover:bg-overlay-hover"
                >
                  <Folder className="h-4 w-4 shrink-0 text-brand-gold" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{folder.name}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </button>
              </li>
            ))
          )}
        </ul>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-full px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground">
            {t("editModal.cancel")}
          </button>
          <button
            type="button"
            disabled={isMoving || here}
            onClick={() => onMove(folderId)}
            className="inline-flex items-center gap-1.5 rounded-full bg-brand-gold px-4 py-1.5 text-sm font-semibold text-brand-gold-foreground hover:bg-brand-gold/85 disabled:opacity-50"
          >
            {isMoving && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            {t("detail.moveHere", { defaultValue: "Move here" })}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/** Rename a folder: one field, Enter saves. */
export function RenameFolderDialog({
  open,
  initialName,
  isSaving,
  onClose,
  onSave,
}: {
  open: boolean
  initialName: string
  isSaving: boolean
  onClose: () => void
  onSave: (name: string) => void
}) {
  const { t } = useTranslation("case-portfolio")
  const [name, setName] = useState(initialName)
  const trimmed = name.trim()
  const valid = trimmed.length > 0 && trimmed.length <= 255 && !/[/\\]/.test(trimmed) && trimmed !== "." && trimmed !== ".."

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{t("detail.renameFolder", { defaultValue: "Rename folder" })}</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (valid && trimmed !== initialName) onSave(trimmed)
          }}
          className="flex flex-col gap-3"
        >
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label={t("detail.folderNamePrompt")}
            className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
          />
          {!valid && trimmed.length > 0 && (
            <p className="text-xs text-destructive">{t("detail.folderNameInvalid", { defaultValue: "A folder name can't contain / or \\." })}</p>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="rounded-full px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground">
              {t("editModal.cancel")}
            </button>
            <button
              type="submit"
              disabled={!valid || isSaving || trimmed === initialName}
              className="inline-flex items-center gap-1.5 rounded-full bg-brand-gold px-4 py-1.5 text-sm font-semibold text-brand-gold-foreground hover:bg-brand-gold/85 disabled:opacity-50"
            >
              {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              {t("detail.rename", { defaultValue: "Rename" })}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Confirms archiving or deleting a folder, saying how much it reaches: the folder, its subfolders
 * and every file in them. Delete can't be undone. */
export function ConfirmFolderActionDialog({
  kind,
  folderName,
  documentCount,
  isPending,
  onClose,
  onConfirm,
}: {
  kind: "archive" | "delete"
  folderName: string
  documentCount: number
  isPending: boolean
  onClose: () => void
  onConfirm: () => void
}) {
  const { t } = useTranslation("case-portfolio")
  const isDelete = kind === "delete"
  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>
            {isDelete
              ? t("detail.deleteFolderTitle", { defaultValue: "Delete \"{{name}}\"?", name: folderName })
              : t("detail.archiveFolderTitle", { defaultValue: "Archive \"{{name}}\"?", name: folderName })}
          </DialogTitle>
          <DialogDescription>
            {isDelete
              ? t("detail.deleteFolderBody", {
                  defaultValue: "This deletes the folder, its subfolders and {{count}} file(s) in them for good. It can't be undone.",
                  count: documentCount,
                })
              : t("detail.archiveFolderBody", {
                  defaultValue: "The folder, its subfolders and {{count}} file(s) in them move to Archived. You can restore them later.",
                  count: documentCount,
                })}
          </DialogDescription>
        </DialogHeader>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-full px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground">
            {t("editModal.cancel")}
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={onConfirm}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold disabled:opacity-50 ${
              isDelete ? "bg-red-600 text-white hover:bg-red-700" : "bg-amber-500 text-white hover:bg-amber-600"
            }`}
          >
            {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            {isDelete ? t("detail.deleteFolder", { defaultValue: "Delete folder" }) : t("detail.archiveFolder", { defaultValue: "Archive folder" })}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
