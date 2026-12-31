// @vitest-environment jsdom
import { act, createElement, type ReactNode } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { useTenantCodeHint } from "@/components/tenant-code-provider"
import { useAuthStore } from "@/lib/store/auth.store"
import type { TenantCode } from "@/lib/tenant-code/resolve-host"
import CreateCasePage from "../page"

vi.mock("@/components/tenant-code-provider", () => ({ useTenantCodeHint: vi.fn() }))
vi.mock("@/lib/i18n/i18n", () => ({ default: { t: (key: string) => key } }))
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock("@/components/page-shell", () => ({ PageShell: ({ children }: { children: ReactNode }) => children }))
vi.mock("@/lib/cases/mutations", () => ({
  useCreateCaseMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUploadCaseDocumentsMutation: () => ({ mutateAsync: vi.fn() }),
}))

let container: HTMLElement
let root: ReturnType<typeof createRoot>

/** Opens Create case on step III, where the Confidential option sits, for a member of a firm. */
async function renderFilingStep(tenant: TenantCode) {
  vi.mocked(useTenantCodeHint).mockReturnValue(tenant)
  useAuthStore.getState().setOrganization({
    id: "org-1",
    name: "Firm",
    slug: "firm",
    role: "MEMBER",
    packageSku: "FIRM",
    tenantCode: tenant,
    isPersonal: false,
  })
  sessionStorage.setItem(
    "create-case:draft",
    JSON.stringify({
      caseTitle: "Smith v Jones",
      jurisdiction: "",
      ukJurisdiction: "",
      parties: [{ id: "party-1", name: "Smith", designation: "Petitioner / Plaintiff" }],
      step: 3,
      maxStepReached: 3,
      createdCaseId: null,
    }),
  )
  await act(async () => root.render(createElement(CreateCasePage)))
  const resume = [...container.querySelectorAll("button")].find((b) => b.textContent?.includes("draftPrompt.resume"))
  expect(resume, "draft resume button").toBeDefined()
  await act(async () => resume!.click())
  expect(container.querySelector('input[type="file"]'), "step III is showing").not.toBeNull()
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_ORGANIZATION_PLANS_DEMO", "true")
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true)
  container = document.createElement("div")
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  useAuthStore.getState().setOrganization(null)
  sessionStorage.clear()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe("Create case: Confidential option", () => {
  // Without case sharing there's no way to add anyone to a confidential case, or to undo it.
  it.each(["UK", "PH"] as const)("is not offered on %s, which has no case sharing", async (tenant) => {
    await renderFilingStep(tenant)
    expect(container.querySelector("#confidential")).toBeNull()
  })

  // KR turned case sharing off in its own config (#1187), so the switch can't bring this back.
  it.each(["true", "false"] as const)("is not offered on KR either, with the switch %s", async (value) => {
    vi.stubEnv("NEXT_PUBLIC_ORGANIZATION_PLANS_DEMO", value)
    await renderFilingStep("KR")
    expect(container.querySelector("#confidential")).toBeNull()
  })

  it.each(["UK", "PH"] as const)("is offered on %s once the switch is off", async (tenant) => {
    vi.stubEnv("NEXT_PUBLIC_ORGANIZATION_PLANS_DEMO", "false")
    await renderFilingStep(tenant)
    expect(container.querySelector("#confidential")).not.toBeNull()
  })
})
