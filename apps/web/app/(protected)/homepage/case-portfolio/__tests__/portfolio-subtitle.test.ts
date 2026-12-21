// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, createElement, type ReactNode } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { useTenantCodeHint } from "@/components/tenant-code-provider"
import en from "@/locales/en/case-portfolio.json"
import ko from "@/locales/ko/case-portfolio.json"
import tl from "@/locales/tl/case-portfolio.json"
import { useAuthStore } from "@/lib/store/auth.store"
import type { TenantCode } from "@/lib/tenant-code/resolve-host"
import CaseManagerDashboard from "../page"

vi.mock("@/components/tenant-code-provider", () => ({ useTenantCodeHint: vi.fn() }))
vi.mock("@/lib/i18n/i18n", () => ({ default: { t: (key: string) => key } }))
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }))
vi.mock("@/components/page-shell", () => ({ PageShell: ({ children }: { children: ReactNode }) => children }))
// Nothing ever loads: only the page heading is under test.
vi.mock("@/lib/fetch", () => ({ apiFetch: vi.fn(() => new Promise(() => {})), apiFetchRaw: vi.fn(() => new Promise(() => {})) }))

let container: HTMLElement
let root: ReturnType<typeof createRoot>
let client: QueryClient

/** The line under the "Cases" heading, for a solo lawyer looking at their own portfolio. */
async function portfolioSubtitle(tenant: TenantCode) {
  vi.mocked(useTenantCodeHint).mockReturnValue(tenant)
  useAuthStore.getState().setOrganization({
    id: "own",
    name: "Own",
    slug: "own",
    role: "OWNER",
    packageSku: "SOLO",
    tenantCode: tenant,
    isPersonal: true,
  })
  await act(async () =>
    root.render(createElement(QueryClientProvider, { client }, createElement(CaseManagerDashboard))),
  )
  return container.querySelector("h1")?.nextElementSibling?.textContent
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_ORGANIZATION_PLANS_DEMO", "true")
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true)
  container = document.createElement("div")
  root = createRoot(container)
  client = new QueryClient()
})

afterEach(async () => {
  await act(async () => root.unmount())
  client.clear()
  useAuthStore.getState().setOrganization(null)
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe("case portfolio subtitle", () => {
  it.each(["UK", "PH"] as const)("doesn't mention sharing on %s", async (tenant) => {
    expect(await portfolioSubtitle(tenant)).toBe("portfolioView.portfolioSubtitleNoSharing")
  })

  // KR hides Share in its own config (#1187), so the switch has nothing left to say about it.
  it.each(["true", "false"] as const)("doesn't mention sharing on KR with the switch %s", async (value) => {
    vi.stubEnv("NEXT_PUBLIC_ORGANIZATION_PLANS_DEMO", value)
    expect(await portfolioSubtitle("KR")).toBe("portfolioView.portfolioSubtitleNoSharing")
  })

  it.each(["UK", "PH"] as const)("mentions sharing again on %s once the switch is off", async (tenant) => {
    vi.stubEnv("NEXT_PUBLIC_ORGANIZATION_PLANS_DEMO", "false")
    expect(await portfolioSubtitle(tenant)).toBe("portfolioView.portfolioSubtitle")
  })

  // The no-sharing line is the full one without its closing sentence about who can see the cases.
  // That sentence can't just say "only you": cases shared before sharing was hidden stay shared.
  it.each([["en", en], ["ko", ko], ["tl", tl]] as const)("has the shorter line in %s", (_language, copy) => {
    const { portfolioSubtitle: full, portfolioSubtitleNoSharing: short } = copy.portfolioView as Record<string, string>
    expect(short).toMatch(/\.$/)
    expect(full!.startsWith(`${short} `)).toBe(true)
  })
})
