import { describe, expect, it } from "vitest"
import { isNotVerifiedError, unavailableReason } from "../inbox"

// #1054: these used to read as "Couldn't load client requests" with a Retry that never helps.
describe("unavailableReason", () => {
  it("names a refusal that no retry changes", () => {
    expect(unavailableReason({ code: "NOT_A_LAWYER" })).toBe("NOT_A_LAWYER")
    expect(unavailableReason({ code: "NOT_UK_TENANT" })).toBe("NOT_UK_TENANT")
  })

  it("leaves every other error to the retry, and verification to its own state", () => {
    expect(unavailableReason({ code: "LAWYER_NOT_VERIFIED" })).toBe(null)
    expect(isNotVerifiedError({ code: "LAWYER_NOT_VERIFIED" })).toBe(true)
    expect(unavailableReason(new Error("Failed to fetch"))).toBe(null)
    expect(unavailableReason(null)).toBe(null)
  })
})
