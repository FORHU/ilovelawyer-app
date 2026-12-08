import { apiFetch } from "@/lib/fetch"
import type { CloseOutcome, Money, PassReason, QuoteType, ReleaseReason } from "@/lib/client-handoff"
import type { ClientRequestForLawyer, ClientRequestInboxView, ClientRequestListResponse, IntakePackageForLawyer } from "./types"

export interface QuotationInput {
  type: QuoteType
  amount: Money
  message: string
  expiresAt: string
}

// REST calls for the Client Requests inbox and a held request (ilovelawyer-api#511/#512),
// mounted at /api/client-requests. The hooks in inbox.ts and detail.ts wrap these in React Query.

export function listClientRequests(view: ClientRequestInboxView, page: number, limit: number) {
  return apiFetch<ClientRequestListResponse>(`/api/client-requests?view=${view}&page=${page}&limit=${limit}`)
}

export function getClientRequest(id: string) {
  return apiFetch<ClientRequestForLawyer>(`/api/client-requests/${id}`)
}

export function getRequestParties(id: string) {
  return apiFetch<{ parties: { name: string; role?: string }[] }>(`/api/client-requests/${id}/parties`)
}

export function approveClientRequest(id: string, expectedGenerationId?: string) {
  return apiFetch<ClientRequestForLawyer>(`/api/client-requests/${id}/approve`, {
    method: "POST",
    body: JSON.stringify({ noConflict: true, expectedGenerationId }),
  })
}

export function releaseConflictedRequest(id: string) {
  return apiFetch<unknown>(`/api/client-requests/${id}/release`, {
    method: "POST",
    body: JSON.stringify({ reason: "CONFLICT" }),
  })
}

export function claimClientRequest(id: string) {
  return apiFetch<ClientRequestForLawyer>(`/api/client-requests/${id}/claim`, { method: "POST" })
}

/** What a lawyer says when passing: both optional, and read by ilovelawyer staff only. */
export interface PassInput {
  reason?: PassReason
  note?: string
}

export function passClientRequest(id: string, input: PassInput = {}) {
  const said = Object.keys(input).length > 0
  return apiFetch<void>(`/api/client-requests/${id}/pass`, { method: "POST", ...(said ? { body: JSON.stringify(input) } : {}) })
}

/** The client's full intake (ADR 0018 in the API repo): the case, the transcript, the documents
 * and the live CaseIntake. Only once ENGAGED, for the lawyer that engagement is for; every read
 * is audited on the API side (client_request.intake_package_viewed). */
export function getIntakePackage(id: string) {
  return apiFetch<IntakePackageForLawyer>(`/api/client-requests/${id}/intake-package`)
}

/** Drafts and sends the quotation in one step. `amount` is what the client pays; ilovelawyer's
 * platform fee is deducted from it and the lawyer receives the rest. `expiresAt` (ISO) is the
 * lawyer's: the client accepts and pays before it. */
export function quoteClientRequest(id: string, input: QuotationInput) {
  return apiFetch<ClientRequestForLawyer>(`/api/client-requests/${id}/quote`, { method: "POST", body: JSON.stringify(input) })
}

/** Takes back a sent quotation before the client accepts it. The lawyer's claim ends, as releasing does. */
export function withdrawClientRequestQuotation(id: string) {
  return apiFetch<ClientRequestForLawyer>(`/api/client-requests/${id}/quotation/withdraw`, { method: "POST" })
}

/** Closing the engagement. A paid one needs an outcome: WORK_FINISHED, or CANT_CONTINUE (a Lawyer
 * Exit) with the reason and whether any work was done; with work done, what's claimed for it (at most
 * the lawyer's share) and a short explanation. */
export interface CloseInput {
  outcome?: CloseOutcome
  note?: string
  reason?: ReleaseReason
  workDone?: boolean
  claimed?: Money
  claimNote?: string
}

export function closeClientRequest(id: string, input: CloseInput = {}) {
  return apiFetch<ClientRequestForLawyer>(`/api/client-requests/${id}/close`, { method: "POST", body: JSON.stringify(input) })
}

/** After the per-case fee's card was declined and the organization updated it — CONFIRMED only. */
export function retryClientRequestCharge(id: string) {
  return apiFetch<ClientRequestForLawyer>(`/api/client-requests/${id}/charge/retry`, { method: "POST" })
}

/** Copies the engaged client's case into the lawyer's own workspace (queued). */
export function copyClientRequestCase(id: string) {
  return apiFetch<{ caseCopyId: string; status: "PENDING" | "DONE" | "FAILED" }>(`/api/client-requests/${id}/copy`, { method: "POST" })
}
