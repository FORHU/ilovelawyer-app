import { createElement, useRef, useState, type ReactNode } from "react"
import { ViewDocumentButton } from "@/components/shared/document-viewer"
import { useTranslation } from "react-i18next"
import { Archive, ArchiveRestore, ArrowLeft, ChevronDown, ChevronRight, Folder, Loader2, Plus, Trash2, type LucideIcon, FolderUp } from "lucide-react"
import { Badge } from "@workspace/ui/components/badge"
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip"
import { CaseTimelineView } from "@/components/cases/case-timeline"
import { EvidenceDetailDrawer } from "@/components/terminal/evidence-detail-drawer"
import { EvidenceContradictions } from "@/components/terminal/panels/evidence-contradictions"
import { EvidenceMissing } from "@/components/terminal/panels/evidence-missing"
import DeleteDocumentModal from "@/components/terminal/delete-document-modal"
import ArchiveDocumentModal from "@/components/cases/archive-document-modal"
import RestoreDocumentModal from "@/components/cases/restore-document-modal"
import {
  useArchiveCaseDocumentMutation,
  useArchivedCaseDocumentsQuery,
  useDeleteCaseDocumentMutation,
  useUnarchiveCaseDocumentMutation,
  type UserDocument,
} from "@/lib/cases/mutations"
import { ALLOWED_EXTENSIONS } from "@/lib/cases/upload-batch"
import { useCanEditCase } from "@/lib/cases/permissions"
import { useCaseDocumentUpload } from "@/lib/terminal/use-case-document-upload"
import { UploadLimitBanner } from "@/components/cases/upload-limit-banner"
import { fileExtensionLabel, fileTypeColorClass, fileTypeIcon } from "@/lib/cases/file-type-icon"
import { countByStatus, documentSizeLabel, groupByCategory, ingestTone } from "@/lib/terminal/evidence-status"
import { useFileDrop } from "@/hooks/use-file-drop"
import type {
  CaseSnapshot,
  HearsayCategory,
  PrivilegeStatus,
  SnapshotDocument,
} from "@/lib/terminal/types"
import { EmptyNote, labelTextClass, MutationError, PanelBody, RegenerateButton } from "@/components/terminal/panel-kit"
import { usePaneRegenerate } from "@/lib/terminal/mutations"
import { FolderUploadModal } from "@/components/uploads/folder-upload-modal"

export const PRIVILEGE_STATUS_KEYS: Record<PrivilegeStatus, string> = {
  NONE: "privilegeNone",
  ATTORNEY_CLIENT: "privilegeAttorneyClient",
  WORK_PRODUCT: "privilegeWorkProduct",
}

export const HEARSAY_CATEGORY_KEYS: Record<HearsayCategory, string> = {
  DIRECT_EVIDENCE: "hearsayDirectEvidence",
  BUSINESS_RECORD: "hearsayBusinessRecord",
  PRESENT_SENSE_IMPRESSION: "hearsayPresentSenseImpression",
  EXCITED_UTTERANCE: "hearsayExcitedUtterance",
  OTHER_EXCEPTION: "hearsayOtherException",
  NOT_APPLICABLE: "hearsayNotApplicable",
}

function TerminalRagBadge({ status }: { status: string | null }) {
  const { t } = useTranslation("terminal")
  const tone = ingestTone(status)
  if (tone === "ready") {
    return (
      <Badge tone="success" shape="pill" className="border border-ok/40 bg-transparent">
        {t("ragReady")}
      </Badge>
    )
  }
  if (tone === "failed") {
    return (
      <Badge tone="danger" shape="pill" className="border border-danger/40 bg-transparent">
        {t("ragFailed")}
      </Badge>
    )
  }
  return (
    <Badge tone="caution" shape="pill" className="border border-warn/40 bg-transparent">
      {t("ragPending")}
    </Badge>
  )
}

