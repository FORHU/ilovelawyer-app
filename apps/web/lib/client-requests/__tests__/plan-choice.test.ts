import { describe, expect, it } from "vitest"
import { hasFreeKrRequestAccess, isRequestInboxPath, requestInboxPath } from "../plan-choice"

const verification = { status: "VERIFIED" as const, verifiedAt: null, note: null }

describe("consultation access before choosing a plan", () => {
  it("requires a current verified Korean profile", () => {
    expect(hasFreeKrRequestAccess({ country: "KR", verification })).toBe(true)
    expect(hasFreeKrRequestAccess({ country: "KR", verification: { ...verification, status: "REJECTED" } })).toBe(false)
    expect(hasFreeKrRequestAccess({ country: "PH", verification })).toBe(false)
    expect(hasFreeKrRequestAccess({ country: "UK", verification })).toBe(false)
    expect(hasFreeKrRequestAccess(undefined)).toBe(false)
  })

  it("opens only the inbox and individual requests", () => {
    expect(isRequestInboxPath(requestInboxPath)).toBe(true)
    expect(isRequestInboxPath(`${requestInboxPath}/sample-request`)).toBe(true)
    expect(isRequestInboxPath(`${requestInboxPath}/sample-request/payment`)).toBe(false)
    expect(isRequestInboxPath(`${requestInboxPath}-admin`)).toBe(false)
    expect(isRequestInboxPath("/homepage")).toBe(false)
  })
})
