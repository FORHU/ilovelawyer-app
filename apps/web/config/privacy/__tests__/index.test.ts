import { describe, expect, it } from "vitest"
import { TENANT_CODES } from "@/lib/tenant-code/resolve-host"
import { PRIVACY_NOTICES, privacyNoticeFor, type PrivacyNotice } from "../index"

const text = (n: PrivacyNotice) => [n.effectiveDate, ...n.sections.flatMap((s) => [s.title, ...s.paragraphs])].join("\n")

describe("lawyer privacy notices", () => {
  it("has an entry for every site", () => {
    for (const site of TENANT_CODES) expect(PRIVACY_NOTICES).toHaveProperty(site)
  })

  it.each(TENANT_CODES)("leaves no [placeholder] in the %s notice", (site) => {
    const notice = PRIVACY_NOTICES[site]
    if (notice) expect(text(notice)).not.toMatch(/\[[^\]]*\]/)
  })

  it("shows no two sites the same notice", () => {
    const notices = TENANT_CODES.map((site) => PRIVACY_NOTICES[site]).filter(Boolean)
    expect(new Set(notices.map((n) => text(n!))).size).toBe(notices.length)
  })

  it("shows 'being prepared' on an unknown host rather than defaulting to PH", () => {
    expect(privacyNoticeFor(null)).toBeNull()
  })
})
