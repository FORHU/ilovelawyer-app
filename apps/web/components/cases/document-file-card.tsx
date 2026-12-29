"use client"

import { Archive, ArchiveRestore, FileText, FolderInput, Loader2, Trash2 } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip"
import { RagStatusBadge } from "@/components/cases/rag-status-badge"
import { VideoAnalysisBadge } from "@/components/cases/video-analysis-badge"
import type { UserDocument } from "@/lib/cases/mutations"
import { formatBytes } from "@/lib/cases/upload-batch"

/** One file, as a grid card (folder-grid sibling of a `DocumentFolderCard`) — same content and
 * actions as the old flat-list row, laid out for a grid instead of a `<li>`. */
export function DocumentFileCard({
  doc,
  onPreview,
  onDelete,
  isDeleting,
  onToggleExhibit,
  isTogglingExhibit,
  onToggleArchive,
  isTogglingArchive,
  selectable = false,
  selected = false,
  onToggleSelect,
  readOnly = false,
  onMove,
}: {
  doc: UserDocument
  onPreview: () => void
  onDelete: () => void
  isDeleting: boolean
  onToggleExhibit: (isExhibit: boolean) => void
  isTogglingExhibit: boolean
  /** Archives an ACTIVE document, or restores an ARCHIVED one — which action fires is derived
   * from `doc.status`. */
  onToggleArchive: () => void
  isTogglingArchive: boolean
  /** Selection mode: the delete/archive buttons and exhibit toggle are hidden (bulk delete
   * replaces the former; the latter would otherwise sit under a card that no longer has a plain
   * click target) and the whole card becomes a checkbox-driven toggle instead of a preview
   * trigger. */
  selectable?: boolean
  selected?: boolean
  onToggleSelect?: () => void
  /** For a user who can't edit the case (see useCanEditCase): no archive/delete buttons, and the
   * exhibit flag shows but can't be changed. */
  readOnly?: boolean
  /** "Move to" another folder; omitted where moving isn't offered (the archived list). */
  onMove?: () => void
}) {
  const { t } = useTranslation("case-portfolio")
  const isArchived = doc.status === "ARCHIVED"

  return (
    <div
      role={selectable ? "checkbox" : undefined}
      aria-checked={selectable ? selected : undefined}
      tabIndex={selectable ? 0 : undefined}
      onClick={selectable ? onToggleSelect : undefined}
      onKeyDown={
        selectable
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault()
                onToggleSelect?.()
              }
            }
          : undefined
      }
      className={`group flex flex-col gap-2 rounded-xl border p-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${
        selectable
          ? `cursor-pointer ${selected ? "border-primary bg-primary/5" : "border-border/60 bg-muted/20 hover:border-border hover:bg-muted/50 dark:hover:bg-overlay-hover"}`
          : "border-border/60 bg-muted/20 hover:border-border hover:bg-muted/50 dark:hover:bg-overlay-hover"
      }`}
    >
      <div className="flex items-start justify-between gap-1">
        {selectable ? (
          <input
            type="checkbox"
            checked={selected}
            readOnly
            tabIndex={-1}
            aria-hidden="true"
            className="h-4 w-4 shrink-0 rounded border-border accent-brand-gold"
          />
        ) : (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
            <FileText className="h-4 w-4" aria-hidden="true" />
          </span>
        )}
        {!selectable && !readOnly && (
          <div className="flex shrink-0 items-center gap-0.5">
            {onMove && !isArchived && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={onMove}
                    aria-label={t("detail.moveDocument", { defaultValue: "Move {{documentName}}", documentName: doc.name })}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                  >
                    <FolderInput className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>{t("detail.moveDocument", { defaultValue: "Move {{documentName}}", documentName: doc.name })}</TooltipContent>
              </Tooltip>
            )}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  disabled={isTogglingArchive}
                  onClick={onToggleArchive}
                  aria-label={
                    isArchived
                      ? t("detail.unarchiveDocument", { documentName: doc.name })
                      : t("detail.archiveDocument", { documentName: doc.name })
                  }
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground opacity-100 transition-colors hover:bg-amber-500/10 hover:text-amber-600 disabled:opacity-50 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 dark:hover:text-amber-400"
                >
                  {isTogglingArchive ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : isArchived ? (
                    <ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              </TooltipTrigger>
              <TooltipContent>
                {isArchived
                  ? t("detail.unarchiveDocument", { documentName: doc.name })
                  : t("detail.archiveDocument", { documentName: doc.name })}
              </TooltipContent>
            </Tooltip>
            {/* Delete only once archived — an active document has to be archived first. */}
            {isArchived && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={onDelete}
                    aria-label={t("detail.removeDocument", { documentName: doc.name })}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground opacity-100 transition-colors hover:bg-red-500/10 hover:text-red-600 disabled:opacity-50 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 dark:hover:text-red-400"
                  >
                    {isDeleting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </TooltipTrigger>
                <TooltipContent>{t("detail.removeDocument", { documentName: doc.name })}</TooltipContent>
              </Tooltip>
            )}
          </div>
        )}
      </div>
      {doc.fileUrl && !selectable ? (
        <button
          type="button"
          onClick={onPreview}
          className="truncate text-left text-sm text-foreground hover:text-brand-gold hover:underline"
        >
          {doc.name}
        </button>
      ) : (
        <span className="truncate text-sm text-foreground">{doc.name}</span>
      )}
      {doc.fileSize != null && <span className="-mt-1.5 text-[11px] tabular-nums text-muted-foreground">{formatBytes(doc.fileSize)}</span>}
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <div className="flex flex-wrap items-center gap-1">
          <RagStatusBadge status={doc.ragStatus} documentId={doc.id} />
          <VideoAnalysisBadge doc={doc} />
        </div>
        {!selectable && (
          <Tooltip>
            <TooltipTrigger asChild>
              <label className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
                {isTogglingExhibit ? (
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                ) : (
                  <input
                    type="checkbox"
                    checked={doc.isExhibit}
                    disabled={isTogglingExhibit || readOnly}
                    onChange={(e) => onToggleExhibit(e.target.checked)}
                    aria-label={t("detail.markAsExhibit", { documentName: doc.name })}
                    className="h-3.5 w-3.5 rounded border-border accent-brand-gold"
                  />
                )}
                {t("detail.exhibit")}
              </label>
            </TooltipTrigger>
            <TooltipContent>{t("detail.markAsExhibit", { documentName: doc.name })}</TooltipContent>
          </Tooltip>
        )}
      </div>
    </div>
  )
}
