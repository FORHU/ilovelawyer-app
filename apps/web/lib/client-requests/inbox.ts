import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { isNotFoundError } from "@/lib/fetch"
import { clientRequestKeys } from "@/lib/query-keys"
import { claimClientRequest, listClientRequests, passClientRequest, type PassInput } from "./api"
import type { ClientRequestForLawyer, ClientRequestInboxView, ClientRequestListResponse } from "./types"

export type { ClientRequestForLawyer, ClientRequestInboxView, ClientRequestListResponse }

const DEFAULT_LIMIT = 10

export function useClientRequestInboxQuery(view: ClientRequestInboxView, page = 1, limit = DEFAULT_LIMIT, enabled = true) {
  return useQuery({
    queryKey: clientRequestKeys.list(view, page, limit),
    queryFn: () => listClientRequests(view, page, limit),
    enabled,
    // Not verified yet, or no client requests for this account at all: asking again won't change
    // that, so the page says so straight away.
    retry: (failureCount, error) => !isNotVerifiedError(error) && !unavailableReason(error) && failureCount < 1,
  })
}

/** Cheap count for a view's tab or the nav badge — just its first page of one, read for its `total`. */
export function useClientRequestCountQuery(view: ClientRequestInboxView, enabled = true) {
  const query = useClientRequestInboxQuery(view, 1, 1, enabled)
  return query.data?.total ?? 0
}

export function useClientRequestInboxCountQuery(enabled: boolean) {
  return useClientRequestCountQuery("inbox", enabled)
}

export function useClaimClientRequestMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => claimClientRequest(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: clientRequestKeys.all }),
  })
}

export function usePassClientRequestMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...input }: { id: string } & PassInput) => passClientRequest(id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: clientRequestKeys.lists() }),
    // 404: it's already gone from this lawyer's inbox (passed in another tab, taken, or closed), so
    // the lists are refreshed and the out-of-date card drops out.
    onError: (err) => {
      if (isNotFoundError(err)) queryClient.invalidateQueries({ queryKey: clientRequestKeys.lists() })
    },
  })
}

/** An apiFetch rejection carrying LAWYER_NOT_VERIFIED (403): the lawyer's Lawyer Application isn't
 * verified yet (not sent, being checked, or rejected), so the API shows them no client requests. */
export function isNotVerifiedError(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: unknown }).code === "LAWYER_NOT_VERIFIED"
}

/** Why the API shows this account no client requests at all, when it isn't verification: not a lawyer
 * account (NOT_A_LAWYER), or a site where client requests aren't open (NOT_UK_TENANT). Null for any
 * other error, which the page offers to retry. */
export function unavailableReason(error: unknown): "NOT_A_LAWYER" | "NOT_UK_TENANT" | null {
  const code = typeof error === "object" && error !== null ? (error as { code?: unknown }).code : undefined
  return code === "NOT_A_LAWYER" || code === "NOT_UK_TENANT" ? code : null
}

/** An apiFetch rejection carrying CARD_REQUIRED (a charge, such as an AI budget top-up): no card
 * on the organization yet — the caller opens the add-card modal
 * (components/client-requests/add-card-modal.tsx) instead of showing it as a plain error. */
export function isCardRequiredError(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: unknown }).code === "CARD_REQUIRED"
}
