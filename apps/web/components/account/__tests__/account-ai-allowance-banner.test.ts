import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { AccountAiAllowanceBanner } from "../account-ai-allowance-banner"

const fixture = vi.hoisted(() => ({ plansEnabled: true, trialEnded: true }))
vi.mock("@/config/tenant-codes/capabilities", () => ({
  isFeatureEnabled: (site: string, feature: string) => site === "KR" && feature === "organizationAndPlans" && fixture.plansEnabled,
}))
vi.mock("@/components/tenant-code-provider", () => ({ useWorkspaceTenantCode: () => "KR" }))
vi.mock("@/lib/account/ai-allowance", () => ({
  useAccountAiAllowanceQuery: () => ({ data: { locked: true, trialEnded: fixture.trialEnded } }),
}))
vi.mock("../account-ai-topup-modal", () => ({ AccountAiTopUpModal: () => null }))
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }))

describe("AI allowance banner", () => {
  it.each([true, false])("shows the trial-ended action only when Plans is enabled (%s)", (enabled) => {
    fixture.plansEnabled = enabled
    fixture.trialEnded = true
    const html = renderToStaticMarkup(createElement(AccountAiAllowanceBanner))
    expect(html.includes('href="/homepage/plans"')).toBe(enabled)
    expect(html).toContain(enabled ? "aiAllowance.trialEndedBanner" : "aiAllowance.trialEndedReadOnly")
  })

  it("still offers a top-up when allowance is exhausted during the demo", () => {
    fixture.plansEnabled = false
    fixture.trialEnded = false
    expect(renderToStaticMarkup(createElement(AccountAiAllowanceBanner))).toContain("aiAllowance.topUpCta")
  })
})
