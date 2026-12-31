import { useQuery, type QueryClient } from "@tanstack/react-query"
import type { EngagementMessage } from "@/lib/client-handoff"
import { apiFetch, isNotFoundError } from "@/lib/fetch"
import { activeWorkspaceId, useAuthStore } from "@/lib/store/auth.store"

export type StudioEvidence = NonNullable<EngagementMessage["attachment"]> & {
  requestId: string
  revisionId: string
  processingState?: "PENDING" | "PROCESSING" | "READY" | "FAILED"
}

/** `engaged: false` = the case has no engaged client, so there is nothing to poll for.
 * Older API builds answer 404 instead and leave the field out. */
type EvidencePage = { items: StudioEvidence[]; nextCursor: string | null; engaged?: boolean }
const evidenceKey = ["studio-evidence"] as const

// The event identifies the engagement, not the lawyer's matter, and may precede the
// first list response. Cancel that read too, so a pre-send snapshot cannot win.
export async function refreshStudioEvidence(client: QueryClient) {
  const active = { queryKey: evidenceKey, type: "active" as const }
  await client.cancelQueries(active)
  await client.invalidateQueries(active)
}

/** `linked`: the case was opened from a client's case (`copiedFromCaseId` set). A case the
 * lawyer made has no client files to list (FORHU/ilovelawyer-app#1211). */
export function useStudioEvidence(caseId: string, linked: boolean) {
  const userId = useAuthStore(state => state.accessToken ? state.user?.id : undefined)
  const workspace = useAuthStore(state => state.workspace)
  const organizationId = useAuthStore(activeWorkspaceId)
  const enabled = linked && !!userId && workspace !== "shared"
  const evidence = useQuery({
    queryKey: [...evidenceKey, caseId, userId, workspace, organizationId],
    queryFn: async ({ signal }) => {
      const rows = new Map<string, StudioEvidence>()
      const path = `/api/my-cases/${caseId}/studio-evidence?limit=25`
      let cursor: string | null = null
      try {
        do {
          const page: EvidencePage = await apiFetch(cursor ? `${path}&cursor=${encodeURIComponent(cursor)}` : path, { signal, cache: "no-store" })
          const auth = useAuthStore.getState()
          if (!auth.accessToken || auth.user?.id !== userId || auth.workspace !== workspace || activeWorkspaceId(auth) !== organizationId) {
            return { allowed: false, rows: [] }
          }
          if (page.engaged === false) return { allowed: false, rows: [] }
          for (const row of page.items) {
            if (row.availability === "available") rows.set(row.revisionId, row)
          }
          cursor = page.nextCursor
        } while (cursor)
      } catch (error) {
        if (isNotFoundError(error)) return { allowed: false, rows: [] }
        throw error
      }
      return { allowed: true, rows: Array.from(rows.values()) }
    },
    enabled,
    refetchInterval: query => query.state.data?.allowed === false && !query.state.error ? false : 5000,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  })
  return {
    rows: enabled && !evidence.isError ? evidence.data?.rows ?? [] : [],
    isLoading: evidence.isLoading,
    isError: enabled && evidence.isError,
    refetch: evidence.refetch,
  }
}
