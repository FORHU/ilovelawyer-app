import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { AiSettingsSection } from "../ai-settings-section"

const mocks = vi.hoisted(() => ({
  query: vi.fn(() => ({ data: { maskPhIds: true, updatedAt: null }, isLoading: false, isError: false, refetch: vi.fn() })),
  mutate: vi.fn(),
}))
vi.mock("@/lib/organizations/ai-settings", () => ({
  useOrganizationAiSettingsQuery: mocks.query,
  useUpdateOrganizationAiSettings: () => ({ mutate: mocks.mutate, isPending: false }),
}))
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

describe("AiSettingsSection", () => {
  beforeEach(() => vi.clearAllMocks())

  it("shows the PH ID switch on by default, editable for an owner or admin", () => {
    const html = renderToStaticMarkup(createElement(AiSettingsSection, { organizationId: "org-1", canManage: true }))
    expect(html).toContain("aiSettings.maskPhIds.title")
    expect(html).toContain('role="switch"')
    expect(html).toContain('aria-checked="true"')
    expect(html).not.toContain(`disabled=""`)
    expect(html).not.toContain("aiSettings.adminsOnly")
    expect(mocks.query).toHaveBeenCalledWith("org-1")
  })

  it("is read-only for a member", () => {
    const html = renderToStaticMarkup(createElement(AiSettingsSection, { organizationId: "org-1", canManage: false }))
    expect(html).toContain(`disabled=""`)
    expect(html).toContain("aiSettings.adminsOnly")
  })

  it("shows the switch off when the firm turned it off", () => {
    mocks.query.mockReturnValueOnce({ data: { maskPhIds: false, updatedAt: "2026-12-27T00:00:00Z" }, isLoading: false, isError: false, refetch: vi.fn() })
    const html = renderToStaticMarkup(createElement(AiSettingsSection, { organizationId: "org-1", canManage: true }))
    expect(html).toContain('aria-checked="false"')
  })
})
