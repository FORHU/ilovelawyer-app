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

export function useCaseConversation(caseId: string, desktop: boolean) {
  const session = useAuthStore(useShallow(conversationSession))
  const enabled = desktop && !!session.userId && session.workspace !== "shared" && isFeatureEnabled(session.tenant, "clientRequests")
  const query = useQuery({
    queryKey: [...clientRequestKeys.all, "case-conversation", caseId, session],
    enabled,
    staleTime: 0,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      try {
        return await apiFetch<CaseConversation>(`/api/my-cases/${encodeURIComponent(caseId)}/client-conversation`, { signal })
      } catch (error) {
        if (isNotFoundError(error)) return null
        throw error
      }
    },
  })
  const conversation = enabled && query.isSuccess ? query.data : null
  return conversation && { ...conversation, scope: { caseId, claimId: conversation.claimId, session } }
}
