import i18next from "i18next"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { caseKeys, chatKeys } from "@/lib/query-keys"
import { runTrackedUpload, uploadFilesInChunks, type BulkUploadResult } from "@/lib/cases/mutations"
import { createFolderTree, folderKeys, type FolderOwner } from "@/lib/folders/queries"
import { terminalKeys } from "@/lib/terminal/mutations"
import { topLevelFolder, type CollectedUpload } from "@/lib/uploads/collect-entries"

/** "Evidence", or "3 folders" when several were picked or dropped at once. */
export function folderUploadLabel(collected: CollectedUpload): string {
  const tops = new Set(collected.directories.map((d) => d.split("/")[0]))
  if (tops.size === 1) return [...tops][0]!
  return tops.size
    ? i18next.t("uploads.folderCount", { ns: "common", count: tops.size })
    : i18next.t("uploads.fileCount", { ns: "common", count: collected.files.length })
}

/**
 * Uploads a picked or dropped folder (Drive's "Folder upload"): creates its whole tree under
 * `parentId` (null = the top level) with the uploaded folders' original names — never merged into
 * a same-name folder — then uploads every file into its folder. Files in a folder carry the
 * top-level folder's name as their category, so the AI doesn't re-file them (decided 2026-12-04);
 * loose files dropped alongside land in `parentId` itself. Shows in the upload panel.
 */
export function useUploadFolderMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      collected,
      parentId,
      ...owner
    }: { collected: CollectedUpload; parentId: string | null } & FolderOwner): Promise<BulkUploadResult> => {
      const { folders } = collected.directories.length
        ? await createFolderTree(owner, parentId, collected.directories)
        : { folders: {} as Record<string, string> }
      if (!collected.files.length) return { confirmed: [], failed: [], succeededFiles: [] }

      const dirOf = new Map(collected.files.map(({ file, dir }) => [file, dir]))
      return runTrackedUpload({
        label: folderUploadLabel(collected),
        isFolder: true,
        files: collected.files.map(({ file }) => file),
        run: (files, hooks) =>
          uploadFilesInChunks({
            files,
            caseId: owner.caseId,
            consultationId: owner.consultationId,
            perFile: (file) => {
              const dir = dirOf.get(file) ?? ""
              return dir ? { folderId: folders[dir], category: topLevelFolder(dir) } : { folderId: parentId }
            },
            ...hooks,
          }),
      })
    },
    onSettled: (_result, _error, { caseId, consultationId }) => {
      queryClient.invalidateQueries({ queryKey: folderKeys.all })
      if (caseId) {
        queryClient.invalidateQueries({ queryKey: caseKeys.timeline(caseId) })
        queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })
      }
      if (consultationId) queryClient.invalidateQueries({ queryKey: chatKeys.documents(consultationId) })
    },
  })
}
