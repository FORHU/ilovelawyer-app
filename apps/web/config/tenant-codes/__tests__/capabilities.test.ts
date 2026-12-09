import { describe, it, expect, vi } from "vitest"
import { getTenantCapabilities, isFeatureEnabled, getStatus } from "../capabilities"

describe("getTenantCapabilities / isFeatureEnabled", () => {
  it("PH has every capability available except client requests and demo-controlled features", () => {
    const caps = getTenantCapabilities("PH")
    expect(caps.aiChat).toBe("available")
    expect(caps.cases).toBe("available")
    expect(caps.documents).toBe("available")
    expect(caps.legalSearch).toBe("available")
    expect(caps.citations).toBe("available")
    expect(caps.deadlines).toBe("available")

    for (const feature of Object.keys(caps) as (keyof typeof caps)[]) {
      if (feature === "organizationAndPlans") continue // both settings covered below
      expect(isFeatureEnabled("PH", feature)).toBe(feature !== "clientRequests")
    }
  })

  it.each([undefined, "false", "true"])("shares the demo setting (%s) across all markets", async (setting) => {
    vi.stubEnv("NEXT_PUBLIC_ORGANIZATION_PLANS_DEMO", setting)
    try {
      vi.resetModules()
      const { getStatus } = await import("../capabilities")
      for (const tenant of ["PH", "UK", "KR"] as const) {
        expect(getStatus(tenant, "organizationAndPlans")).toBe(setting === "true" ? "coming-soon" : "available")
      }
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it("client requests are UK only", () => {
    expect(isFeatureEnabled("UK", "clientRequests")).toBe(true)
    expect(isFeatureEnabled("PH", "clientRequests")).toBe(false)
  })

  it("UK legalSearch is available (live UK Library via the UK Legal MCP)", () => {
    expect(getStatus("UK", "legalSearch")).toBe("available")
    expect(isFeatureEnabled("UK", "legalSearch")).toBe(true)
  })

  it("UK citation checking is available (tenant-neutral free-text verification)", () => {
    expect(getStatus("UK", "citations")).toBe("available")
    expect(isFeatureEnabled("UK", "citations")).toBe(true)
  })

  it("UK treats provisional deadlines as enabled, not gated", () => {
    expect(getStatus("UK", "deadlines")).toBe("available-provisional")
    expect(isFeatureEnabled("UK", "deadlines")).toBe(true)
  })

  it("UK cases, documents, and AI chat are fully available (tenant-neutral features, plus chat-wonder-v2-api's dedicated legal_uk persona)", () => {
    expect(getStatus("UK", "cases")).toBe("available")
    expect(getStatus("UK", "documents")).toBe("available")
    expect(getStatus("UK", "aiChat")).toBe("available")
  })

  it("KR opens what has Korean support: chat on the legal_kr persona, cases, documents, the library, the application, client requests", () => {
    expect(isFeatureEnabled("KR", "aiChat")).toBe(true)
    expect(isFeatureEnabled("KR", "cases")).toBe(true)
    expect(isFeatureEnabled("KR", "documents")).toBe(true)
    expect(isFeatureEnabled("KR", "citations")).toBe(true)
    expect(isFeatureEnabled("KR", "lawyerApplication")).toBe(true)
    // KR clients ask KR lawyers, quoted and paid in won.
    expect(isFeatureEnabled("KR", "clientRequests")).toBe(true)
    // The KR Library: law.go.kr statutes and decisions through the Korean Law MCP.
    expect(isFeatureEnabled("KR", "legalSearch")).toBe(true)
    expect(isFeatureEnabled("KR", "deadlines")).toBe(false)
  })

  it("defaults to PH capabilities when the tenant code is unresolved", () => {
    expect(isFeatureEnabled(null, "legalSearch")).toBe(true)
    expect(isFeatureEnabled(undefined, "legalSearch")).toBe(true)
  })
})
