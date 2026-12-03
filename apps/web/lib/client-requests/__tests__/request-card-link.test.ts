import { createElement, type ReactNode } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { RequestCard } from "@/components/client-requests/request-card"
import type { ClientRequestForLawyer } from "../types"

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children?: ReactNode }) => createElement("a", { href, ...rest }, children),
}))
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }))

const money = { amountMinor: 0, currency: "GBP" } as const
const request: ClientRequestForLawyer = {
  id: "request-a", status: "ROUTED", claim: null, engagement: null, askedForYou: true, onlyForYou: true,
  brief: { summary: "Dismissed after raising a grievance.", caseAreas: ["Employment"], ukJurisdiction: "England and Wales", urgency: "ROUTINE",
    knownDeadline: null, clientNote: "", generatedAt: "2026-01-01", intake: null },
  routedAt: "2026-12-03T09:00:00Z", routingExpiresAt: new Date(Date.now() + 3_600_000).toISOString(), assignedTo: null, quote: null, quotation: null, charge: null,
  quoteTerms: { platformFeeBps: 0, minPlatformFee: money }, perCaseFee: money,
} as ClientRequestForLawyer

const inboxCard = (href?: string) =>
  renderToStaticMarkup(createElement(RequestCard, { request, href, onPass: () => {}, onAccept: () => {} }))

// #1054: a lawyer tapping a request in the inbox (on a phone, the card is all there is) opened nothing.
describe("an inbox request card", () => {
  it("opens the request when tapped, as a link over the whole card", () => {
    const card = inboxCard("/homepage/client-requests/request-a")
    expect(card).toContain('href="/homepage/client-requests/request-a"')
    expect(card).toContain('aria-label="card.view"')
    expect(card).toMatch(/<a [^>]*class="absolute inset-0/)
  })

  it("keeps Pass and Accept above the link, so tapping them doesn't also open it", () => {
    const card = inboxCard("/homepage/client-requests/request-a")
    expect(card).toMatch(/<div class="flex shrink-0 items-center gap-2 relative z-10">.*card\.pass.*card\.accept/s)
  })

  it("is no link without somewhere to go (Mine and History wrap the card in their own)", () => {
    const card = inboxCard()
    expect(card).not.toContain("<a ")
    expect(card).toContain("card.accept")
  })
})
