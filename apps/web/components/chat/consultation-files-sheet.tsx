"use client"

import { useState } from "react"
import { useTranslation } from "react-i18next"
import { ChevronRight, ExternalLink, FileText, Folder, Sparkles } from "lucide-react"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@workspace/ui/components/sheet"
import { useConsultationDocumentsQuery } from "@/lib/cases/mutations"
import { formatBytes } from "@/lib/cases/upload-batch"
import { useFolderPathQuery, useFoldersQuery } from "@/lib/folders/queries"
import { RagStatusBadge } from "@/components/cases/rag-status-badge"

/**
 * A standalone consultation's files, as a folder tree (folder upload plan, phase 4): folders
 * attached in the chat keep their structure here, and files the AI sorted sit in its category
 * folders (marked AI). Browse only — attach new files from the composer. A consultation on a
 * case uses the case's Documents instead (its files are the case's).
 */
export function ConsultationFilesSheet({
  consultationId,
  open,
  onOpenChange,
}: {
  consultationId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useTranslation("homepage")
  const [folderId, setFolderId] = useState<string | null>(null)
  const { data: folders, isLoading: loadingFolders } = useFoldersQuery({ consultationId }, folderId, open)
  const { data: documents, isLoading: loadingDocs } = useConsultationDocumentsQuery(open ? consultationId : undefined)
  const { data: path } = useFolderPathQuery(folderId)
  const docs = (documents ?? []).filter((d) => (d.folderId ?? null) === folderId)
  const totalBytes = (documents ?? []).reduce((n, d) => n + (d.fileSize ?? 0), 0)
  const loading = loadingFolders || loadingDocs

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) setFolderId(null)
        onOpenChange(next)
      }}
    >
      <SheetContent side="right" className="flex flex-col gap-3 overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{t("consultationFiles.title", { defaultValue: "Files in this consultation" })}</SheetTitle>
          {documents && (
            <p className="text-xs tabular-nums text-muted-foreground">
              {t("consultationFiles.summary", {
                defaultValue: `${documents.length} files · ${formatBytes(totalBytes)}`,
                count: documents.length,
                size: formatBytes(totalBytes),
              })}
            </p>
          )}
        </SheetHeader>

        <nav aria-label={t("consultationFiles.path", { defaultValue: "Folder path" })} className="flex min-w-0 flex-wrap items-center gap-0.5 px-4 text-sm">
          <button
            type="button"
            onClick={() => setFolderId(null)}
            className={`rounded-md py-0.5 ${folderId ? "text-muted-foreground hover:text-brand-gold" : "font-semibold text-foreground"}`}
          >
            {t("consultationFiles.root", { defaultValue: "All files" })}
          </button>
          {(path ?? []).map((crumb, i, all) => (
            <span key={crumb.id} className="flex min-w-0 items-center gap-0.5">
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              {i === all.length - 1 ? (
                <span className="truncate font-semibold text-foreground" aria-current="page">
                  {crumb.name}
                </span>
              ) : (
                <button type="button" onClick={() => setFolderId(crumb.id)} className="max-w-[9rem] truncate rounded-md py-0.5 text-muted-foreground hover:text-brand-gold">
                  {crumb.name}
                </button>
              )}
            </span>
          ))}
        </nav>

        <div className="px-4 pb-4">
          {loading && !folders && !documents ? (
            <p className="text-sm text-muted-foreground">{t("consultationFiles.loading", { defaultValue: "Loading…" })}</p>
          ) : (folders?.length ?? 0) === 0 && docs.length === 0 ? (
            <p className="rounded-xl border-2 border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              {folderId
                ? t("consultationFiles.emptyFolder", { defaultValue: "This folder is empty." })
                : t("consultationFiles.empty", { defaultValue: "No files yet. Attach files or a folder in the chat." })}
            </p>
          ) : (
            <ul className="flex flex-col gap-1">
              {(folders ?? []).map((folder) => (
                <li key={folder.id}>
                  <button
                    type="button"
                    onClick={() => setFolderId(folder.id)}
                    className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-muted dark:hover:bg-overlay-hover"
                  >
                    <Folder className="h-4 w-4 shrink-0 text-brand-gold" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate text-sm text-foreground">{folder.name}</span>
                    {folder.origin === "AI" && (
                      <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-muted px-1.5 py-0.5 text-[9px] font-semibold uppercase text-muted-foreground">
                        <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                        AI
                      </span>
                    )}
                    <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                      {folder.documentCount} · {formatBytes(folder.totalBytes)}
                    </span>
                  </button>
                </li>
              ))}
              {docs.map((doc) => (
                <li key={doc.id} className="flex items-center gap-3 rounded-lg px-2 py-2">
                  <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-foreground" title={doc.name}>
                      {doc.name}
                    </span>
                    <span className="flex items-center gap-2 text-[11px] tabular-nums text-muted-foreground">
                      {doc.fileSize != null && formatBytes(doc.fileSize)}
                      <RagStatusBadge status={doc.ragStatus} documentId={doc.id} />
                    </span>
                  </span>
                  {doc.fileUrl && (
                    <a
                      href={doc.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={t("attachment.openInNewTab")}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
