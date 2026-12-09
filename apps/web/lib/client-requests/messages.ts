import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { apiFetch } from "@/lib/fetch"
import { clientRequestKeys } from "@/lib/query-keys"
import type { EngagementMessage, EngagementThreadPage } from "@/lib/client-handoff"
import { activeWorkspaceId, useAuthStore } from "@/lib/store/auth.store"
import { isCurrentConversationSession, type ConversationScope } from "./case-conversation"

// The lawyer's thread with the client (ilovelawyer-api#517): from joining the request (phase 5b), and
// still readable once their claim ends or the engagement closes. New client messages arrive as
// engagement:message on the shared socket, which refetches this query (socket.ts). A thread is
// short, so it's read whole.

const THREAD_LIMIT = 200
const messageKey = (requestId: string, userId?: string, workspaceId?: string | null) =>
  [...clientRequestKeys.messages(requestId), userId, workspaceId] as const

function useMessageKey(requestId: string, scope?: ConversationScope) {
  const userId = useAuthStore(state => state.user?.id)
  const workspaceId = useAuthStore(activeWorkspaceId)
  const key = messageKey(requestId, userId, workspaceId)
  return scope ? [...key, scope] as const : key
}

function messagePath(requestId: string, scope?: ConversationScope, action = "", limit?: number) {
  const params = new URLSearchParams()
  if (limit) params.set("limit", String(limit))
  if (scope) {
    params.set("claimId", scope.claimId)
    params.set("caseId", scope.caseId)
  }
  return `/api/client-requests/${encodeURIComponent(requestId)}/messages${action}${params.size ? `?${params}` : ""}`
}

// Keep the captured destination through token refresh. A session switch cancels any retry.
async function writeMessage<T>(path: string, scope?: ConversationScope, body?: string) {
  const options = { method: "POST", body: body === undefined ? undefined : JSON.stringify({ body }) }
  if (!scope) return apiFetch<T>(path, options)
  if (!isCurrentConversationSession(scope)) throw new Error("Conversation session changed")
  const controller = new AbortController()
  const unsubscribe = useAuthStore.subscribe(() => {
    if (!isCurrentConversationSession(scope)) controller.abort()
  })
  try {
    return await apiFetch<T>(path, { ...options, signal: controller.signal })
  } finally {
    unsubscribe()
  }
}

export function useEngagementMessagesQuery(requestId: string, enabled = true, watchEvidence = false, scope?: ConversationScope) {
  const key = useMessageKey(requestId, scope)
  return useQuery({
    queryKey: key,
    ...(scope && { staleTime: 0, gcTime: 0 }),
    queryFn: ({ signal }) => apiFetch<EngagementThreadPage>(messagePath(requestId, scope, "", THREAD_LIMIT), { signal }),
    refetchInterval: query => watchEvidence && query.state.data?.data.some(message => message.attachment?.availability === "available")
      ? 5000
      : false,
    enabled,
  })
}

export function usePostEngagementMessageMutation(requestId: string, scope?: ConversationScope) {
  const queryClient = useQueryClient()
  return useMutation({
    ...(scope && { networkMode: "always" as const }),
    mutationFn: (body: string) =>
      writeMessage<EngagementMessage>(messagePath(requestId, scope), scope, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: clientRequestKeys.messages(requestId) }),
  })
}

/** The client's messages up to now stop counting as unread. */
export function useMarkEngagementMessagesReadMutation(requestId: string, scope?: ConversationScope) {
  const queryClient = useQueryClient()
  const key = useMessageKey(requestId, scope)
  return useMutation({
    ...(scope && { networkMode: "always" as const }),
    mutationFn: () => writeMessage<void>(messagePath(requestId, scope, "/read"), scope),
    onSuccess: () => {
      queryClient.setQueryData<EngagementThreadPage>(key, (page) => (page ? { ...page, unread: 0 } : page))
      if (scope) {
        // The request page may resolve a newer claim. Let the server recompute its badge.
        return queryClient.invalidateQueries({
          queryKey: messageKey(requestId, scope.session.userId, scope.session.workspaceId),
          exact: true,
        })
      }
    },
  })
}
