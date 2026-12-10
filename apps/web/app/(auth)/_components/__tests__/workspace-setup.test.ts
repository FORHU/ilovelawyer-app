// @vitest-environment jsdom
import { StrictMode, act, createElement } from "react"
import { createRoot } from "react-dom/client"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { useTenantCodeHint } from "@/components/tenant-code-provider"
import { apiFetch } from "@/lib/fetch"
import { useAuthStore } from "@/lib/store/auth.store"
import type { TenantCode } from "@/lib/tenant-code/resolve-host"
import { WorkspaceSetup } from "../workspace-setup"

vi.mock("@/components/tenant-code-provider", () => ({ useTenantCodeHint: vi.fn() }))
vi.mock("@/lib/fetch", () => ({ apiFetch: vi.fn() }))
vi.mock("@/lib/i18n/i18n", () => ({ default: { t: (key: string) => key } }))
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }))

const choose = "/api/users/me/solo"
const portfolio = "/api/organizations/portfolio"
let container: HTMLElement
let root: ReturnType<typeof createRoot>
let client: QueryClient
const done = vi.fn()

async function render(tenant: TenantCode) {
  vi.mocked(useTenantCodeHint).mockReturnValue(tenant)
  await act(async () => root.render(createElement(StrictMode, null, createElement(QueryClientProvider, { client },
    createElement(WorkspaceSetup, { defaultOrgName: "", onDone: done })))))
  await act(() => vi.advanceTimersByTimeAsync(10))
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true)
  container = document.createElement("div")
  root = createRoot(container)
  client = new QueryClient()
  done.mockReset()
  vi.mocked(apiFetch).mockReset()
})

afterEach(async () => {
  await act(async () => root.unmount())
  client.clear()
  useAuthStore.getState().setOrganization(null)
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe.each(["UK", "PH", "KR"] as const)("%s workspace setup", (tenant) => {
  it.each([undefined, "false"])("preserves the tenant default with demo %s", async value => {
    vi.stubEnv("NEXT_PUBLIC_ORGANIZATION_PLANS_DEMO", value)
    vi.mocked(apiFetch).mockRejectedValue(new Error("offline"))
    await render(tenant)
    expect(container.querySelectorAll('[role="radio"]')).toHaveLength(tenant === "KR" ? 2 : 0)
    expect(apiFetch).toHaveBeenCalledTimes(tenant === "KR" ? 0 : 1)
  })

  it.each([choose, portfolio])("waits for manual Retry after %s fails", async failedPath => {
    vi.stubEnv("NEXT_PUBLIC_ORGANIZATION_PLANS_DEMO", "true")
    let failing = true
    vi.mocked(apiFetch).mockImplementation(async path => {
      if (path === failedPath && failing) throw new Error("offline")
      if (path === choose) return { name: "Fixture Lawyer" }
      if (path === portfolio) return { tenant: { code: tenant } }
      throw new Error(`Unexpected request ${path}`)
    })
    await render(tenant)
    await render(tenant)
    expect(container.querySelector('[role="radio"]')).toBeNull()
    expect(container.querySelector('[role="alert"]')?.textContent).toContain("offline")
    expect(vi.mocked(apiFetch).mock.calls.map(([path]) => path)).toEqual(failedPath === choose ? [choose] : [choose, portfolio])
    expect(done).not.toHaveBeenCalled()

    failing = false
    const retry = container.querySelector("button")
    expect(retry?.textContent).toBe("choose.retry")
    await act(async () => retry!.click())
    await act(() => vi.advanceTimersByTimeAsync(10))
    expect(vi.mocked(apiFetch).mock.calls.map(([path]) => path)).toEqual(
      failedPath === choose ? [choose, choose, portfolio] : [choose, portfolio, portfolio],
    )
    expect(done).toHaveBeenCalledTimes(1)
    expect(useAuthStore.getState().organization).toMatchObject({ tenantCode: tenant, isPersonal: true })
  })
})
