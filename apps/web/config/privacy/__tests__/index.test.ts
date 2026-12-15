import { describe, expect, it } from "vitest"
import { TENANT_CODES } from "@/lib/tenant-code/resolve-host"
import { COOKIES } from "../cookies"
import { PRIVACY_NOTICES, privacyNoticeFor, reviewableVersion, type PrivacyNotice } from "../index"

const text = (n: PrivacyNotice) => [n.effectiveDate, ...n.sections.flatMap((s) => [s.title, ...s.paragraphs])].join("\n")

describe("lawyer privacy notices", () => {
  it("allows dismissal only for the exact version the host serves", () => {
    for (const site of TENANT_CODES) {
      const version = PRIVACY_NOTICES[site].version
      expect(reviewableVersion(site, site, version)).toBe(version)
      expect(reviewableVersion(site, site, "newer")).toBeNull()
      expect(reviewableVersion(site, site)).toBeNull()
      expect(reviewableVersion(null, site, version)).toBeNull()
    }
    expect(reviewableVersion("PH", "PH", PRIVACY_NOTICES.UK.version)).toBeNull()
    expect(reviewableVersion("PH", "UK", PRIVACY_NOTICES.PH.version)).toBeNull()
  })

  it("has an entry for every site", () => {
    for (const site of TENANT_CODES) expect(PRIVACY_NOTICES).toHaveProperty(site)
  })

  it.each([["UK", "solicitor"], ["PH", "Roll of Attorneys"], ["KR", "대한변호사협회"]] as const)(
    "publishes the %s lawyer notice with market-specific registration details", (site, registration) => {
      const notice = privacyNoticeFor(site)!
      expect(notice.version).toMatch(new RegExp(`^${site.toLowerCase()}-lawyer-`))
      expect(text(notice)).toContain(registration)
      expect(text(notice)).toContain("ilovelawyer@forhu.ai")
      expect(text(notice)).not.toMatch(/[[\]]/)
  })

  it("shows no two sites the same notice", () => {
    const notices = TENANT_CODES.map((site) => PRIVACY_NOTICES[site]).filter(Boolean)
    expect(new Set(notices.map((n) => text(n!))).size).toBe(notices.length)
  })

  it.each(TENANT_CODES)("discloses every cookie in the %s notice, in a #cookies section", (site) => {
    const section = PRIVACY_NOTICES[site].sections.find((s) => s.id === "cookies")
    expect(section).toBeDefined()
    const body = section!.paragraphs.join("\n")
    for (const { name } of COOKIES) expect(body).toContain(name)
    expect(body).toContain("_ga_")
  })

  it("publishes the cookie revision of every notice", () => {
    for (const site of TENANT_CODES) expect(PRIVACY_NOTICES[site].version).toBe(`${site.toLowerCase()}-lawyer-interim-2026-12-15`)
  })

  it("shows 'being prepared' on an unknown host rather than defaulting to PH", () => {
    expect(privacyNoticeFor(null)).toBeNull()
  })
})
