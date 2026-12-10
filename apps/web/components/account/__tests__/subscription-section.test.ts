import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { SubscriptionSection } from "../subscription-section"

const mocks = vi.hoisted(() => ({
  plans: vi.fn(),
  allowance: vi.fn(() => ({ data: { unlimitedUntil: null } })),
}))
vi.mock("@/lib/account/payment-plans", () => ({ usePaymentPlansQuery: mocks.plans }))
vi.mock("@/lib/account/ai-allowance", () => ({ useAccountAiAllowanceQuery: mocks.allowance }))
vi.mock("@/components/tenant-code-provider", () => ({ useTenantCodeHint: () => "UK" }))
vi.mock("@/lib/i18n/date-locale", () => ({ useDateLocale: () => "en-GB" }))
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }))

const PLAN = {
  code: "basic",
  name: "Basic",
  description: null,
  level: 0,
  price: { amountMinor: 2000, currency: "USD" },
  includedAllowanceUsd: 10,
  aiUsage: { amountMinor: 1000, currency: "USD" },
  caseLimit: 0,
  clientRequestLimit: 0,
}

describe("SubscriptionSection", () => {
  beforeEach(() => vi.clearAllMocks())

  it("shows the plan, price, renewal wording and a link to Plans when subscribed", () => {
    mocks.plans.mockReturnValue({
      data: { planTrialDays: 14, plans: [PLAN], currentPlanCode: "basic", subscribed: true, trialEndsAt: null, trialEnded: false, renewsAt: "2027-01-15T09:00:00.000Z", scheduledPlanCode: null },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    })

    const html = renderToStaticMarkup(createElement(SubscriptionSection))
    expect(html).toContain("Basic")
    expect(html).toContain("$20")
    expect(html).toContain("planChange.subtitle")
    expect(html).toContain('href="/homepage/plans"')
  })

  it("shows the trial end, not the plan or price, while on a free trial", () => {
    mocks.plans.mockReturnValue({
      data: { planTrialDays: 14, plans: [PLAN], currentPlanCode: "basic", subscribed: false, trialEndsAt: "2027-01-15T09:00:00.000Z", trialEnded: false, renewsAt: null, scheduledPlanCode: null },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    })

    const html = renderToStaticMarkup(createElement(SubscriptionSection))
    expect(html).toContain("plansPage.trialEndsOn")
    expect(html).not.toContain("Basic")
    expect(html).not.toContain("$20")
  })

  it("shows a retry state when the plans query errors", () => {
    mocks.plans.mockReturnValue({ data: undefined, isLoading: false, isError: true, refetch: vi.fn() })

    const html = renderToStaticMarkup(createElement(SubscriptionSection))
    expect(html).toContain("subscription.loadFailed")
  })
})
