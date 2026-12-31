import { describe, expect, it } from "vitest"
import type { PaymentPlanOptions } from "../payment-plans"
import { subscriptionStatus } from "../subscription-status"

const T = "2027-01-15T09:00:00.000Z"
const base: PaymentPlanOptions = {
  planTrialDays: 14,
  plans: [],
  currentPlanCode: null,
  subscribed: false,
  trialEndsAt: null,
  trialEnded: false,
  renewsAt: null,
  scheduledPlanCode: null,
}

describe("subscriptionStatus", () => {
  it.each([
    [{ subscribed: true, renewsAt: T }, null, { kind: "renews", renewsAt: T }],
    [{ subscribed: true, renewsAt: T, scheduledPlanCode: "basic" }, null, { kind: "scheduled", renewsAt: T, planCode: "basic" }],
    [{ subscribed: true, renewsAt: null }, null, { kind: "none" }],
    [{ trialEndsAt: T }, T, { kind: "unlimited", until: T }],
    [{ trialEndsAt: T, trialEnded: true }, null, { kind: "trialEnded" }],
    [{ trialEndsAt: T }, null, { kind: "trial", endsAt: T }],
    [{}, undefined, { kind: "none" }],
  ])("%j with unlimited %s", (over, unlimited, expected) => {
    expect(subscriptionStatus({ ...base, ...over }, unlimited)).toEqual(expected)
  })
})
