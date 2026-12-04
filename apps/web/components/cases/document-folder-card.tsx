"use client"

import { Folder, Sparkles } from "lucide-react"
import { useTranslation } from "react-i18next"
import { formatBytes } from "@/lib/cases/upload-batch"

/** A category folder in the document grid. Its own drag-and-drop is not handled here — the
 * enclosing `DocumentFolderBrowser` container owns a single set of drag listeners for the whole
 * grid and resolves the actual drop target itself; this card only marks itself as a resolvable
 * target via `data-drop-target` and renders whatever `isDragOver` the container computed for it. */
export function DocumentFolderCard({
  id,
  name,
  count,
  totalBytes,
  isAi = false,
  onOpen,
  isDragOver,
  selectable = false,
  selected = false,
  onToggleSelect,
  actions,
}: {
  /** The folder's id: what a drop onto this card targets (useFileDrop's data-drop-target). */
  id: string
  name: string
  count: number
  /** Bytes of every document in the folder and its subfolders. */
  totalBytes?: number
  /** Made by AI categorization: marked so it can be told from a same-name folder someone made. */
  isAi?: boolean
  onOpen: () => void
  isDragOver: boolean
  /** When true, the card renders as a selection tile (checkbox + click-to-toggle) instead of a
   * button that opens the folder — mutually exclusive with drag-and-drop targeting, which only
   * matters while actually browsing. */
  selectable?: boolean
  selected?: boolean
  onToggleSelect?: () => void
  /** A ⋯ menu (rename, move) shown in the card's corner — a sibling of the open button, since a
   * button can't hold another button. */
  actions?: React.ReactNode
}) {
  const { t } = useTranslation("case-portfolio")

  const body = (
    <>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-brand-gold/15 text-brand-gold">
        <Folder className="h-4.5 w-4.5" aria-hidden="true" />
      </span>
      <span className="flex w-full min-w-0 items-center gap-1">
        <span className="min-w-0 truncate text-sm font-semibold text-foreground">{name}</span>
        {isAi && (
          <span
            title={t("detail.aiFolder", { defaultValue: "Sorted by AI" })}
            className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-muted px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground"
          >
            <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
            AI
          </span>
        )}
      </span>
      <span className="text-xs tabular-nums text-muted-foreground">
        {t("detail.docCount", { count })}
        {totalBytes ? ` · ${formatBytes(totalBytes)}` : ""}
      </span>
    </>
  )

  if (selectable) {
    // A real <input type="checkbox"> can't nest inside the <button> used below (interactive
    // content isn't valid inside interactive content), so selection mode swaps to a <div> with
    // role="checkbox" instead of layering a checkbox into the browsing button.
    return (
      <div
        role="checkbox"
        aria-checked={selected}
        aria-label={t("detail.selectFolder", { folderName: name })}
        tabIndex={0}
        onClick={onToggleSelect}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault()
            onToggleSelect?.()
          }
        }}
        className={`group relative flex cursor-pointer flex-col items-start gap-2 rounded-xl border bg-card p-4 text-left shadow-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${
          selected ? "border-primary bg-primary/5" : "border-border"
        }`}
      >
        <input
          type="checkbox"
          checked={selected}
          readOnly
          tabIndex={-1}
          aria-hidden="true"
          className="absolute top-3 right-3 h-4 w-4 rounded border-border accent-brand-gold"
        />
        {body}
      </div>
    )
  }

  return (
    // The card fills its grid cell, so the ⋯ menu (positioned against this wrapper) sits inside it.
    <div className="relative h-full w-full min-w-0">
    <button
      type="button"
      onClick={onOpen}
      data-drop-target={id}
      className={`group relative flex h-full w-full flex-col items-start gap-2 rounded-xl border bg-card p-4 pr-9 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${
        isDragOver ? "border-primary border-dashed bg-primary/5" : "border-border"
      }`}
    >
      {body}
      {isDragOver && (
        <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-card/90 pointer-events-none">
          <span className="text-xs font-semibold text-primary">{t("detail.dropToUpload")}</span>
        </div>
      )}
    </button>
    {actions && <div className="absolute top-2 right-2">{actions}</div>}
    </div>
  )
}
