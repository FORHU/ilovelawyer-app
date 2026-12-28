import { useQuery } from "@tanstack/react-query"
import { useShallow } from "zustand/react/shallow"
import { shallow } from "zustand/shallow"
import { isFeatureEnabled } from "@/config/tenant-codes/capabilities"
import { apiFetch, isNotFoundError } from "@/lib/fetch"
import { clientRequestKeys } from "@/lib/query-keys"
import { activeWorkspaceId, useAuthStore } from "@/lib/store/auth.store"

function conversationSession(state: ReturnType<typeof useAuthStore.getState>) {
  return {
    userId: state.accessToken ? state.user?.id : undefined,
    tenant: state.organization?.tenantCode,
    organizationId: state.organization?.id,
    workspace: state.workspace,
    workspaceId: activeWorkspaceId(state),
  }
}

export type ConversationScope = {
  caseId: string
  claimId: string
  session: ReturnType<typeof conversationSession>
}

export function isCurrentConversationSession(scope: ConversationScope) {
  return shallow(scope.session, conversationSession(useAuthStore.getState()))
}

interface CaseConversation {
  requestId: string
  claimId: string
  clientName: string
  closed: boolean
  ended: boolean
}

/** `linked`: the case was opened from a client's case (`copiedFromCaseId` set). A case the
 * lawyer made has no client, so there is nothing to ask for (FORHU/ilovelawyer-app#1211). */
export function useCaseConversation(caseId: string, desktop: boolean, linked: boolean) {
  const session = useAuthStore(useShallow(conversationSession))
  const enabled = desktop && linked && !!session.userId && session.workspace !== "shared" && isFeatureEnabled(session.tenant, "clientRequests")
  const query = useQuery({
    queryKey: [...clientRequestKeys.all, "case-conversation", caseId, session],
    enabled,
    staleTime: 0,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      try {
        // The API answers null when the case has no client; older builds answer 404.
        return await apiFetch<CaseConversation | null>(`/api/my-cases/${encodeURIComponent(caseId)}/client-conversation`, { signal })
      } catch (error) {
        if (isNotFoundError(error)) return null
        throw error
      }
    },
  })
  const conversation = enabled && query.isSuccess ? query.data : null
  return conversation && { ...conversation, scope: { caseId, claimId: conversation.claimId, session } }
}
