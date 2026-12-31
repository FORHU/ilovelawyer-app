import { afterEach, beforeEach, describe, it, expect, vi } from "vitest"
import { getTenantCapabilities, isFeatureEnabled, getStatus } from "../capabilities"

describe("getTenantCapabilities / isFeatureEnabled", () => {
  beforeEach(() => vi.stubEnv("NEXT_PUBLIC_ORGANIZATION_PLANS_DEMO", undefined))
  afterEach(() => vi.unstubAllEnvs())

  // What no site has with the switch on. Case sharing is off everywhere: the switch takes it from
  // UK and PH (#1144), and KR's own config no longer offers it (#1187).
  const HELD_OFF = {
    PH: ["organization", "plans", "caseSharing"],
    UK: ["organization", "plans", "caseSharing"],
    KR: ["organization", "plans", "caseSharing"],
  } as const

  it.each([undefined, "false", "TRUE", "true"])("applies the build override only for literal true (%s)", (value) => {
    for (const site of ["PH", "UK", "KR"] as const) {
      vi.stubEnv("NEXT_PUBLIC_ORGANIZATION_PLANS_DEMO", undefined)
      const baseline = getTenantCapabilities(site)
      vi.stubEnv("NEXT_PUBLIC_ORGANIZATION_PLANS_DEMO", value)
      const held = Object.fromEntries(HELD_OFF[site].map((feature) => [feature, "coming-soon"]))
      expect(getTenantCapabilities(site)).toEqual(value === "true" ? { ...baseline, ...held } : baseline)
    }
  })

  it.each(["PH", "UK", "KR"] as const)("%s has Organization and Plans with the switch off", (site) => {
    for (const feature of ["organization", "plans"] as const) {
      expect(getStatus(site, feature)).toBe("available")
    }
  })

  // #1187: no site shows Share. UK and PH still carry "available" in their configs and lose it to
  // the switch; KR is off in its config, so it stays hidden in a build without the switch.
  it("offers case sharing on no site, and on KR with the switch off as well", () => {
    expect(getStatus("KR", "caseSharing")).toBe("coming-soon")
    expect(isFeatureEnabled("KR", "caseSharing")).toBe(false)
    for (const site of ["PH", "UK"] as const) expect(getStatus(site, "caseSharing")).toBe("available")
    vi.stubEnv("NEXT_PUBLIC_ORGANIZATION_PLANS_DEMO", "true")
    for (const site of ["PH", "UK", "KR"] as const) expect(isFeatureEnabled(site, "caseSharing")).toBe(false)
  })

  it.each(["PH", "UK", "KR"] as const)("the switch holds off only what it should on %s", (site) => {
    vi.stubEnv("NEXT_PUBLIC_ORGANIZATION_PLANS_DEMO", "true")
    for (const feature of ["organization", "plans", "caseSharing"] as const) {
      expect(isFeatureEnabled(site, feature)).toBe(!(HELD_OFF[site] as readonly string[]).includes(feature))
    }
  })

  it("PH has every capability available except the UK-only client hand-off", () => {
    const caps = getTenantCapabilities("PH")
    expect(caps.aiChat).toBe("available")
    expect(caps.cases).toBe("available")
    expect(caps.documents).toBe("available")
    expect(caps.legalSearch).toBe("available")
    expect(caps.citations).toBe("available")
    expect(caps.deadlines).toBe("available")

    for (const feature of Object.keys(caps) as (keyof typeof caps)[]) {
      expect(isFeatureEnabled("PH", feature)).toBe(feature !== "clientRequests")
    }
  })

  it("hides case sharing while the tenant is unresolved and the switch is on", () => {
    vi.stubEnv("NEXT_PUBLIC_ORGANIZATION_PLANS_DEMO", "true")
    expect(isFeatureEnabled(null, "caseSharing")).toBe(false)
    expect(isFeatureEnabled(undefined, "caseSharing")).toBe(false)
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
