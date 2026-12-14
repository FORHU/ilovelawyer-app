import { describe, expect, it } from "vitest"
import { startedInvitedTrial, trialDaysLeft, unlimitedAiCountdown } from "../invited-trial"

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

describe("unlimitedAiCountdown", () => {
  const now = new Date("2026-12-10T07:00:00Z")
  const inMs = (ms: number) => new Date(now.getTime() + ms).toISOString()
  const MIN = 60 * 1000
  const HOUR = 60 * MIN

  it("is running with more than a day left", () => {
    expect(unlimitedAiCountdown(inMs(24 * HOUR + MIN), now)).toEqual({ state: "running" })
    expect(unlimitedAiCountdown(inMs(10 * 24 * HOUR), now)).toEqual({ state: "running" })
  })

  it("counts whole hours in the last day, rounded down", () => {
    expect(unlimitedAiCountdown(inMs(24 * HOUR), now)).toEqual({ state: "ending", hours: 24 })
    expect(unlimitedAiCountdown(inMs(5 * HOUR + 40 * MIN), now)).toEqual({ state: "ending", hours: 5 })
    expect(unlimitedAiCountdown(inMs(HOUR), now)).toEqual({ state: "ending", hours: 1 })
  })

  it("counts minutes in the last hour, never down to 0", () => {
    expect(unlimitedAiCountdown(inMs(59 * MIN + 30 * 1000), now)).toEqual({ state: "ending", minutes: 60 })
    expect(unlimitedAiCountdown(inMs(12 * MIN), now)).toEqual({ state: "ending", minutes: 12 })
    expect(unlimitedAiCountdown(inMs(5 * 1000), now)).toEqual({ state: "ending", minutes: 1 })
  })

  it("is ended from the moment itself", () => {
    expect(unlimitedAiCountdown(inMs(0), now)).toEqual({ state: "ended" })
    expect(unlimitedAiCountdown(inMs(-HOUR), now)).toEqual({ state: "ended" })
  })
})
