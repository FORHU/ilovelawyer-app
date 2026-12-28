"use client"

import { useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"
import {
  Archive,
  ArchiveRestore,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileUp,
  FolderInput,
  FolderPlus,
  FolderUp,
  MoreVertical,
  Pencil,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react"
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import {
  useArchivedCaseDocumentsQuery,
  useArchiveCaseDocumentMutation,
  useBulkUnarchiveCaseDocumentsMutation,
  useCaseDocumentsQuery,
  useDeleteCaseDocumentMutation,
  useUnarchiveCaseDocumentMutation,
  useUpdateCaseDocumentMutation,
  useUploadCaseDocumentsMutation,
  type UserDocument,
} from "@/lib/cases/mutations"
import { ALLOWED_EXTENSIONS, ALLOWED_FILE_TYPES_LABEL, checkUploadSelection } from "@/lib/cases/upload-batch"
import {
  useArchiveFolderMutation,
  useCreateFolderMutation,
  useArchivedFoldersQuery,
  useDeleteFolderMutation,
  useFolderPathQuery,
  useFoldersQuery,
  useMoveDocumentsMutation,
  useUnarchiveFolderMutation,
  useUpdateFolderMutation,
  type FolderSummary,
} from "@/lib/folders/queries"
import { useUploadFolderMutation } from "@/lib/uploads/use-upload-folder"
import { type CollectedUpload } from "@/lib/uploads/collect-entries"
import { useFileDrop } from "@/hooks/use-file-drop"
import { createRecentFiles } from "@/lib/uploads/queued-files"
import { useCanEditCase, useCanContributeToCase } from "@/lib/cases/permissions"
import { DocumentFolderCard } from "@/components/cases/document-folder-card"
import { DocumentFileCard } from "@/components/cases/document-file-card"
import { ConfirmFolderActionDialog, MoveToFolderDialog, RenameFolderDialog } from "@/components/cases/move-to-folder-dialog"
import { FolderPickerInput } from "@/components/uploads/folder-picker-input"
import DeleteDocumentModal from "@/components/cases/delete-document-modal"
import BulkDeleteDocumentsModal from "@/components/cases/bulk-delete-documents-modal"
import BulkArchiveDocumentsModal from "@/components/cases/bulk-archive-documents-modal"
import BulkRestoreDocumentsModal from "@/components/cases/bulk-restore-documents-modal"
import ArchiveDocumentModal from "@/components/cases/archive-document-modal"
import RestoreDocumentModal from "@/components/cases/restore-document-modal"
import { AttachmentPreview } from "@/components/chat/attachment-preview"
import type { MessageAttachment } from "@/components/chat/message-attachments"
import { SharedEvidenceCard } from "@/components/client-requests/engagement-messages"
import { useDateLocale } from "@/lib/i18n/date-locale"
import type { useStudioEvidence } from "@/lib/cases/studio-evidence"

type View = { kind: "root" } | { kind: "folder"; id: string; name: string }

/** Whether this browser can pick a whole folder (`<input webkitdirectory>`); mobile browsers can't. */
function supportsFolderPicker(): boolean {
  if (typeof document === "undefined") return false
  return "webkitdirectory" in document.createElement("input")
}

/** Drive-style browser for a case's documents: real, nested folders (ilovelawyer-api Folder) with
 * breadcrumbs, the documents in the open folder beside them, and a New menu — New folder, File
 * upload, Folder upload. Dropping files onto a folder card (or into an open folder) uploads into
 * that folder; dropping a whole folder recreates its tree there (useUploadFolderMutation, original
 * names kept). Files uploaded at the top level are still sorted by the AI into its category
 * folders (marked AI); files put in a folder stay where they were put. Uploads show in the
 * app-wide upload panel. Storage is the only upload limit (checkUploadSelection). */
export function DocumentFolderBrowser({ caseId, variant, sharedEvidence }: {
  caseId: string
  variant: "full" | "compact"
  sharedEvidence: ReturnType<typeof useStudioEvidence>
}) {
  // Archive/restore/delete/exhibit need edit access to the case (see useCanEditCase) — without it
  // the cards are read-only and there's no select mode, since every bulk action is one of those.
  const canEdit = useCanEditCase(caseId)
  // View-only on a confidential case: no add button, no drag/drop (see useCanContributeToCase).
  const canUpload = useCanContributeToCase(caseId)
  const { t } = useTranslation("case-portfolio")
  const locale = useDateLocale()
  // AttachmentPreview's own strings (loading/fallback text) already live under this namespace —
  // reused here rather than duplicated into case-portfolio.json for just the one header action.
  const { t: tHome } = useTranslation("homepage")
  const { data: documents, isLoading, isError } = useCaseDocumentsQuery(caseId)
  const {
    mutate: deleteDocument,
    mutateAsync: deleteDocumentAsync,
    isPending: isDeleting,
    variables: deletingVars,
  } = useDeleteCaseDocumentMutation()
  const { mutate: updateDocument, isPending: isUpdating, variables: updatingVars } = useUpdateCaseDocumentMutation()
  const { mutate: uploadDocuments, isPending: isUploadingFiles, data: uploadResult } = useUploadCaseDocumentsMutation()
  const { mutate: uploadFolder, isPending: isUploadingFolder } = useUploadFolderMutation()
  const createFolder = useCreateFolderMutation()
  const { mutateAsync: archiveFolderAsync } = useArchiveFolderMutation()
  const updateFolder = useUpdateFolderMutation()
  const moveDocuments = useMoveDocumentsMutation()
  /** Items the Move dialog is moving: chosen from a card's Move, or the current selection. */
  const [moving, setMoving] = useState<{ docIds: string[]; folderIds: string[]; title: string } | null>(null)
  const [isMoving, setIsMoving] = useState(false)
  const [renamingFolder, setRenamingFolder] = useState<FolderSummary | null>(null)
  /** The folder whose Archive or Delete is waiting for confirmation. */
  const [confirmingFolder, setConfirmingFolder] = useState<{ kind: "archive" | "delete"; folder: FolderSummary } | null>(null)
  const archiveFolder = useArchiveFolderMutation()
  const deleteFolder = useDeleteFolderMutation()
  const restoreFolder = useUnarchiveFolderMutation()
  const isUploading = isUploadingFiles || isUploadingFolder
  const hasUploadFailures = (uploadResult?.failed.length ?? 0) > 0

  const [view, setView] = useState<View>({ kind: "root" })
  const currentFolderId = view.kind === "folder" ? view.id : null
  const [namingFolder, setNamingFolder] = useState(false)
  const [newFolderName, setNewFolderName] = useState("")
  const [previewDoc, setPreviewDoc] = useState<MessageAttachment | null>(null)
  const [deletingDoc, setDeletingDoc] = useState<UserDocument | null>(null)
  // Bulk selection: document ids and folder ids on screen. Acting on a folder (archive) acts on
  // it and everything in it, through the folder endpoints.
  const [selectMode, setSelectMode] = useState(false)
  const [selectedDocIds, setSelectedDocIds] = useState<Set<string>>(new Set())
  const [selectedFolders, setSelectedFolders] = useState<Set<string>>(new Set())
  const [confirmingBulkDelete, setConfirmingBulkDelete] = useState(false)
  const [isBulkDeleting, setIsBulkDeleting] = useState(false)
  const [confirmingBulkArchive, setConfirmingBulkArchive] = useState(false)
  const [isBulkArchiving, setIsBulkArchiving] = useState(false)
  const [confirmingBulkRestore, setConfirmingBulkRestore] = useState(false)
  const [isBulkRestoring, setIsBulkRestoring] = useState(false)
  const [archivingDoc, setArchivingDoc] = useState<UserDocument | null>(null)
  const [restoringDoc, setRestoringDoc] = useState<UserDocument | null>(null)
  const [showArchived, setShowArchived] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const folderInputRef = useRef<HTMLInputElement>(null)
  const [canPickFolders] = useState(supportsFolderPicker)

  const { data: folders, isLoading: isLoadingFolders } = useFoldersQuery({ caseId }, currentFolderId, !showArchived)
  const { data: folderPath } = useFolderPathQuery(currentFolderId)

  const {
    data: archivedDocuments,
    isLoading: isLoadingArchived,
    isError: isErrorArchived,
  } = useArchivedCaseDocumentsQuery(caseId, showArchived)
  // Archived folders (whose parent isn't archived), shown as cards in the Archived view. A file
  // filed anywhere inside one belongs to that card, so it isn't listed loose as well.
  const { data: archivedFolders } = useArchivedFoldersQuery({ caseId }, showArchived)
  const archivedFolderIds = new Set((archivedFolders ?? []).flatMap((f) => f.folderIds))
  const looseArchivedDocs = (archivedDocuments ?? []).filter((d) => !d.folderId || !archivedFolderIds.has(d.folderId))
  const {
    mutate: archiveDocument,
    mutateAsync: archiveDocumentAsync,
    isPending: isArchiving,
    variables: archivingVars,
  } = useArchiveCaseDocumentMutation()
  const {
    mutate: unarchiveDocument,
    isPending: isUnarchiving,
    variables: unarchivingVars,
  } = useUnarchiveCaseDocumentMutation()
  const { mutateAsync: bulkUnarchiveDocumentsAsync } = useBulkUnarchiveCaseDocumentsMutation()

  const toastUnsupported = (unsupported: File[]) => {
    if (unsupported.length === 0) return
    toast.error(
      t("detail.attachmentUnsupportedType", {
        defaultValue: `${unsupported.map((f) => f.name).join(", ")} — unsupported file type, wasn't added. Supported formats: ${ALLOWED_FILE_TYPES_LABEL}.`,
        fileNames: unsupported.map((f) => f.name).join(", "),
        formats: ALLOWED_FILE_TYPES_LABEL,
      }),
    )
  }

  // A drop while the picker is open, then Open, hands over the same files twice (#1212). Each
  // copy handed over again within a few seconds, for the same folder, is skipped with a note.
  const recentFiles = useRef(createRecentFiles())
  const skipJustSent = <T extends { file: File; dir?: string }>(entries: T[], folderKey: string): T[] => {
    const fresh = recentFiles.current(entries, folderKey)
    const skipped = entries.length - fresh.length
    if (skipped > 0) {
      toast.info(
        t("detail.alreadyUploading", {
          defaultValue: `${skipped} file(s) were already being uploaded, so they weren't added again.`,
          count: skipped,
        }),
      )
    }
    return fresh
  }

  /** Files into a folder (`targetFolderId`, or the open one; null = the top level, where the AI
   * sorts them into its category folders). */
  const upload = (files: File[], targetFolderId?: string) => {
    const { accepted: supported, unsupported } = checkUploadSelection(files)
    toastUnsupported(unsupported)
    const folderId = targetFolderId ?? currentFolderId
    const accepted = skipJustSent(supported.map((file) => ({ file })), folderId ?? "").map((e) => e.file)
    if (accepted.length === 0) return

    uploadDocuments(
      { files: accepted, caseId, folderId },
      {
        onSuccess: (result) => {
          result.failed.forEach(({ file, reason }) => {
            toast.error(`${file.name} — ${reason}`)
          })
        },
      },
    )
  }

  /** A whole folder (picked or dropped), recreated under `targetFolderId` or the open folder. */
  const uploadCollected = (collected: CollectedUpload, targetFolderId?: string) => {
    const { accepted, unsupported } = checkUploadSelection(collected.files.map((f) => f.file))
    if (unsupported.length > 0) {
      const kinds = [...new Set(unsupported.map((f) => `.${f.name.split(".").pop()?.toLowerCase() ?? ""}`))].join(", ")
      toast.warning(
        t("detail.folderFilesSkipped", {
          defaultValue: `${unsupported.length} file(s) skipped (${kinds}) — unsupported type. The rest are uploading.`,
          count: unsupported.length,
          kinds,
        }),
      )
    }
    const parentId = targetFolderId ?? currentFolderId
    const keep = new Set(accepted)
    const files = skipJustSent(collected.files.filter((f) => keep.has(f.file)), parentId ?? "")
    if (files.length === 0) return
    uploadFolder(
      { caseId, parentId, collected: { ...collected, files } },
      { onError: (err) => toast.error(err instanceof Error ? err.message : t("detail.uploadError")) },
    )
  }

  const exitSelectMode = () => {
    setSelectMode(false)
    setSelectedDocIds(new Set())
    setSelectedFolders(new Set())
  }

  // Navigating changes which items are on screen, so any in-flight selection no longer means
  // what it did — clear it rather than carry stale ids across views.
  const changeView = (next: View) => {
    exitSelectMode()
    setNamingFolder(false)
    setView(next)
  }

  const toggleDocSelected = (id: string) => {
    setSelectedDocIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleFolderSelected = (id: string) => {
    setSelectedFolders((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  // A drop on a folder card targets that folder (its id, via data-drop-target); anywhere else
  // targets the open folder, or the top level.
  const { isDragOver, hoverTarget, dragHandlers } = useFileDrop(
    upload,
    currentFolderId ?? undefined,
    (collecting, target) => {
      collecting.then((collected) => uploadCollected(collected, target)).catch(() => toast.error(t("detail.uploadError")))
    },
  )
  // Uploads always land as ACTIVE documents (see useUploadCaseDocumentsMutation) — dropping
  // files while looking at the Archived list would silently upload into the wrong context, so
  // drag/drop upload is disabled there.
  const activeDragHandlers = showArchived || !canUpload ? {} : dragHandlers

  const openPreview = (doc: UserDocument) =>
    setPreviewDoc({ id: doc.id, name: doc.name, url: doc.fileUrl, mimeType: doc.mimeType ?? null })

  const visibleFolders = folders ?? []
  const visibleDocs = (documents ?? []).filter((doc) => (doc.folderId ?? null) === currentFolderId)
  const atActiveRoot = view.kind === "root" && !showArchived
  const sharedRows = atActiveRoot ? sharedEvidence.rows : []
  const emptyView = !visibleFolders.length && !visibleDocs.length && !sharedRows.length
  const failedToLoad = (isError && !documents) || (atActiveRoot && sharedEvidence.isError)
  const folderById = new Map(visibleFolders.map((f) => [f.id, f]))

  // Archived documents render as one flat grid (no folders), so their select-all is just every id
  // in `archivedDocuments`.
  const activeSelectableCount = visibleFolders.length + visibleDocs.length
  const archivedSelectableCount = looseArchivedDocs.length
  const selectableCount = showArchived ? archivedSelectableCount : activeSelectableCount
  const selectedCount = showArchived ? selectedDocIds.size : selectedDocIds.size + selectedFolders.size
  const allSelected = selectableCount > 0 && selectedCount === selectableCount
  // What a bulk action reaches: the selected documents, plus every document in a selected folder.
  const selectedDocumentTotal =
    selectedDocIds.size + [...selectedFolders].reduce((n, id) => n + (folderById.get(id)?.documentCount ?? 0), 0)

  // Clears on any nonzero selection (not just a full one), so this one control covers "deselect
  // all" too: with some items picked, clicking it means "back to nothing selected".
  const toggleSelectAll = () => {
    if (selectedCount > 0) {
      setSelectedDocIds(new Set())
      setSelectedFolders(new Set())
    } else if (showArchived) {
      setSelectedDocIds(new Set(looseArchivedDocs.map((d) => d.id)))
    } else {
      setSelectedDocIds(new Set(visibleDocs.map((d) => d.id)))
      setSelectedFolders(new Set(visibleFolders.map((f) => f.id)))
    }
  }

  const handleBulkDelete = async () => {
    const ids = [...selectedDocIds]
    setIsBulkDeleting(true)
    const results = await Promise.allSettled(ids.map((documentId) => deleteDocumentAsync({ documentId, caseId })))
    setIsBulkDeleting(false)
    setConfirmingBulkDelete(false)
    exitSelectMode()
    const failed = results.filter((r) => r.status === "rejected").length
    if (failed > 0) toast.error(t("detail.deleteDocumentsError", { count: failed }))
  }

  // Selected documents one by one; selected folders through the folder endpoint, which archives
  // the folder, its subfolders and everything in them.
  const handleBulkArchive = async () => {
    setIsBulkArchiving(true)
    const results = await Promise.allSettled([
      ...[...selectedDocIds].map((documentId) => archiveDocumentAsync({ documentId, caseId })),
      ...[...selectedFolders].map((folderId) =>
        archiveFolderAsync({ folderId, caseId }).then((r) => {
          if (r.failed.length) throw new Error(`${r.failed.length} failed`)
        }),
      ),
    ])
    setIsBulkArchiving(false)
    setConfirmingBulkArchive(false)
    exitSelectMode()
    const failed = results.filter((r) => r.status === "rejected").length
    if (failed > 0) toast.error(t("detail.archiveDocumentsError", { count: failed }))
  }

  // Move: documents in one request per 50 (POST /api/documents/move), folders one by one
  // (PATCH parentId; the API refuses a move into the folder's own subfolders, or past 10 deep).
  const handleMove = async (target: string | null) => {
    if (!moving) return
    setIsMoving(true)
    const results = await Promise.allSettled([
      ...(moving.docIds.length
        ? [
            moveDocuments.mutateAsync({ ids: moving.docIds, folderId: target, caseId }).then((r) => {
              if (r.failed.length) throw new Error(r.failed[0]!.error)
            }),
          ]
        : []),
      ...moving.folderIds.map((folderId) => updateFolder.mutateAsync({ folderId, parentId: target, caseId })),
    ])
    setIsMoving(false)
    setMoving(null)
    exitSelectMode()
    const failure = results.find((r) => r.status === "rejected") as PromiseRejectedResult | undefined
    if (failure) toast.error(failure.reason instanceof Error ? failure.reason.message : t("detail.moveError", { defaultValue: "Some items couldn't be moved" }))
  }

  // Archived documents have no folders, so this is just selectedDocIds, in one request.
  const handleBulkRestore = async () => {
    const ids = [...selectedDocIds]
    setIsBulkRestoring(true)
    const result = await bulkUnarchiveDocumentsAsync({ documentIds: ids, caseId })
    setIsBulkRestoring(false)
    setConfirmingBulkRestore(false)
    exitSelectMode()
    if (result.failed.length > 0) {
      toast.error(t("detail.restoreDocumentsError", { count: result.failed.length }))
    }
  }

  // Ancestors of the open folder, top level first, for the breadcrumb (the open folder itself is
  // the last crumb and isn't a link).
  const ancestors = view.kind === "folder" ? (folderPath ?? []).slice(0, -1) : []

  const header = (
    <div className="@container flex min-w-0 flex-col gap-1">
      {/* One row: title or breadcrumb on the left, action buttons flush right. Below `@sm` the
       * buttons show only their icon (label in the tooltip/aria-label). `@container`, not a
       * viewport breakpoint, because this renders inside Studio's resizable dock as often as a
       * real narrow viewport. */}
      <div className="flex items-center justify-between gap-2">
        {view.kind === "folder" ? (
          <nav aria-label={t("detail.folderPath", { defaultValue: "Folder path" })} className="flex min-w-0 items-center gap-0.5 text-sm">
            <button
              type="button"
              onClick={() => changeView({ kind: "root" })}
              aria-label={t("detail.backToFolders")}
              className="flex shrink-0 items-center gap-1 rounded-md py-0.5 text-xs font-bold tracking-wider text-muted-foreground uppercase hover:text-brand-gold"
            >
              <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              {t("detail.documents")}
            </button>
            {ancestors.map((crumb) => (
              <span key={crumb.id} className="flex min-w-0 items-center gap-0.5">
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => changeView({ kind: "folder", id: crumb.id, name: crumb.name })}
                  className="max-w-[8rem] truncate rounded-md py-0.5 text-muted-foreground hover:text-brand-gold"
                >
                  {crumb.name}
                </button>
              </span>
            ))}
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="truncate font-semibold text-foreground" aria-current="page">
              {view.name}
            </span>
          </nav>
        ) : showArchived ? (
          <button
            type="button"
            onClick={() => {
              exitSelectMode()
              setShowArchived(false)
            }}
            aria-label={t("detail.backToActiveDocuments")}
            className="flex min-w-0 items-center gap-1 rounded-md py-0.5 text-left text-sm font-semibold text-foreground hover:text-brand-gold"
          >
            <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{t("detail.viewArchived")}</span>
          </button>
        ) : (
          <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
            {t("detail.documents")}
          </span>
        )}
        <div className="ml-auto flex shrink-0 items-center justify-end gap-1.5">
          {view.kind === "root" && !showArchived && (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => {
                    exitSelectMode()
                    setShowArchived(true)
                  }}
                  aria-pressed={showArchived}
                  aria-label={t("detail.viewArchived")}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border p-1.5 text-[11px] font-semibold text-muted-foreground transition-colors hover:border-border hover:bg-muted dark:hover:bg-overlay-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 @sm:px-2 @sm:py-1"
                >
                  <Archive className="h-3 w-3" aria-hidden="true" />
                  <span className="hidden @sm:inline">{t("detail.viewArchived")}</span>
                </button>
              </TooltipTrigger>
              <TooltipContent>{t("detail.viewArchived")}</TooltipContent>
            </Tooltip>
          )}
          {!showArchived && canUpload && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={t("detail.new", { defaultValue: "New" })}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-brand-gold/30 bg-brand-gold/10 p-1.5 text-[11px] font-semibold text-brand-gold transition-colors hover:border-brand-gold/50 hover:bg-brand-gold/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold/50 @sm:px-2 @sm:py-1"
                >
                  {isUploading ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> : <Plus className="h-3 w-3" aria-hidden="true" />}
                  <span className="hidden @sm:inline">{t("detail.new", { defaultValue: "New" })}</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onSelect={() => {
                    exitSelectMode()
                    setNamingFolder(true)
                  }}
                >
                  <FolderPlus className="h-4 w-4" aria-hidden="true" />
                  {t("detail.newFolder")}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => fileInputRef.current?.click()}>
                  <FileUp className="h-4 w-4" aria-hidden="true" />
                  {t("detail.fileUpload", { defaultValue: "File upload" })}
                </DropdownMenuItem>
                {canPickFolders && (
                  <DropdownMenuItem onSelect={() => folderInputRef.current?.click()}>
                    <FolderUp className="h-4 w-4" aria-hidden="true" />
                    {t("detail.folderUpload", { defaultValue: "Folder upload" })}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {/* The same button both enters and exits select mode (re-tap to cancel), so there's no
           * separate "X"/cancel control to keep in sync with it. */}
          {canEdit && selectableCount > 0 && (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => (selectMode ? exitSelectMode() : setSelectMode(true))}
                  aria-pressed={selectMode}
                  disabled={isBulkDeleting || isBulkArchiving || isBulkRestoring}
                  aria-label={selectMode ? t("editModal.cancel") : t("detail.selectItems")}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full border p-1.5 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-40 @sm:px-2 @sm:py-1 ${
                    selectMode
                      ? "border-primary/40 bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:border-primary/30 hover:bg-muted dark:hover:bg-overlay-hover"
                  }`}
                >
                  {selectMode ? <X className="h-3 w-3" aria-hidden="true" /> : <CheckSquare className="h-3 w-3" aria-hidden="true" />}
                  <span className="hidden @sm:inline">{selectMode ? t("editModal.cancel") : t("detail.selectItems")}</span>
                </button>
              </TooltipTrigger>
              <TooltipContent>{selectMode ? t("editModal.cancel") : t("detail.selectItems")}</TooltipContent>
            </Tooltip>
          )}
        </div>
      </div>
      {hasUploadFailures && (
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="block cursor-help text-right text-[11px] text-red-600 underline decoration-dotted underline-offset-2 dark:text-red-400">
              {t("detail.uploadError")}
            </span>
          </TooltipTrigger>
          <TooltipContent className="max-w-xs">
            <ul className="list-disc space-y-0.5 pl-3">
              {uploadResult!.failed.map(({ file, reason }, i) => (
                <li key={`${file.name}-${i}`}>
                  <span className="font-semibold">{file.name}:</span> {reason}
                </li>
              ))}
            </ul>
          </TooltipContent>
        </Tooltip>
      )}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={ALLOWED_EXTENSIONS.map((ext) => `.${ext}`).join(",")}
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          e.target.value = ""
          if (files.length > 0) upload(files)
        }}
      />
    </div>
  )

  // "full" is only ever rendered inside Studio's resizable, narrow (260-760px) dock — not the
  // full page — so column count must track this grid's own container width, not the browser
  // viewport. sm:/lg: breakpoints fire off viewport width regardless of how narrow the actual
  // panel is, which forced 3-4 columns into ~300px and crushed each card's filename/status
  // badge/exhibit-checkbox row into overlapping text. auto-fill/minmax sizes columns off the
  // real available width instead, with no breakpoints needed.
  const gridClass =
    variant === "full"
      ? "grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-4"
      : "grid grid-cols-2 gap-2 overflow-y-auto max-h-64"

  const newFolderCard = (
    <NewFolderCard
      naming={namingFolder}
      name={newFolderName}
      onNameChange={setNewFolderName}
      onStart={() => setNamingFolder(true)}
      onCancel={() => {
        setNamingFolder(false)
        setNewFolderName("")
      }}
      isCreating={createFolder.isPending}
      onConfirm={() => {
        const trimmed = newFolderName.trim()
        if (!trimmed) return
        createFolder.mutate(
          { owner: { caseId }, parentId: currentFolderId, name: trimmed },
          {
            onSuccess: () => {
              setNamingFolder(false)
              setNewFolderName("")
            },
            onError: (err) => toast.error(err instanceof Error ? err.message : t("detail.createFolderError", { defaultValue: "Couldn't create the folder" })),
          },
        )
      }}
    />
  )

  // The "Select all"/action row above the grid, shown only once select mode is on (the header's
  // own Select/Cancel toggle button — see `header` above — owns entering and exiting it, so
  // there's no separate standalone-button state to render here anymore). Folders and documents
  // share this bar; archiving a selected folder archives it and everything in it (see
  // handleBulkArchive above). Active and Archived share this bar but get different
  // action buttons below (Archive vs. Restore/Delete) — selectableCount/selectedCount switch
  // source (active `documents` vs. `archivedDocuments`) based on showArchived, see their
  // derivation above.
  const selectionBar = selectableCount > 0 && selectMode && (
    <div
      // Always one row — Select all on the left, actions flush right (`ml-auto`). Never scrolls
      // sideways (a scrollbar inside the bar read as broken) and never wraps (a wrapped action
      // group looked detached from the row it acts on). On a narrow width (Studio's dock can be as
      // narrow as 260px, or a phone viewport) it fits by dropping the action buttons' text (icon +
      // tooltip only, see below), using tighter padding/gaps below `@xs`, and letting the
      // "N selected" badge truncate as a last resort. `@container`, not a viewport breakpoint,
      // since this renders inside Studio's resizable dock as often as it does a real narrow viewport.
      className="@container flex min-w-0 items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-2 py-2 @xs:gap-2 @xs:px-3 dark:bg-overlay-hover/40"
    >
      <div className="flex min-w-0 items-center gap-2">
        <label className="flex min-w-0 cursor-pointer items-center gap-1.5 text-xs font-medium whitespace-nowrap text-foreground">
          <input
            type="checkbox"
            checked={allSelected}
            onChange={toggleSelectAll}
            className="h-4 w-4 shrink-0 cursor-pointer rounded border-border accent-brand-gold"
          />
          {t("detail.selectAll")}
          <span className="min-w-0 truncate rounded-full bg-background px-1.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
            {t("detail.selectedCount", { count: selectedCount })}
          </span>
        </label>
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-1.5 @xs:gap-2">
        {showArchived ? (
          <>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  disabled={selectedCount === 0 || isBulkRestoring || isBulkDeleting}
                  onClick={() => setConfirmingBulkRestore(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/30 bg-blue-500/10 p-1.5 text-xs font-semibold whitespace-nowrap text-blue-600 transition-colors hover:border-blue-500/50 hover:bg-blue-500/15 disabled:cursor-not-allowed disabled:opacity-40 @xs:py-1 @xs:pr-3 @xs:pl-2.5 dark:text-blue-400"
                >
                  {isBulkRestoring ? (
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
                  ) : (
                    <ArchiveRestore className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span className="hidden @xs:inline">{t("detail.restoreSelected")}</span>
                </button>
              </TooltipTrigger>
              <TooltipContent>{t("detail.restoreSelected")}</TooltipContent>
            </Tooltip>
            {/* Delete lives only in the Archived view — an active document has to be archived first. */}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  disabled={selectedCount === 0 || isBulkRestoring || isBulkDeleting}
                  onClick={() => setConfirmingBulkDelete(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/10 p-1.5 text-xs font-semibold whitespace-nowrap text-red-600 transition-colors hover:border-red-500/50 hover:bg-red-500/15 disabled:cursor-not-allowed disabled:opacity-40 @xs:py-1 @xs:pr-3 @xs:pl-2.5 dark:text-red-400"
                >
                  {isBulkDeleting ? (
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span className="hidden @xs:inline">{t("detail.deleteSelected")}</span>
                </button>
              </TooltipTrigger>
              <TooltipContent>{t("detail.deleteSelected")}</TooltipContent>
            </Tooltip>
          </>
        ) : (
          <>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                disabled={selectedCount === 0 || isBulkArchiving || isMoving}
                onClick={() =>
                  setMoving({
                    docIds: [...selectedDocIds],
                    folderIds: [...selectedFolders],
                    title: t("detail.moveCount", { defaultValue: "Move {{count}} items", count: selectedCount }),
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background p-1.5 text-xs font-semibold whitespace-nowrap text-foreground transition-colors hover:border-primary/30 hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40 @xs:py-1 @xs:pr-3 @xs:pl-2.5"
              >
                <FolderInput className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden @xs:inline">{t("detail.moveSelected", { defaultValue: "Move" })}</span>
              </button>
            </TooltipTrigger>
            <TooltipContent>{t("detail.moveSelected", { defaultValue: "Move" })}</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                disabled={selectedCount === 0 || isBulkArchiving}
                onClick={() => setConfirmingBulkArchive(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 p-1.5 text-xs font-semibold whitespace-nowrap text-amber-600 transition-colors hover:border-amber-500/50 hover:bg-amber-500/15 disabled:cursor-not-allowed disabled:opacity-40 @xs:py-1 @xs:pr-3 @xs:pl-2.5 dark:text-amber-400"
              >
                {isBulkArchiving ? (
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
                ) : (
                  <Archive className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span className="hidden @xs:inline">{t("detail.archiveSelected")}</span>
              </button>
            </TooltipTrigger>
            <TooltipContent>{t("detail.archiveSelected")}</TooltipContent>
          </Tooltip>
          </>
        )}
      </div>
    </div>
  )

  let body: React.ReactNode
  if (showArchived) {
    if (isLoadingArchived) {
      body = <p className="text-sm text-muted-foreground">{t("detail.loading")}</p>
    } else if (isErrorArchived && !archivedDocuments) {
      body = <p className="text-sm text-red-600 dark:text-red-400">{t("detail.loadDocumentsError")}</p>
    } else if (looseArchivedDocs.length === 0 && (archivedFolders?.length ?? 0) === 0) {
      body = (
        <div className="flex flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-border p-8 text-center">
          <span className="text-sm text-muted-foreground">{t("detail.noArchivedDocuments")}</span>
          <span className="text-xs text-muted-foreground">{t("detail.archivedDocumentsHint")}</span>
        </div>
      )
    } else {
      body = (
        <div className={gridClass}>
          {(archivedFolders ?? []).map((folder) => (
            <DocumentFolderCard
              key={folder.id}
              id={folder.id}
              name={folder.name}
              count={folder.documentCount}
              totalBytes={folder.totalBytes}
              isAi={folder.origin === "AI"}
              onOpen={() => undefined}
              isDragOver={false}
              actions={
                canEdit && !selectMode ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        aria-label={t("detail.folderActions", { defaultValue: "Folder actions for {{folderName}}", folderName: folder.name })}
                        className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                      >
                        <MoreVertical className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        disabled={restoreFolder.isPending}
                        onSelect={() =>
                          restoreFolder.mutate(
                            { folderId: folder.id, caseId },
                            {
                              onSuccess: (result) => {
                                if (result.failed.length) toast.error(t("detail.restoreDocumentsError", { count: result.failed.length }))
                              },
                              onError: (err) => toast.error(err instanceof Error ? err.message : t("detail.restoreDocumentsError", { count: folder.documentCount })),
                            },
                          )
                        }
                      >
                        <ArchiveRestore className="h-4 w-4" aria-hidden="true" />
                        {t("detail.restoreFolder", { defaultValue: "Restore folder" })}
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onSelect={() => setConfirmingFolder({ kind: "delete", folder })} className="text-red-600 focus:text-red-600 dark:text-red-400">
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        {t("detail.deleteFolder", { defaultValue: "Delete folder" })}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : undefined
              }
            />
          ))}
          {looseArchivedDocs.map((doc) => (
            <DocumentFileCard
              key={doc.id}
              doc={doc}
              onPreview={() => openPreview(doc)}
              onDelete={() => setDeletingDoc(doc)}
              isDeleting={isDeleting && deletingVars?.documentId === doc.id}
              onToggleExhibit={(isExhibit) => updateDocument({ documentId: doc.id, caseId, isExhibit })}
              isTogglingExhibit={isUpdating && updatingVars?.documentId === doc.id}
              onToggleArchive={() => setRestoringDoc(doc)}
              isTogglingArchive={isUnarchiving && unarchivingVars?.documentId === doc.id}
              selectable={selectMode}
              selected={selectedDocIds.has(doc.id)}
              onToggleSelect={() => toggleDocSelected(doc.id)}
              readOnly={!canEdit}
            />
          ))}
        </div>
      )
    }
  } else if (emptyView && (isLoading || (isLoadingFolders && !folders) || (atActiveRoot && sharedEvidence.isLoading))) {
    body = <p className="text-sm text-muted-foreground">{t("detail.loading")}</p>
  } else if (emptyView && failedToLoad) {
    body = null
  } else if (emptyView) {
    body = (
      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border p-8 text-center">
        <span className="text-sm text-muted-foreground">
          {view.kind === "folder" ? (canUpload ? t("detail.dropToUpload") : t("detail.noDocuments")) : t("detail.noDocuments")}
        </span>
        {canUpload && newFolderCard}
      </div>
    )
  } else {
    body = (
      <div className={gridClass}>
        {visibleFolders.map((folder) => (
          <DocumentFolderCard
            key={folder.id}
            id={folder.id}
            name={folder.name}
            count={folder.documentCount}
            totalBytes={folder.totalBytes}
            isAi={folder.origin === "AI"}
            onOpen={() => changeView({ kind: "folder", id: folder.id, name: folder.name })}
            isDragOver={hoverTarget === folder.id}
            selectable={selectMode}
            selected={selectedFolders.has(folder.id)}
            onToggleSelect={() => toggleFolderSelected(folder.id)}
            actions={
              canUpload && !selectMode ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      aria-label={t("detail.folderActions", { defaultValue: "Folder actions for {{folderName}}", folderName: folder.name })}
                      className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                    >
                      <MoreVertical className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => setRenamingFolder(folder)}>
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                      {t("detail.rename", { defaultValue: "Rename" })}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => setMoving({ docIds: [], folderIds: [folder.id], title: t("detail.moveNamed", { defaultValue: "Move {{name}}", name: folder.name }) })}>
                      <FolderInput className="h-4 w-4" aria-hidden="true" />
                      {t("detail.moveTo", { defaultValue: "Move to…" })}
                    </DropdownMenuItem>
                    {/* Archive reaches every file in the folder, so it needs edit access, like
                        archiving a file. Delete is only offered once archived (the Archived view). */}
                    {canEdit && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onSelect={() => setConfirmingFolder({ kind: "archive", folder })}>
                          <Archive className="h-4 w-4" aria-hidden="true" />
                          {t("detail.archiveFolder", { defaultValue: "Archive folder" })}
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : undefined
            }
          />
        ))}
        {visibleDocs.map((doc) => (
          <DocumentFileCard
            key={doc.id}
            doc={doc}
            onPreview={() => openPreview(doc)}
            onDelete={() => setDeletingDoc(doc)}
            isDeleting={isDeleting && deletingVars?.documentId === doc.id}
            onToggleExhibit={(isExhibit) => updateDocument({ documentId: doc.id, caseId, isExhibit })}
            isTogglingExhibit={isUpdating && updatingVars?.documentId === doc.id}
            onToggleArchive={() => setArchivingDoc(doc)}
            isTogglingArchive={isArchiving && archivingVars?.documentId === doc.id}
            selectable={selectMode}
            selected={selectedDocIds.has(doc.id)}
            onToggleSelect={() => toggleDocSelected(doc.id)}
            readOnly={!canEdit}
            onMove={() => setMoving({ docIds: [doc.id], folderIds: [], title: t("detail.moveNamed", { defaultValue: "Move {{name}}", name: doc.name }) })}
          />
        ))}
        {sharedRows.map(row => (
          <SharedEvidenceCard key={row.shareId} attachment={row} requestId={row.requestId} locale={locale}
            label={t("workspace.sharedClientEvidence")}
            status={row.processingState && t(`workspace.sharedEvidence_${row.processingState}`)}
            onUnavailable={() => void sharedEvidence.refetch()} />
        ))}
        {!selectMode && canUpload && newFolderCard}
      </div>
    )
  }

  // A selected document takes over this whole view (header + grid replaced by a back button and
  // the preview surface) rather than popping a modal — the modal's fixed-position full-viewport
  // overlay ignored the resizable Studio sidebar's own width/height entirely; this way the
  // preview lives inside the panel like Mind Map/Timeline/Data Table's own inline detail views
  // do. AttachmentPreview (the fetch/render logic for pdf/image/docx/xlsx) is shared with
  // FilePreviewModal, which still wraps it in that modal chrome for the chat attachment-chip
  // preview elsewhere.
  if (previewDoc) {
    return (
      <div className="flex h-full min-h-0 flex-col gap-2">
        <div className="flex shrink-0 items-center gap-1.5">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                aria-label={t("detail.backToDocuments")}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted dark:hover:bg-overlay-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="left">{t("detail.backToDocuments")}</TooltipContent>
          </Tooltip>
          <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{previewDoc.name}</span>
          {previewDoc.url && (
            <Tooltip>
              <TooltipTrigger asChild>
                <a
                  href={previewDoc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={tHome("attachment.openInNewTab")}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted dark:hover:bg-overlay-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </TooltipTrigger>
              <TooltipContent side="left">{tHome("attachment.openInNewTab")}</TooltipContent>
            </Tooltip>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-hidden rounded-xl border border-border">
          <AttachmentPreview attachment={previewDoc} />
        </div>
      </div>
    )
  }

  // Drag listeners live on this single top-level wrapper so the whole Documents view — root grid,
  // empty state, and an open folder alike — is one drop target; useFileDrop resolves the actual
  // destination per-drop (a specific folder card vs. this view's `defaultDropTarget`). The
  // dashed-border wash covers the whole area, but the big centered "drop to upload" overlay only
  // shows when no specific folder card is being targeted, so it doesn't cover that card's own
  // highlighted state.
  return (
    <div className="flex min-w-0 flex-col gap-3" {...activeDragHandlers}>
      {header}
      {selectionBar}
      {!showArchived && failedToLoad && (
        <p className="text-sm text-red-600 dark:text-red-400">{t("detail.loadDocumentsError")}</p>
      )}
      <div
        className={`relative rounded-xl border transition-colors ${
          !showArchived && isDragOver ? "border-primary border-dashed bg-primary/5" : "border-transparent"
        }`}
      >
        {body}
        {!showArchived && isDragOver && !hoverTarget && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-xl bg-card/90">
            <span className="text-sm font-semibold text-primary">{t("detail.dropToUpload")}</span>
          </div>
        )}
      </div>
      {deletingDoc && (
        <DeleteDocumentModal
          key={deletingDoc.id}
          doc={deletingDoc}
          isDeleting={isDeleting && deletingVars?.documentId === deletingDoc.id}
          onConfirm={() => {
            deleteDocument({ documentId: deletingDoc.id, caseId })
            setDeletingDoc(null)
          }}
          onClose={() => setDeletingDoc(null)}
        />
      )}
      {confirmingBulkDelete && (
        <BulkDeleteDocumentsModal
          count={selectedDocIds.size}
          isDeleting={isBulkDeleting}
          onConfirm={handleBulkDelete}
          onClose={() => setConfirmingBulkDelete(false)}
        />
      )}
      {confirmingBulkArchive && (
        <BulkArchiveDocumentsModal
          count={selectedDocumentTotal}
          isArchiving={isBulkArchiving}
          onConfirm={handleBulkArchive}
          onClose={() => setConfirmingBulkArchive(false)}
        />
      )}
      {confirmingBulkRestore && (
        <BulkRestoreDocumentsModal
          count={selectedDocIds.size}
          isRestoring={isBulkRestoring}
          onConfirm={handleBulkRestore}
          onClose={() => setConfirmingBulkRestore(false)}
        />
      )}
      {archivingDoc && (
        <ArchiveDocumentModal
          key={archivingDoc.id}
          doc={archivingDoc}
          isArchiving={isArchiving && archivingVars?.documentId === archivingDoc.id}
          onConfirm={() => {
            archiveDocument({ documentId: archivingDoc.id, caseId })
            setArchivingDoc(null)
          }}
          onClose={() => setArchivingDoc(null)}
        />
      )}
      <FolderPickerInput ref={folderInputRef} onPick={(collected) => uploadCollected(collected)} />
      {moving && (
        <MoveToFolderDialog
          caseId={caseId}
          open
          title={moving.title}
          startFolderId={currentFolderId}
          hiddenFolderIds={new Set(moving.folderIds)}
          isMoving={isMoving}
          onClose={() => setMoving(null)}
          onMove={handleMove}
        />
      )}
      {confirmingFolder && (
        <ConfirmFolderActionDialog
          key={`${confirmingFolder.kind}:${confirmingFolder.folder.id}`}
          kind={confirmingFolder.kind}
          folderName={confirmingFolder.folder.name}
          documentCount={confirmingFolder.folder.documentCount}
          isPending={archiveFolder.isPending || deleteFolder.isPending}
          onClose={() => setConfirmingFolder(null)}
          onConfirm={() => {
            const { kind, folder } = confirmingFolder
            if (kind === "archive") {
              archiveFolder.mutate(
                { folderId: folder.id, caseId },
                {
                  onSuccess: (result) => {
                    setConfirmingFolder(null)
                    if (result.failed.length) toast.error(t("detail.archiveDocumentsError", { count: result.failed.length }))
                  },
                  onError: (err) => toast.error(err instanceof Error ? err.message : t("detail.archiveDocumentsError", { count: folder.documentCount })),
                },
              )
            } else {
              deleteFolder.mutate(
                { folderId: folder.id, caseId },
                {
                  onSuccess: () => setConfirmingFolder(null),
                  onError: (err) => toast.error(err instanceof Error ? err.message : t("detail.deleteDocumentsError", { count: folder.documentCount })),
                },
              )
            }
          }}
        />
      )}
      {renamingFolder && (
        <RenameFolderDialog
          key={renamingFolder.id}
          open
          initialName={renamingFolder.name}
          isSaving={updateFolder.isPending}
          onClose={() => setRenamingFolder(null)}
          onSave={(name) =>
            updateFolder.mutate(
              { folderId: renamingFolder.id, name, caseId },
              {
                onSuccess: () => setRenamingFolder(null),
                onError: (err) => toast.error(err instanceof Error ? err.message : t("detail.renameError", { defaultValue: "Couldn't rename the folder" })),
              },
            )
          }
        />
      )}
      {restoringDoc && (
        <RestoreDocumentModal
          key={restoringDoc.id}
          doc={restoringDoc}
          isRestoring={isUnarchiving && unarchivingVars?.documentId === restoringDoc.id}
          onConfirm={() => {
            unarchiveDocument({ documentId: restoringDoc.id, caseId })
            setRestoringDoc(null)
          }}
          onClose={() => setRestoringDoc(null)}
        />
      )}
    </div>
  )
}

function NewFolderCard({
  naming,
  name,
  onNameChange,
  onStart,
  onCancel,
  onConfirm,
  isCreating = false,
}: {
  naming: boolean
  name: string
  onNameChange: (v: string) => void
  onStart: () => void
  onCancel: () => void
  onConfirm: () => void
  isCreating?: boolean
}) {
  const { t } = useTranslation("case-portfolio")

  if (naming) {
    return (
      <div className="flex flex-col items-stretch gap-2 rounded-xl border-2 border-dashed border-primary/40 bg-transparent p-4">
        <input
          autoFocus
          type="text"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") onConfirm()
            if (e.key === "Escape") onCancel()
          }}
          placeholder={t("detail.folderNamePrompt")}
          className="w-full rounded-md border border-border bg-background px-2 py-1 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
        />
        <div className="flex flex-wrap items-center justify-end gap-x-2 gap-y-1 text-xs">
          <button type="button" onClick={onCancel} className="text-muted-foreground hover:text-foreground">
            {t("editModal.cancel")}
          </button>
          <button type="button" onClick={onConfirm} disabled={isCreating} className="inline-flex items-center gap-1 font-semibold text-brand-gold hover:underline disabled:opacity-60">
            {isCreating && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
            {t("detail.createFolder", { defaultValue: "Create" })}
          </button>
        </div>
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={onStart}
      className="group flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border p-4 text-center transition-colors hover:border-primary/30 hover:bg-card dark:hover:bg-overlay-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground transition-colors group-hover:bg-primary/5 group-hover:text-primary">
        <FolderPlus className="h-4.5 w-4.5" aria-hidden="true" />
      </span>
      <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase transition-colors group-hover:text-foreground">
        {t("detail.newFolder")}
      </span>
    </button>
  )
}
