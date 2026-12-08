import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { isNotFoundError } from "@/lib/fetch"
import { clientRequestKeys } from "@/lib/query-keys"
import type { ClientRequestForLawyer } from "./types"
import { isConsultationScopeStale } from "./direct-consultation"
import {
  approveClientRequest,
  closeClientRequest,
  getRequestParties,
  releaseConflictedRequest,
  copyClientRequestCase,
  getClientRequest,
  getIntakePackage,
  quoteClientRequest,
  retryClientRequestCharge,
  withdrawClientRequestQuotation,
  type CloseInput,
  type QuotationInput,
} from "./api"

// The claimed-request detail page (#877): the brief, the quote form, and — once engaged — closing. Claim and pass live in inbox.ts since both the
// inbox list and this page call them.

export function useClientRequestQuery(id: string, enabled = true) {
  return useQuery({
    queryKey: clientRequestKeys.detail(id),
    queryFn: () => getClientRequest(id),
    enabled,
    // A request that's gone (the client deleted the case, or it left the lawyer's inbox) stays gone:
    // retrying would only delay saying so.
    retry: (failures, error) => !isNotFoundError(error) && failures < 1,
  })
}

/** The engaged lawyer's full read of the client's intake, transcript and documents (ADR 0018).
 * Only enabled once ENGAGED — the API 404s/409s otherwise, and every successful read is audited. */
export function useIntakePackageQuery(id: string, enabled: boolean) {
  return useQuery({
    queryKey: clientRequestKeys.intakePackage(id),
    queryFn: () => getIntakePackage(id),
    enabled,
  })
}

function invalidateRequest(
  queryClient: ReturnType<typeof useQueryClient>,
  id: string
) {
  // Conflict names are read separately for each held review generation.
  queryClient.invalidateQueries({
    queryKey: clientRequestKeys.detail(id),
    predicate: (query) => query.queryKey.at(-1) !== "parties",
  })
  queryClient.invalidateQueries({ queryKey: clientRequestKeys.lists() })
}

/** Names are just for a held conflict check. Discard them when its component unmounts. */
export function useRequestPartiesQuery(id: string, generationId?: string) {
  return useQuery({
    queryKey: [...clientRequestKeys.detail(id), generationId, "parties"],
    queryFn: () => getRequestParties(id),
    retry: false,
    refetchOnWindowFocus: false,
    gcTime: 0,
  })
}

export function useDirectReviewMutation(id: string) {
  const queryClient = useQueryClient()
  type ReviewAction = { outcome: "approve"; expectedGenerationId?: string } | { outcome: "conflict" }
  return useMutation({
    mutationFn: async (action: ReviewAction) => {
      if (action.outcome === "approve") return approveClientRequest(id, action.expectedGenerationId)
      await releaseConflictedRequest(id)
    },
    onSuccess: (request, action) => {
      if (request && action.outcome === "approve" && action.expectedGenerationId) {
        queryClient.setQueryData<ClientRequestForLawyer>(clientRequestKeys.detail(id), (current) =>
          current ? request : undefined)
      }
    },
    onError: (error, action) => {
      if (action.outcome !== "approve" || !action.expectedGenerationId || !isConsultationScopeStale(error)) return
      queryClient.setQueryData<ClientRequestForLawyer>(clientRequestKeys.detail(id), (request) => {
        const state = request?.approvalConsentState
        if (!request || !state || state.generationId !== action.expectedGenerationId) return request
        return { ...request, approvalConsented: false, approvalConsentState: { ...state, status: "STALE" } }
      })
    },
    onSettled: () => invalidateRequest(queryClient, id),
  })
}

export function useQuoteClientRequestMutation(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: QuotationInput) => quoteClientRequest(id, input),
    onSuccess: () => invalidateRequest(queryClient, id),
  })
}

export function useWithdrawQuotationMutation(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => withdrawClientRequestQuotation(id),
    onSuccess: () => invalidateRequest(queryClient, id),
  })
}

export function useCloseClientRequestMutation(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CloseInput = {}) => closeClientRequest(id, input),
    onSuccess: () => invalidateRequest(queryClient, id),
  })
}

export function useRetryClientRequestChargeMutation(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => retryClientRequestCharge(id),
    onSuccess: () => invalidateRequest(queryClient, id),
  })
}

export function useCopyClientRequestCaseMutation(id: string) {
  return useMutation({ mutationFn: () => copyClientRequestCase(id) })
}
