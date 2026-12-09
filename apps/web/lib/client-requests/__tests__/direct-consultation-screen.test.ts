import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { DirectConsultation } from "@/components/client-requests/direct-consultation"
import { RequestCard } from "@/components/client-requests/request-card"
import type { ClientRequestForLawyer } from "../types"
import type { EngagementCompletion } from "@/lib/client-handoff"

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock("@/lib/store/auth.store", () => ({ useAuthStore: () => undefined }))
vi.mock("@/lib/organizations/mutations", () => ({ useSwitchWorkspace: () => vi.fn() }))
vi.mock("../inbox", () => ({ useClaimClientRequestMutation: () => ({}) }))
vi.mock("../detail", () => ({
  useCloseClientRequestMutation: () => ({}),
  useDirectReviewMutation: () => ({ isError: false }),
  useRequestPartiesQuery: () => ({ isSuccess: true, data: { parties: [] } }),
}))
vi.mock("@/lib/i18n/date-locale", () => ({ useDateLocale: () => "ko-KR" }))
vi.mock("@/components/client-requests/client-file", () => ({ ClientFile: () => "live-client-file" }))
vi.mock("@/components/client-requests/confirm-accept-modal", () => ({ ConfirmAcceptModal: () => null }))
vi.mock("@/components/client-requests/close-engagement-modal", () => ({ CloseEngagementModal: () => null }))
vi.mock("@/components/client-requests/engagement-messages", () => ({
  EngagementMessages: ({ requestId, clientName, closed }: { requestId: string; clientName: string; closed?: boolean }) =>
    `${requestId}/${clientName}/${closed ? "history" : "reply"}`,
}))

const claim = { byMe: true, claimedAt: "2026-01-01", claimExpiresAt: null, outcome: "ENGAGED" } as const
const engagement = {
  clientName: "Client A", caseId: "source", workspaceId: "client-space", copyCaseId: null,
  lawyerCaseId: "owned-case", lawyerCaseOrganizationId: null, engagedAt: "2026-01-01", closedAt: null, closedBy: null,
}
const money = { amountMinor: 0, currency: "GBP" } as const
const request: ClientRequestForLawyer = {
  id: "request-a", workflow: "KR_DIRECT", status: "ENGAGED", claim, engagement,
  brief: { summary: "Summary", caseAreas: [], ukJurisdiction: null, urgency: "ROUTINE",
    knownDeadline: null, clientNote: "", generatedAt: "2026-01-01", intake: null },
  routedAt: null, routingExpiresAt: null, assignedTo: null, quote: null, quotation: null, charge: null,
  quoteTerms: { platformFeeBps: 0, minPlatformFee: money }, perCaseFee: money,
}
const completion: EngagementCompletion = {
  requestedAt: null, autoClosesAt: null, confirmedBy: null, declinedAt: null, declineReason: null, note: null,
}
function render(changes: Partial<ClientRequestForLawyer> = {}) {
  return renderToStaticMarkup(createElement(DirectConsultation, { request: { ...request, ...changes }, onRefresh: vi.fn() }))
}

describe("accepted request cards", () => {
  it("keeps an own-lawyer engagement and a request with a summary visible together", () => {
    const cards = renderToStaticMarkup(createElement("section", null,
      createElement(RequestCard, { request: { ...request, workflow: "LEGACY", brief: null } }),
      createElement(RequestCard, { request }),
    ))
    expect(cards).toContain("noBrief")
    expect(cards).toContain("detail.status.ENGAGED")
    expect(cards).toContain("Summary")
  })
})

