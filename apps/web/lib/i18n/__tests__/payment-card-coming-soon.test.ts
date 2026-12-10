import { describe, expect, it } from "vitest"
import i18n from "../i18n"

describe("blocked payment card copy", () => {
  it.each(["en", "ko", "tl"])("resolves from the %s catalog", (lng) => {
    for (const [key, ns] of [
      ["billing.card.heading", "organization"],
      ["billing.card.subheadingSolo", "organization"],
      ["userMenu.comingSoon", "common"],
    ]) {
      expect(i18n.t(key, { lng, ns, returnDetails: true }).usedLng).toBe(lng)
    }
  })
})
