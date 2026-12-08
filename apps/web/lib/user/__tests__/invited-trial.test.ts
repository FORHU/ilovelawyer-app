import { describe, expect, it } from "vitest"
import { startedInvitedTrial, trialDaysLeft } from "../invited-trial"

const profile = (status: "UNSUBMITTED" | "PENDING" | "VERIFIED" | "REJECTED") => ({
  verification: { status, note: null, verifiedAt: null },
}) as Parameters<typeof startedInvitedTrial>[1]

describe("startedInvitedTrial", () => {
  it("is true for an invited lawyer whose application came back approved", () => {
    expect(startedInvitedTrial({ invited: true }, profile("VERIFIED"))).toBe(true)
  })

  it("is false for a lawyer who signed up on their own, even once approved", () => {
    expect(startedInvitedTrial({ invited: false }, profile("VERIFIED"))).toBe(false)
    expect(startedInvitedTrial(undefined, profile("VERIFIED"))).toBe(false)
  })

  it("is false when the application went to the queue", () => {
    expect(startedInvitedTrial({ invited: true }, profile("PENDING"))).toBe(false)
  })
})

describe("trialDaysLeft", () => {
  const now = new Date("2026-12-08T10:00:00Z")

  it("gives the trial's length when it has just started", () => {
    expect(trialDaysLeft("2027-01-07T10:00:00Z", now)).toBe(30)
    expect(trialDaysLeft("2027-01-22T10:00:01Z", now)).toBe(45)
  })

  it("never says less than one day", () => {
    expect(trialDaysLeft("2026-12-08T11:00:00Z", now)).toBe(1)
  })
})