describe("Korean lawyer consultation screen", () => {
  it("waits for renewed KR consent and requires an unchecked conflict review for the valid generation", () => {
    const held = { status: "CLAIMED", claim: { ...claim, outcome: null }, engagement: null } as const
    const scope = { mode: "SCOPED_V1", status: "STALE", generationId: "generation-1" } as const
    const stale = render({ ...held, approvalConsented: true, approvalConsentState: scope })
    expect(stale).toContain("direct.waitingForUpdatedConsent")
    expect(stale).toContain(">direct.refresh</button>")
    expect(stale).not.toContain("direct.consent")
    expect(stale).not.toContain('type="checkbox"')
    expect(stale).toMatch(/<button\b[^>]*\bdisabled=""[^>]*>direct\.approve<\/button>/)
    const renewed = render({ ...held, approvalConsentState: { ...scope, status: "VALID", generationId: "generation-2" } })
    expect(renewed).not.toContain("direct.waitingForUpdatedConsent")
    expect(renewed).toContain('type="checkbox"')
    expect(renewed).not.toMatch(/<input\b[^>]*(?:disabled|checked)=""/)
    expect(renewed).toMatch(/<button\b[^>]*\bdisabled=""[^>]*>direct\.approve<\/button>/)
    expect(render({ ...held, workflow: "DIRECT", approvalConsented: false })).not.toContain("direct.waitingForConsent")
  })

  it("shows Accept and Decline in the inbox and keeps approval gated in conflict review", () => {
    const card = renderToStaticMarkup(createElement(RequestCard, {
      request: { ...request, status: "ROUTED", claim: null, engagement: null },
      onAccept: vi.fn(),
      onPass: vi.fn(),
    }))
    expect(card).toContain(">card.accept</button>")
    expect(card).toContain(">direct.decline</button>")
    const heldRequest = { status: "CLAIMED", claim: { ...claim, outcome: null }, engagement: null } as const
    const waiting = render({ ...heldRequest, approvalConsented: false })
    expect(waiting).toContain("direct.waitingForConsent")
    expect(waiting).not.toContain('type="checkbox"')
    expect(waiting).toMatch(/<button\b[^>]*aria-describedby="consent-wait-request-a"[^>]*>direct\.approve<\/button>/)
    expect(waiting).toMatch(/<button\b(?![^>]* disabled="")[^>]*>direct\.conflict<\/button>/)
    const consented = render({ ...heldRequest, approvalConsented: true })
    expect(consented).not.toContain("direct.waitingForConsent")
    expect(consented).toMatch(/<button\b[^>]*\bdisabled=""[^>]*>direct\.approve<\/button>/)
  })

  it("keeps an engaged request without a brief visible in Mine and opens its case from the detail screen", () => {
    const card = renderToStaticMarkup(createElement(RequestCard, { request: { ...request, brief: null } }))
    expect(card).toContain("noBrief")
    expect(card).toContain("direct.stages.approved")
    const detail = render({ brief: null })
    expect(detail).toContain("noBrief")
    expect(detail).toContain("direct.openMatter")
  })

  it("opens the active client’s thread, completion action, and lawyer-owned case from the approved request", () => {
    const html = render()
    expect(html).toContain("request-a/Client A/reply")
    expect(html).toContain("direct.finish")
    expect(html).toContain("direct.openMatter")
    expect(html).toContain("live-client-file")
  })

  it("shows pending confirmation and a client’s reason for declining on a fresh read", () => {
    const waiting = { ...completion, requestedAt: "2026-01-03" }
    expect(render({ engagement: { ...engagement, completion: waiting } })).toContain("detail.engaged.completion.waiting")
    const declined = { ...completion, declinedAt: "2026-01-04", declineReason: "Please check the last page" }
    const html = render({ engagement: { ...engagement, completion: declined } })
    expect(html).toContain(declined.declineReason)
    expect(html).toContain("direct.declinedHint")
    expect(html).toContain("direct.finish")
  })

  it("keeps the closed thread read-only and identifies who confirmed the result", () => {
    const html = render({ status: "CLOSED", engagement: { ...engagement, closedBy: "LAWYER",
      completion: { ...completion, requestedAt: "2026-01-03", confirmedBy: "CLIENT" } } })
    expect(html).toContain("direct.closed.confirmedByClient")
    expect(html).toContain("request-a/Client A/history")
    expect(html).toContain("direct.openMatter")
    expect(html).not.toContain("direct.finish")
    expect(html).not.toContain("live-client-file")
    expect(html).not.toContain("detail.engaged.completion.waiting")
  })

  it("keeps private history and completion controls out of other and unapproved requests", () => {
    for (const changes of [
      { status: "CLOSED", claim: { ...claim, byMe: false } },
      { status: "CLOSED", claim: { ...claim, outcome: "RELEASED" } },
      { status: "WITHDRAWN", claim },
    ] as const) {
      const html = render(changes)
      expect(html).not.toContain("request-a/Client A/")
      expect(html).not.toContain("direct.openMatter")
      expect(html).not.toContain("direct.finish")
    }
  })
})
