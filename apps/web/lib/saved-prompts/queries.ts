import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { apiFetch } from "@/lib/fetch"

/** ilovelawyer-api saved-prompt.service.ts (PH lawyer features plan, feature 15). */
export type SavedPromptScope = "PERSONAL" | "FIRM"
export type SavedPromptUse = "CHAT" | "DRAFT"

export interface SavedPrompt {
  id: string
  scope: SavedPromptScope
  title: string
  body: string
  area: string | null
  use: SavedPromptUse
  templateKey: string | null
  author: { id: string; name: string | null }
  /** The caller may edit, share, unshare or archive it (its author, or a firm owner or admin). */
  canEdit: boolean
  archivedAt: string | null
  updatedAt: string
}

export const SAVED_PROMPT_BODY_MAX = 4000
export const SAVED_PROMPT_TITLE_MAX = 120

export const savedPromptKeys = {
  all: ["saved-prompts"] as const,
  list: (filter: { use?: SavedPromptUse; archived?: boolean }) => [...savedPromptKeys.all, filter] as const,
}

/** GET /api/saved-prompts: the caller's own prompts and their firm's (the active workspace's). */
export function useSavedPromptsQuery(filter: { use?: SavedPromptUse; archived?: boolean } = {}, enabled = true) {
  return useQuery({
    queryKey: savedPromptKeys.list(filter),
    queryFn: () => {
      const params = new URLSearchParams()
      if (filter.use) params.set("use", filter.use)
      if (filter.archived) params.set("archived", "true")
      const qs = params.toString()
      return apiFetch<SavedPrompt[]>(`/api/saved-prompts${qs ? `?${qs}` : ""}`)
    },
    enabled,
    staleTime: 30_000,
  })
}

function useInvalidate() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: savedPromptKeys.all })
}

export function useCreateSavedPrompt() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (input: { title: string; body: string; scope: SavedPromptScope; use?: SavedPromptUse }) =>
      apiFetch<SavedPrompt>("/api/saved-prompts", { method: "POST", body: JSON.stringify(input) }),
    onSuccess: () => void invalidate(),
  })
}

export function useUpdateSavedPrompt() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ id, ...input }: { id: string; title?: string; body?: string; scope?: SavedPromptScope }) =>
      apiFetch<SavedPrompt>(`/api/saved-prompts/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
    onSuccess: () => void invalidate(),
  })
}

export function useArchiveSavedPrompt() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (id: string) => apiFetch<SavedPrompt>(`/api/saved-prompts/${id}/archive`, { method: "POST" }),
    onSuccess: () => void invalidate(),
  })
}

/** Search across title and text, case-insensitive. */
export function filterSavedPrompts(prompts: SavedPrompt[], query: string): SavedPrompt[] {
  const q = query.trim().toLowerCase()
  if (!q) return prompts
  return prompts.filter((p) => p.title.toLowerCase().includes(q) || p.body.toLowerCase().includes(q))
}

/** A short title from a prompt's text, for the save form to start from. */
export function suggestedPromptTitle(body: string): string {
  const firstLine = body.trim().split("\n")[0] ?? ""
  return firstLine.length > 60 ? `${firstLine.slice(0, 57).trimEnd()}…` : firstLine
}

/**
 * Where saved prompts apply. Firm prompts belong to the firm workspace; a personal workspace and
 * "My work" have only the lawyer's own. A read-only share of someone else's case has neither.
 */
export function savedPromptsContext(state: {
  user: { id: string } | null
  organization: { isPersonal?: boolean } | null
  workspace: string
}): { enabled: boolean; canShare: boolean; userId?: string } {
  const enabled = !!state.user && state.workspace !== "shared"
  const canShare = enabled && state.workspace === "organization" && !!state.organization && !state.organization.isPersonal
  return { enabled, canShare, userId: state.user?.id }
}
