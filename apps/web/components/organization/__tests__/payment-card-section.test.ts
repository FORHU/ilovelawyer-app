import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { PaymentCardSection } from "../payment-card-section"

const mocks = vi.hoisted(() => ({
  cardQuery: vi.fn(() => ({ data: { brand: "visa", last4: "4242", expMonth: 4, expYear: 2030 }, isLoading: false, isError: false })),
  modal: vi.fn(() => null),
}))
vi.mock("@/lib/organizations/billing", () => ({ useOrganizationCardQuery: mocks.cardQuery }))
vi.mock("@/components/client-requests/add-card-modal", () => ({ AddCardModal: mocks.modal }))
vi.mock("@/lib/store/auth.store", () => ({ OWN_WORKSPACE_ID: "own" }))
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string, options?: Record<string, unknown>) => (options ? `${key} ${Object.values(options).join(" ")}` : key) }),
}))

describe("PaymentCardSection", () => {
  beforeEach(() => vi.clearAllMocks())

  it("shows Coming soon, with nothing to click and no card request", () => {
    const html = renderToStaticMarkup(createElement(PaymentCardSection, { organizationId: "own", comingSoon: true }))
    expect(html).toContain("billing.card.heading")
    expect(html).toContain("billing.card.subheadingSolo")
    expect(html).toContain("userMenu.comingSoon")
    expect(html).toContain('aria-disabled="true"')
    expect(html).not.toContain("<button")
    expect(html).not.toContain("4242")
    expect(mocks.cardQuery).not.toHaveBeenCalled()
    expect(mocks.modal).not.toHaveBeenCalled()
  })

  it("is unchanged for an organization", () => {
    const html = renderToStaticMarkup(createElement(PaymentCardSection, { organizationId: "org-1" }))
    expect(html).toContain("4242")
    expect(html).toContain("billing.card.change")
    expect(mocks.cardQuery).toHaveBeenCalledWith("org-1")
  })
})
