import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { SubscriptionSection } from "../subscription-section"

const mocks = vi.hoisted(() => ({
  plans: vi.fn(),
  allowance: vi.fn(() => ({ data: { unlimitedUntil: null }, isLoading: false })),
  tenantCode: vi.fn(() => "UK"),
  delayedLoading: vi.fn(() => false),
}))
vi.mock("@/lib/account/payment-plans", () => ({ usePaymentPlansQuery: mocks.plans }))
vi.mock("@/lib/account/ai-allowance", () => ({ useAccountAiAllowanceQuery: mocks.allowance }))
vi.mock("@/components/tenant-code-provider", () => ({ useTenantCodeHint: mocks.tenantCode }))
vi.mock("@/lib/i18n/date-locale", () => ({ useDateLocale: () => "en-GB" }))
vi.mock("@workspace/ui/hooks/use-delayed-loading", () => ({ useDelayedLoading: mocks.delayedLoading }))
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
    mocks.tenantCode.mockReturnValue("UK")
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
    mocks.tenantCode.mockReturnValue("UK")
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
    mocks.tenantCode.mockReturnValue("UK")
    mocks.plans.mockReturnValue({ data: undefined, isLoading: false, isError: true, refetch: vi.fn() })

    const html = renderToStaticMarkup(createElement(SubscriptionSection))
    expect(html).toContain("subscription.loadFailed")
  })

  it("shows nothing on PH, where Plans is hidden for this section regardless of the plans capability", () => {
    mocks.tenantCode.mockReturnValue("PH")
    mocks.plans.mockReturnValue({
      data: { planTrialDays: 14, plans: [PLAN], currentPlanCode: "basic", subscribed: true, trialEndsAt: null, trialEnded: false, renewsAt: "2027-01-15T09:00:00.000Z", scheduledPlanCode: null },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    })

    const html = renderToStaticMarkup(createElement(SubscriptionSection))
    expect(html).toBe("")
  })

  it("waits for the AI allowance query too before hiding the skeleton, so an invited lawyer's unlimitedUntil is never missed", () => {
    mocks.tenantCode.mockReturnValue("UK")
    mocks.plans.mockReturnValue({
      data: { planTrialDays: 14, plans: [PLAN], currentPlanCode: "basic", subscribed: false, trialEndsAt: "2027-01-15T09:00:00.000Z", trialEnded: false, renewsAt: null, scheduledPlanCode: null },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    })
    mocks.allowance.mockReturnValue({ data: undefined, isLoading: true })

    renderToStaticMarkup(createElement(SubscriptionSection))
    expect(mocks.delayedLoading).toHaveBeenCalledWith(true)
  })

  it("shows Unlimited until, not the trial message, once the allowance query resolves", () => {
    mocks.tenantCode.mockReturnValue("UK")
    mocks.plans.mockReturnValue({
      data: { planTrialDays: 14, plans: [PLAN], currentPlanCode: "basic", subscribed: false, trialEndsAt: "2027-01-15T09:00:00.000Z", trialEnded: false, renewsAt: null, scheduledPlanCode: null },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    })
    mocks.allowance.mockReturnValue({ data: { unlimitedUntil: "2027-01-15T09:00:00.000Z" }, isLoading: false })

    const html = renderToStaticMarkup(createElement(SubscriptionSection))
    expect(html).toContain("userMenu.aiUnlimitedUntil")
    expect(html).not.toContain("plansPage.trialEndsOn")
  })
})