/** Segmented ready / pending / failed bar plus its legend, proportional to the document counts. */
function StatusSummary({ documents }: { documents: SnapshotDocument[] }) {
  const { t } = useTranslation("terminal")
  const counts = countByStatus(documents)
  const segments = [
    { key: "ready", count: counts.ready, bar: "bg-ok", text: "text-ok", label: t("ragReady") },
    { key: "pending", count: counts.pending, bar: "bg-warn", text: "text-warn", label: t("ragPending") },
    { key: "failed", count: counts.failed, bar: "bg-danger", text: "text-danger", label: t("ragFailed") },
  ].filter((segment) => segment.count > 0)

  return (
    <div className="mb-3 space-y-2">
      <div className="flex h-1 w-full gap-px overflow-hidden rounded-full" aria-hidden="true">
        {segments.map((segment) => (
          <span key={segment.key} className={segment.bar} style={{ flexGrow: segment.count, flexBasis: 0 }} />
        ))}
      </div>
      <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] font-semibold tracking-[1px] uppercase">
        {segments.map((segment) => (
          <li key={segment.key} className={`flex items-center gap-1.5 ${segment.text}`}>
            <span aria-hidden="true" className={`size-1.5 rounded-full ${segment.bar}`} />
            {segment.count} {segment.label}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** One small icon action at the end of a document row (archive / restore / delete). */
function RowAction({
  label,
  icon: Icon,
  onClick,
  isPending,
  tone,
}: {
  label: string
  icon: LucideIcon
  onClick: () => void
  isPending: boolean
  tone: "warn" | "danger" | "ok"
}) {
  const hover = {
    warn: "hover:bg-warn/10 hover:text-warn",
    danger: "hover:bg-danger/10 hover:text-danger",
    ok: "hover:bg-ok/10 hover:text-ok",
  }[tone]
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          disabled={isPending}
          onClick={onClick}
          aria-label={label}
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors disabled:opacity-50 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${hover}`}
        >
          {isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

function DocumentRow({
  doc,
  onOpen,
  actions,
}: {
  doc: { id: string; name: string; mimeType: string | null; ragStatus: string | null; pageCount: number | null }
  /** Opens the metadata drawer. Archived documents aren't in the snapshot, so they have none. */
  onOpen?: () => void
  actions: ReactNode
}) {
  const { t } = useTranslation("terminal")
  const size = documentSizeLabel(doc)
  const sizeLabel = size ? t(size.key, { n: size.n }) : null
  const Main = onOpen ? "button" : "div"
  return (
    <li className="group flex w-full items-center gap-1 transition-colors hover:bg-muted dark:hover:bg-overlay-hover">
      <Main
        {...(onOpen ? { type: "button" as const, onClick: onOpen } : {})}
        className="flex min-w-0 flex-1 items-center gap-2 px-3 py-3 text-left @3xs:gap-3"
      >
        <span
          aria-hidden="true"
          className={`hidden size-10 shrink-0 flex-col @3xs:flex items-center justify-center gap-0.5 rounded-lg border border-border bg-muted ${fileTypeColorClass(doc)}`}
        >
          {createElement(fileTypeIcon(doc), { className: "size-4" })}
          <span className="font-mono text-[8px] font-semibold leading-none tracking-[0.5px]">{fileExtensionLabel(doc)}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] text-foreground" title={doc.name}>
            {doc.name}
          </span>
          <span className="block font-mono text-[10px] font-semibold tracking-[1px] text-muted-foreground uppercase">
            {sizeLabel}
          </span>
        </span>
        <TerminalRagBadge status={doc.ragStatus} />
      </Main>
      <ViewDocumentButton docId={doc.id} />
      <span className="mr-2 flex shrink-0 items-center gap-0.5">{actions}</span>
    </li>
  )
}

export function EvidencePanel({
  snapshot,
  caseId,
}: {
  snapshot: CaseSnapshot
  caseId: string
}) {
  const { t } = useTranslation("terminal")
  // The timeline section's own Regenerate: the same pass as Case Strategy's (it updates both).
  const timelineRegen = usePaneRegenerate(caseId, "timeline")
  const [openDocumentId, setOpenDocumentId] = useState<string | null>(null)
  // Same rule as Workspace's DocumentFileCard: an active document can only be archived; delete
  // lives in the Archived view, so nothing leaves the case in one click.
  const [showArchived, setShowArchived] = useState(false)
  const [archivingDoc, setArchivingDoc] = useState<SnapshotDocument | null>(null)
  const [restoringDoc, setRestoringDoc] = useState<UserDocument | null>(null)
  const [deletingDoc, setDeletingDoc] = useState<UserDocument | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [folderModalOpen, setFolderModalOpen] = useState(false)
  const { upload, uploadFolder, isUploading, canUpload, limitNoticeBytes, dismissLimitNotice } = useCaseDocumentUpload(caseId)
  const { isDragOver, dragHandlers } = useFileDrop(upload, undefined)

  const archived = useArchivedCaseDocumentsQuery(caseId, showArchived)
  const archivedDocuments = archived.data ?? []
  const { mutate: archiveDocument, isPending: isArchiving, variables: archivingVars } = useArchiveCaseDocumentMutation()
  const { mutate: restoreDocument, isPending: isRestoring, variables: restoringVars } = useUnarchiveCaseDocumentMutation()
  const { mutate: deleteDocument, isPending: isDeleting, variables: deletingVars } = useDeleteCaseDocumentMutation()
  // Archive/restore/delete need edit access to the case (see useCanEditCase); without it the rows
  // keep only their read actions.
  const canEdit = useCanEditCase(caseId)

  const openDocument =
    snapshot.documents.find((doc) => doc.id === openDocumentId) ?? null
  const openMatrixItem = snapshot.evidence.matrix.find(
    (m) => m.documentId === openDocumentId
  )
  // Same categories Workspace's Studio panel shows as folders (DocumentFolderBrowser), rendered as
  // headed sections instead so every document, PENDING and FAILED included, stays in view.
  const documentGroups = groupByCategory(snapshot.documents)
  const hasCategories = documentGroups.some((group) => group.category !== null)
  // Categories start open; this holds the ones the lawyer has collapsed ("" = Uncategorized).
  const [collapsedCategories, setCollapsedCategories] = useState<Set<string>>(new Set())
  const toggleCategory = (key: string) =>
    setCollapsedCategories((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  return (
    <PanelBody gap="4">
      {/* No drop target while the Archived list is up — a dropped file would land in the active list unseen. */}
      <div {...(showArchived || !canUpload ? {} : dragHandlers)} className="relative rounded-lg">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          {showArchived ? (
            <button
              type="button"
              onClick={() => setShowArchived(false)}
              className={`flex min-w-0 items-center gap-1.5 rounded-md transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${labelTextClass}`}
            >
              <ArrowLeft className="size-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{t("backToActiveDocuments")}</span>
            </button>
          ) : (
            <div className="flex min-w-0 items-center gap-3">
              <p className={labelTextClass}>
                {t("documents")} · {snapshot.documents.length}
              </p>
              {/* Sits with the count, not the upload control — next to "Add evidence file" it read as an upload button.
                  Outlined chip + chevron so it reads as a control that opens a view, not a second count label. */}
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => setShowArchived(true)}
                    className={`flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-border bg-muted/40 pl-2 pr-1.5 transition-colors hover:border-foreground/25 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${labelTextClass}`}
                  >
                    <Archive className="size-3 shrink-0" aria-hidden="true" />
                    {t("archivedDocuments")}
                    <ChevronRight className="size-3 shrink-0" aria-hidden="true" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>{t("viewArchivedDocuments")}</TooltipContent>
              </Tooltip>
            </div>
          )}
          <div className="flex items-center gap-2">
            {showArchived ? (
              <p className={labelTextClass}>
                {t("archivedDocuments")}
                {archived.data ? ` · ${archivedDocuments.length}` : null}
              </p>
            ) : (
              <>
                {/* A hint, not a control — dropped in a narrow pane so the count and upload button keep their row. */}
                <p className={`hidden @xs:block ${labelTextClass}`}>{t("clickRowForMetadata")}</p>
                {canUpload && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        disabled={isUploading}
                        onClick={() => fileInputRef.current?.click()}
                        aria-label={t("addDocument")}
                        className="flex size-5 shrink-0 items-center justify-center rounded-full border border-brand-gold/30 bg-brand-gold/10 text-brand-gold transition-colors hover:border-brand-gold/50 hover:bg-brand-gold/15 disabled:cursor-wait disabled:opacity-60"
                      >
                        {isUploading ? (
                          <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                        ) : (
                          <Plus className="h-3 w-3" aria-hidden="true" />
                        )}
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>{t("dropToUpload")}</TooltipContent>
                  </Tooltip>
                )}
                {canUpload && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        disabled={isUploading}
                        onClick={() => setFolderModalOpen(true)}
                        aria-label={t("uploadFolder", { defaultValue: "Upload a folder" })}
                        className="flex size-5 shrink-0 items-center justify-center rounded-full border border-brand-gold/30 bg-brand-gold/10 text-brand-gold transition-colors hover:border-brand-gold/50 hover:bg-brand-gold/15 disabled:cursor-wait disabled:opacity-60"
                      >
                        <FolderUp className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>{t("uploadFolder", { defaultValue: "Upload a folder" })}</TooltipContent>
                  </Tooltip>
                )}
              </>
            )}
          </div>
        </div>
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
        <UploadLimitBanner totalBytes={limitNoticeBytes} onDismiss={dismissLimitNotice} className="mb-3" />
        <FolderUploadModal
          open={folderModalOpen}
          onClose={() => setFolderModalOpen(false)}
          destination={t("caseDocuments", { defaultValue: "the case's documents" })}
          onUpload={uploadFolder}
        />
        {showArchived ? (
          archived.isLoading ? (
            <div className="flex justify-center py-6">
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden="true" />
            </div>
          ) : archived.isError && !archived.data ? (
            <MutationError show />
          ) : archivedDocuments.length === 0 ? (
            <EmptyNote>
              {t("noArchivedDocuments")} {t("archivedDocumentsHint")}
            </EmptyNote>
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
              {archivedDocuments.map((doc) => (
                <DocumentRow
                  key={doc.id}
                  // UserDocument carries no page count, so these rows show no size label.
                  doc={{ ...doc, mimeType: doc.mimeType ?? null, pageCount: null }}
                  actions={
                    canEdit ? (
                      <>
                        <RowAction
                          label={t("restoreDocument", { documentName: doc.name })}
                          icon={ArchiveRestore}
                          tone="ok"
                          onClick={() => setRestoringDoc(doc)}
                          isPending={isRestoring && restoringVars?.documentId === doc.id}
                        />
                        <RowAction
                          label={t("removeDocument", { documentName: doc.name })}
                          icon={Trash2}
                          tone="danger"
                          onClick={() => setDeletingDoc(doc)}
                          isPending={isDeleting && deletingVars?.documentId === doc.id}
                        />
                      </>
                    ) : null
                  }
                />
              ))}
            </ul>
          )
        ) : snapshot.documents.length === 0 ? (
          <EmptyNote>{t("noDocuments")}</EmptyNote>
        ) : (
          <>
            <StatusSummary documents={snapshot.documents} />
            <div className="space-y-3">
              {documentGroups.map((group, index) => {
                const key = group.category ?? ""
                const label = group.category ?? t("uncategorizedFolder")
                const isOpen = !hasCategories || !collapsedCategories.has(key)
                const listId = `evidence-category-${index}`
                return (
                  <section key={key} aria-label={label}>
                    {/* A case with no categorised documents stays one plain list — an
                     * "Uncategorized" header over everything would add nothing. */}
                    {hasCategories ? (
                      <button
                        type="button"
                        onClick={() => toggleCategory(key)}
                        aria-expanded={isOpen}
                        aria-controls={listId}
                        className={`mb-1.5 flex w-full items-center gap-1.5 rounded-md py-1 text-left transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${labelTextClass}`}
                      >
                        <ChevronDown
                          className={`size-3 shrink-0 transition-transform ${isOpen ? "" : "-rotate-90"}`}
                          aria-hidden="true"
                        />
                        <Folder className="size-3 shrink-0" aria-hidden="true" />
                        <span className="truncate" title={group.category ?? undefined}>
                          {label}
                        </span>
                        <span className="shrink-0">· {group.docs.length}</span>
                      </button>
                    ) : null}
                    {isOpen ? (
                      <ul id={listId} className="divide-y divide-border overflow-hidden rounded-xl border border-border">
                        {group.docs.map((doc) => (
                          <DocumentRow
                            key={doc.id}
                            doc={doc}
                            onOpen={() => setOpenDocumentId(doc.id)}
                            actions={
                              canEdit ? (
                                <RowAction
                                  label={t("archiveDocument", { documentName: doc.name })}
                                  icon={Archive}
                                  tone="warn"
                                  onClick={() => setArchivingDoc(doc)}
                                  isPending={isArchiving && archivingVars?.documentId === doc.id}
                                />
                              ) : null
                            }
                          />
                        ))}
                      </ul>
                    ) : null}
                  </section>
                )
              })}
            </div>
          </>
        )}
        {!showArchived && isDragOver && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-lg bg-card/90">
            <span className="text-sm font-semibold text-primary">{t("dropToUpload")}</span>
          </div>
        )}
      </div>

      <div className="border-t border-border pt-4">
        <CaseTimelineView
          caseId={caseId}
          fill={false}
          title={<p className={labelTextClass}>{t("timeline")}</p>}
          titleAction={<RegenerateButton regen={timelineRegen} hint={t("regenerateTimelineHint")} />}
          hideGenerateButton
        />
      </div>

      {/* Moved here from the retired Contradictions pane, so a false conflict can still be dismissed. */}
      <div className="border-t border-border pt-4">
        <EvidenceContradictions caseId={caseId} />
      </div>

      {/* Beside Contradictions: two documents disagreeing vs. the record saying nothing at all. */}
      <div className="border-t border-border pt-4">
        <EvidenceMissing caseId={caseId} items={snapshot.missingEvidence ?? []} />
      </div>

      <EvidenceDetailDrawer
        open={!!openDocumentId}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setOpenDocumentId(null)
        }}
        caseId={caseId}
        document={openDocument}
        matrixItem={openMatrixItem}
        witnesses={snapshot.witnesses}
      />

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
      {restoringDoc && (
        <RestoreDocumentModal
          key={restoringDoc.id}
          doc={restoringDoc}
          isRestoring={isRestoring && restoringVars?.documentId === restoringDoc.id}
          onConfirm={() => {
            restoreDocument({ documentId: restoringDoc.id, caseId })
            setRestoringDoc(null)
          }}
          onClose={() => setRestoringDoc(null)}
        />
      )}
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
    </PanelBody>
  )
}
