import { useState } from "react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"
import { useUploadCaseDocumentsMutation } from "@/lib/cases/mutations"
import { useCanContributeToCase } from "@/lib/cases/permissions"
import { ALLOWED_FILE_TYPES_LABEL, checkUploadSelection } from "@/lib/cases/upload-batch"
import { useFreeStorageBytes } from "@/lib/storage/queries"
import { useUploadFolderMutation } from "@/lib/uploads/use-upload-folder"
import { type CollectedUpload } from "@/lib/uploads/collect-entries"

/** Uploads files to a case from a Terminal pane: drops unsupported files with a toast, rejects a
 * selection that doesn't fit in the lawyer's free storage whole (the pane shows UploadLimitBanner from
 * `limitNoticeBytes`), uploads the rest, and toasts every per-file failure the mutation collects
 * (presign / S3 / confirm) so a lawyer can tell a network blip apart from a file the backend
 * rejected. Shared by the Evidence and finding panes — uploads land in the case's one document
 * pool either way. */
export function useCaseDocumentUpload(caseId: string) {
  const { t } = useTranslation("terminal")
  const uploadDocuments = useUploadCaseDocumentsMutation()
  const uploadFolderMutation = useUploadFolderMutation()
  const freeStorageBytes = useFreeStorageBytes()
  // A view-only person on a confidential case can't upload (see useCanContributeToCase) — the panes
  // hide their upload controls on this.
  const canUpload = useCanContributeToCase(caseId)
  /** Total of the last selection rejected for not fitting in the free storage; null when none. */
  const [limitNoticeBytes, setLimitNoticeBytes] = useState<number | null>(null)

  const upload = (files: File[]) => {
    const { accepted, unsupported, exceedsFreeStorage, totalBytes } = checkUploadSelection(files, 0, freeStorageBytes)
    if (unsupported.length > 0) {
      toast.error(
        t("attachmentUnsupportedType", {
          defaultValue: `${unsupported.map((f) => f.name).join(", ")} — unsupported file type, wasn't added. Supported formats: ${ALLOWED_FILE_TYPES_LABEL}.`,
          fileNames: unsupported.map((f) => f.name).join(", "),
          formats: ALLOWED_FILE_TYPES_LABEL,
        }),
      )
    }
    setLimitNoticeBytes(exceedsFreeStorage ? totalBytes : null)
    if (accepted.length === 0) return

    uploadDocuments.mutate(
      { files: accepted, caseId },
      {
        onSuccess: (result) => {
          result.failed.forEach(({ file, reason }) => {
            toast.error(`${file.name} — ${reason}`)
          })
        },
      },
    )
  }

  /** A folder from the Upload folder modal: recreated at the case's top level with its original
   * names, unsupported files skipped. */
  const uploadFolder = (collected: CollectedUpload) => {
    const { accepted, unsupported, exceedsFreeStorage, totalBytes } = checkUploadSelection(collected.files.map((f) => f.file), 0, freeStorageBytes)
    if (unsupported.length > 0) {
      toast.warning(
        t("folderFilesSkipped", {
          defaultValue: `${unsupported.length} file(s) skipped — unsupported type. The rest are uploading.`,
          count: unsupported.length,
        }),
      )
    }
    setLimitNoticeBytes(exceedsFreeStorage ? totalBytes : null)
    if (exceedsFreeStorage) return
    const keep = new Set(accepted)
    uploadFolderMutation.mutate(
      { caseId, parentId: null, collected: { ...collected, files: collected.files.filter((f) => keep.has(f.file)) } },
      { onError: (err) => toast.error(err instanceof Error ? err.message : String(err)) },
    )
  }

  return {
    upload,
    uploadFolder,
    isUploading: uploadDocuments.isPending || uploadFolderMutation.isPending,
    canUpload,
    limitNoticeBytes,
    dismissLimitNotice: () => setLimitNoticeBytes(null),
  }
}
