import { describe, expect, it } from "vitest"
import i18n from "../i18n"

// The MCLE compliance row of the Lawyer Application, in every language it's offered in.
describe("MCLE field copy", () => {
  it.each(["en", "ko", "tl"])("resolves from the %s catalog, with the example in the hint", (lng) => {
    for (const key of ["mcleComplianceNo", "mcleHelp", "mcleNumber", "mclePeriod"]) {
      const result = i18n.t(`clientRequests.fields.${key}`, { lng, ns: "profile", returnDetails: true })
      expect(result.usedLng, key).toBe(lng)
      expect(result.res, key).not.toContain("clientRequests.")
    }
    expect(i18n.t("clientRequests.fields.mcleHelp", { lng, ns: "profile" })).toContain("VII – 0012345")
  })
})
