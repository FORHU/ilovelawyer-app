import { afterEach, beforeEach, describe, it, expect, vi } from "vitest"
import { getTenantCapabilities, isFeatureEnabled, getStatus } from "../capabilities"

describe("getTenantCapabilities / isFeatureEnabled", () => {
  beforeEach(() => vi.stubEnv("NEXT_PUBLIC_ORGANIZATION_PLANS_DEMO", undefined))
  afterEach(() => vi.unstubAllEnvs())

  it.each([undefined, "false", "TRUE", "true"])("applies the build override only for literal true (%s)", (value) => {
    for (const site of ["PH", "UK", "KR"] as const) {
      vi.stubEnv("NEXT_PUBLIC_ORGANIZATION_PLANS_DEMO", undefined)
      const baseline = getTenantCapabilities(site)
      vi.stubEnv("NEXT_PUBLIC_ORGANIZATION_PLANS_DEMO", value)
      expect(getTenantCapabilities(site)).toEqual(value === "true"
        ? { ...baseline, organization: "coming-soon", plans: "coming-soon" } : baseline)
    }
  })

  it("PH has every capability available except the UK-only client hand-off and the Organization and Plans pages held back for testing", () => {
    const caps = getTenantCapabilities("PH")
    expect(caps.aiChat).toBe("available")
    expect(caps.cases).toBe("available")
    expect(caps.documents).toBe("available")
    expect(caps.legalSearch).toBe("available")
    expect(caps.citations).toBe("available")
    expect(caps.deadlines).toBe("available")

    for (const feature of Object.keys(caps) as (keyof typeof caps)[]) {
      expect(isFeatureEnabled("PH", feature)).toBe(!["clientRequests", "organization", "plans"].includes(feature))
    }
  })

  it("Organization is coming soon on PH and UK, Plans on PH only, and KR keeps both", () => {
    expect(getStatus("PH", "organization")).toBe("coming-soon")
    expect(getStatus("PH", "plans")).toBe("coming-soon")
    expect(getStatus("UK", "organization")).toBe("coming-soon")
    expect(isFeatureEnabled("UK", "plans")).toBe(true)
    expect(isFeatureEnabled("KR", "organization")).toBe(true)
    expect(isFeatureEnabled("KR", "plans")).toBe(true)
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
