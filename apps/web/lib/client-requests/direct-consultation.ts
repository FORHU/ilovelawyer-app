import type { ClientRequestForLawyer, Engagement } from "./types"

export function isDirectConsultation(request: Pick<ClientRequestForLawyer, "workflow">) {
  return request.workflow === "DIRECT" || request.workflow === "KR_DIRECT"
}

export function directConsultationStage(request: Pick<ClientRequestForLawyer, "claim" | "status">, now = Date.now()) {
  const mine = request.claim?.byMe === true
  if (mine && request.claim?.outcome === "ENGAGED") {
    if (request.status === "ENGAGED") return "approved"
    if (request.status === "CLOSED") return "closed"
  }
  if (!request.claim) return request.status === "ROUTED" ? "open" : "ended"
  // The detail API presents a held ROUTED request to its lawyer as CLAIMED.
  if ((request.status !== "CLAIMED" && request.status !== "ROUTED") || request.claim.outcome != null) return "ended"
  const expires = request.claim.claimExpiresAt
  return mine && (!expires || Date.parse(expires) > now) ? "review" : "ended"
}

// Approve and release share these: release can only meet the expiry and status ones, which fit both.
const REVIEW_ERRORS: Record<string, string> = {
  CLAIM_EXPIRED: "direct.errors.expired",
  DIRECT_ONLY: "direct.errors.directOnly",
  HAS_OPEN_QUOTE: "direct.errors.openQuote",
  CONSENT_REQUIRED: "direct.errors.consentRequired",
  CASE_ALREADY_ENGAGED: "direct.errors.alreadyEngaged",
  INVALID_REQUEST_STATUS: "direct.errors.status",
}

export function isConsultationScopeStale(error: unknown) {
  return (error as { code?: string } | null)?.code === "CONSULTATION_SCOPE_STALE"
}

/** The message key for a failed approve or release: the API's reason when it gave one (#1075). */
export function directReviewErrorKey(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code
  return (typeof code === "string" && REVIEW_ERRORS[code]) || "direct.error"
}

/** The client's case, and any manually copied historical case, have different ownership. */
export function directMatterTarget(engagement: Engagement | null, currentOrganizationId?: string) {
  const id = engagement?.lawyerCaseId
  if (!id || engagement.lawyerCaseOrganizationId === undefined) return null
  const org = engagement.lawyerCaseOrganizationId
  if (org !== null && org !== currentOrganizationId) return null
  return { href: `/homepage/case-portfolio/${encodeURIComponent(id)}`, workspace: org === null ? "portfolio" as const : "organization" as const }
}
