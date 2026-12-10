import { describe, expect, it } from "vitest"
import i18n from "../i18n"

describe("conflict review waiting messages", () => {
  it.each(["en", "ko", "tl"])("resolves both reasons from the %s catalog", (lng) => {
    const options = { lng, ns: "client-request", returnDetails: true } as const
    const missing = i18n.t("direct.waitingForConsent", options)
    const stale = i18n.t("direct.waitingForUpdatedConsent", options)
    expect(missing.usedLng).toBe(lng)
    expect(stale.usedLng).toBe(lng)
    expect(missing.res).not.toBe(missing.usedKey)
    expect(stale.res).not.toBe(stale.usedKey)
    expect(stale.res).not.toBe(missing.res)
  })
})
