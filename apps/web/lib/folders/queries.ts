import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { apiFetch, apiFetchRaw } from "@/lib/fetch"
import { caseKeys } from "@/lib/query-keys"

/** A folder of case or consultation documents (ilovelawyer-api FolderSvc). Nested; duplicate
 * names are allowed, like Drive. `origin` AI marks the folder the AI files a category into. */
export interface FolderSummary {
  id: string
  name: string
  origin: "AI" | "USER" | "UPLOAD"
  parentId: string | null
  caseId: string | null
  consultationId: string | null
  status: "ACTIVE" | "ARCHIVED"
  createdAt: string
  /** Documents in this folder and every folder under it. */
  documentCount: number
  /** Their bytes. */
  totalBytes: number
}

export type FolderOwner = { caseId: string; consultationId?: undefined } | { consultationId: string; caseId?: undefined }

export const folderKeys = {
  all: ["folders"] as const,
  lists: () => [...folderKeys.all, "list"] as const,
  list: (owner: FolderOwner, parentId: string | null) =>
    [...folderKeys.lists(), owner.caseId ?? null, owner.consultationId ?? null, parentId ?? "root"] as const,
  path: (folderId: string) => [...folderKeys.all, "path", folderId] as const,
}

const ownerQuery = (owner: FolderOwner) =>
  owner.caseId ? `caseId=${encodeURIComponent(owner.caseId)}` : `consultationId=${encodeURIComponent(owner.consultationId!)}`

/** One level of folders (null = the top level), each with its subtree's file count and size. */
export function useFoldersQuery(owner: FolderOwner, parentId: string | null, enabled = true) {
  return useQuery({
    queryKey: folderKeys.list(owner, parentId),
    queryFn: () => apiFetch<FolderSummary[]>(`/api/folders?${ownerQuery(owner)}&parentId=${encodeURIComponent(parentId ?? "root")}`),
    enabled,
  })
}

/** The folder and its ancestors, top level first: the breadcrumb. */
export function useFolderPathQuery(folderId: string | null) {
  return useQuery({
    queryKey: folderKeys.path(folderId ?? ""),
    queryFn: () => apiFetch<{ id: string; name: string; parentId: string | null }[]>(`/api/folders/${folderId}/path`),
    enabled: !!folderId,
  })
}

/** Creates a whole uploaded tree under `parentId`; returns each path's folder id. Every folder is
 * new and keeps its uploaded name, even next to a same-name folder (no merging). */
export async function createFolderTree(owner: FolderOwner, parentId: string | null, paths: string[]) {
  return apiFetch<{ folders: Record<string, string> }>("/api/folders/tree", {
    method: "POST",
    body: JSON.stringify({ ...owner, parentId, paths }),
  })
}

function invalidateFolders(queryClient: ReturnType<typeof useQueryClient>, caseId?: string) {
  queryClient.invalidateQueries({ queryKey: folderKeys.all })
  if (caseId) {
    queryClient.invalidateQueries({ queryKey: caseKeys.timeline(caseId) })
    queryClient.invalidateQueries({ queryKey: caseKeys.archivedTimeline(caseId) })
  }
}

/** "New folder". */
export function useCreateFolderMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ owner, parentId, name }: { owner: FolderOwner; parentId: string | null; name: string }) =>
      apiFetch<FolderSummary>("/api/folders", { method: "POST", body: JSON.stringify({ ...owner, parentId, name }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: folderKeys.lists() }),
  })
}

/** Rename and/or move. */
export function useUpdateFolderMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ folderId, ...patch }: { folderId: string; caseId?: string; name?: string; parentId?: string | null }) =>
      apiFetch<FolderSummary>(`/api/folders/${folderId}`, {
        method: "PATCH",
        body: JSON.stringify({ ...(patch.name !== undefined ? { name: patch.name } : {}), ...(patch.parentId !== undefined ? { parentId: patch.parentId } : {}) }),
      }),
    onSuccess: (_data, { caseId }) => invalidateFolders(queryClient, caseId),
  })
}

/** Archives a folder, its subfolders and every document in them. */
export function useArchiveFolderMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ folderId }: { folderId: string; caseId?: string }) =>
      apiFetch<{ archivedFolders: number; failed: { id: string; error: string }[] }>(`/api/folders/${folderId}/archive`, { method: "POST" }),
    onSuccess: (_data, { caseId }) => invalidateFolders(queryClient, caseId),
  })
}

/** Deletes a folder, its subfolders and every document in them. */
export function useDeleteFolderMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ folderId }: { folderId: string; caseId?: string }) => {
      await apiFetchRaw(`/api/folders/${folderId}`, { method: "DELETE" })
    },
    onSuccess: (_data, { caseId }) => invalidateFolders(queryClient, caseId),
  })
}

/** Moves documents into a folder (null = the top level): POST /api/documents/move, up to 50 ids a
 * request. Documents a user can't edit come back in `failed`. */
export function useMoveDocumentsMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ ids, folderId }: { ids: string[]; folderId: string | null; caseId?: string }) => {
      const failed: { id: string; error: string }[] = []
      for (let i = 0; i < ids.length; i += 50) {
        const res = await apiFetch<{ succeeded: string[]; failed: { id: string; error: string }[] }>("/api/documents/move", {
          method: "POST",
          body: JSON.stringify({ ids: ids.slice(i, i + 50), folderId }),
        })
        failed.push(...res.failed)
      }
      return { failed }
    },
    onSuccess: (_data, { caseId }) => invalidateFolders(queryClient, caseId),
  })
}

/** The Archived view's folders: archived ones whose parent isn't archived, each with `folderIds`
 * (its whole subtree), since the archived files filed anywhere in it belong to that card. */
export function useArchivedFoldersQuery(owner: FolderOwner, enabled = true) {
  return useQuery({
    queryKey: [...folderKeys.all, "archived", owner.caseId ?? null, owner.consultationId ?? null] as const,
    queryFn: () => apiFetch<Array<FolderSummary & { folderIds: string[] }>>(`/api/folders/archived?${ownerQuery(owner)}`),
    enabled,
  })
}

/** Restores an archived folder, its subfolders and their files (and any archived folder above it). */
export function useUnarchiveFolderMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ folderId }: { folderId: string; caseId?: string }) =>
      apiFetch<{ restoredFolders: number; failed: { id: string; error: string }[] }>(`/api/folders/${folderId}/unarchive`, { method: "POST" }),
    onSuccess: (_data, { caseId }) => invalidateFolders(queryClient, caseId),
  })
}
