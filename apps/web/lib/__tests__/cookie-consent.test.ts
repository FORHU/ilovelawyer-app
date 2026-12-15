import { describe, expect, it } from "vitest"
import { analyticsCookieNames, consentCookieString, expireCookieStrings, readConsent } from "../cookie-consent"

describe("readConsent", () => {
  it("reads granted and denied", () => {
    expect(readConsent("a=1; cookie-consent=granted")).toBe("granted")
    expect(readConsent("cookie-consent=denied; b=2")).toBe("denied")
  })

  it("treats missing or unknown values as no choice", () => {
    expect(readConsent("")).toBeNull()
    expect(readConsent("cookie-consent=yes")).toBeNull()
    expect(readConsent("xcookie-consent=granted")).toBeNull()
  })
})

it("builds the consent cookie", () => {
  expect(consentCookieString("granted", true)).toBe("cookie-consent=granted; Max-Age=31536000; Path=/; SameSite=Lax; Secure")
  expect(consentCookieString("denied", false)).toBe("cookie-consent=denied; Max-Age=31536000; Path=/; SameSite=Lax")
})

it("finds only Google Analytics cookies", () => {
  expect(analyticsCookieNames("_ga=GA1; _ga_ABC123=GS1; _gax=1; hasSession=1")).toEqual(["_ga", "_ga_ABC123"])
})

it("expires a cookie on the host and on the parent domain", () => {
  expect(expireCookieStrings("_ga", "uk.ilovelawyer.com")).toEqual([
    "_ga=; Max-Age=0; Path=/",
    "_ga=; Max-Age=0; Path=/; Domain=.ilovelawyer.com",
  ])
})
