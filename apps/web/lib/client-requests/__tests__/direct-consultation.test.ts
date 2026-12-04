import { describe, expect, it } from "vitest"
import { directConsultationStage, directMatterTarget, directReviewErrorKey } from "../direct-consultation"
import type { ClaimSummary, Engagement } from "../types"

const held: ClaimSummary = {
  byMe: true,
  claimedAt: "2026-01-01T00:00:00Z",
  claimExpiresAt: "2026-01-02T00:00:00Z",
  outcome: null,
}
const now = Date.parse("2026-01-01T12:00:00Z")

describe("Korean direct consultation", () => {
  it("exposes conflict review only to the lawyer holding a live routed request", () => {
    expect(directConsultationStage({ status: "ROUTED", claim: null }, now)).toBe("open")
    expect(directConsultationStage({ status: "ROUTED", claim: held }, now)).toBe("review")
    expect(directConsultationStage({ status: "CLAIMED", claim: held }, now)).toBe("review")
    expect(directConsultationStage({ status: "CLAIMED", claim: null }, now)).toBe("ended")
    expect(directConsultationStage({ status: "CLAIMED", claim: { ...held, byMe: false } }, now)).toBe("ended")
    expect(directConsultationStage({ status: "ROUTED", claim: { ...held, byMe: false } }, now)).toBe("ended")
    expect(directConsultationStage({ status: "ROUTED", claim: held }, Date.parse(held.claimExpiresAt!))).toBe("ended")
    expect(directConsultationStage({ status: "ROUTED", claim: { ...held, outcome: "RELEASED" } }, now)).toBe("ended")
    expect(directConsultationStage({ status: "WITHDRAWN", claim: held }, now)).toBe("ended")
  })

  it("separates the engaged lawyer’s active request from their closed history", () => {
    const approved = { ...held, outcome: "ENGAGED" as const }
    expect(directConsultationStage({ status: "ENGAGED", claim: approved }, now)).toBe("approved")
    expect(directConsultationStage({ status: "ENGAGED", claim: { ...approved, byMe: false } }, now)).toBe("ended")
    expect(directConsultationStage({ status: "CLOSED", claim: approved }, now)).toBe("closed")
    expect(directConsultationStage({ status: "CLOSED", claim: { ...approved, byMe: false } }, now)).toBe("ended")
  })

  const engagement: Engagement = {
    caseId: "client-original", copyCaseId: "manual-copy", workspaceId: "client-workspace",
    clientName: "Client", engagedAt: "2026-01-01T00:00:00Z", closedAt: null, closedBy: null,
  }

  it("uses the assigned lawyer matter ID and its owning workspace after a fresh read", () => {
    const matter = { ...engagement, lawyerCaseId: "lawyer-matter", lawyerCaseOrganizationId: null }
    const href = "/homepage/case-portfolio/lawyer-matter"
    expect(directMatterTarget(matter, "law-firm")).toEqual({ href, workspace: "portfolio" })
    expect(directMatterTarget({ ...matter, lawyerCaseOrganizationId: "law-firm" }, "law-firm"))
      .toEqual({ href, workspace: "organization" })
    expect(directMatterTarget({ ...matter, lawyerCaseOrganizationId: "other-firm" }, "law-firm")).toBeNull()
  })

  it("never substitutes the client source or a legacy manual copy for a missing lawyer matter", () => {
    expect(directMatterTarget(null)).toBeNull()
    expect(directMatterTarget(engagement)).toBeNull()
    expect(directMatterTarget({ ...engagement, lawyerCaseId: "unscoped" })).toBeNull()
  })
})

describe("directReviewErrorKey (#1075)", () => {
  it("names the API's reason an approval was refused", () => {
    expect(directReviewErrorKey({ code: "CONSENT_REQUIRED" })).toBe("direct.errors.consentRequired")
    expect(directReviewErrorKey({ code: "CLAIM_EXPIRED" })).toBe("direct.errors.expired")
    expect(directReviewErrorKey({ code: "HAS_OPEN_QUOTE" })).toBe("direct.errors.openQuote")
    expect(directReviewErrorKey({ code: "CASE_ALREADY_ENGAGED" })).toBe("direct.errors.alreadyEngaged")
  })

  it("falls back to the general message for anything else", () => {
    expect(directReviewErrorKey({ code: "SOMETHING_NEW" })).toBe("direct.error")
    expect(directReviewErrorKey(new Error("offline"))).toBe("direct.error")
    expect(directReviewErrorKey(null)).toBe("direct.error")
  })
})
