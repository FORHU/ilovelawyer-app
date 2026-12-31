import type { PaymentPlanOptions } from "@/lib/account/payment-plans"

export type SubscriptionStatus =
  | { kind: "scheduled"; renewsAt: string; planCode: string }
  | { kind: "renews"; renewsAt: string }
  | { kind: "unlimited"; until: string }
  | { kind: "trialEnded" }
  | { kind: "trial"; endsAt: string }
  | { kind: "none" }

/** What the Profile page's Subscription section shows (ilovelawyer-api#836): a live subscription's
 * renewal or scheduled downgrade wins over everything else; otherwise an admin's invitation
 * (unlimitedUntil) wins over the account's own trial state. */
export function subscriptionStatus(options: PaymentPlanOptions, unlimitedUntil: string | null | undefined): SubscriptionStatus {
  if (options.subscribed) {
    if (!options.renewsAt) return { kind: "none" }
    if (options.scheduledPlanCode) return { kind: "scheduled", renewsAt: options.renewsAt, planCode: options.scheduledPlanCode }
    return { kind: "renews", renewsAt: options.renewsAt }
  }
  if (unlimitedUntil) return { kind: "unlimited", until: unlimitedUntil }
  if (options.trialEnded) return { kind: "trialEnded" }
  if (options.trialEndsAt) return { kind: "trial", endsAt: options.trialEndsAt }
  return { kind: "none" }
}
