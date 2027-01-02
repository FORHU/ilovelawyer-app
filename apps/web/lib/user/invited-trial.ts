import { useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"
import { apiFetch } from "@/lib/fetch"
import { accountAiAllowanceKey } from "@/lib/account/ai-allowance"
import { paymentPlansKey, type PaymentPlanOptions } from "@/lib/account/payment-plans"
import { userKeys } from "@/lib/query-keys"
import type { ClientRequestProfile } from "@/lib/client-requests/profile"
import type { CurrentUser } from "@/lib/user/mutations"

const DAY_MS = 24 * 60 * 60 * 1000

/** Whether submitting the application just started an invited lawyer's trial: the API approves an
 * invited lawyer's first application on submission (ilovelawyer-api's LawyerInviteSvc). */
export function startedInvitedTrial(user: Pick<CurrentUser, "invited"> | undefined, saved: Pick<ClientRequestProfile, "verification">): boolean {
  return !!user?.invited && saved.verification.status === "VERIFIED"
}

/** From when the AI balance in the profile menu says the invite's unlimited AI is about to end. */
export const UNLIMITED_AI_WARNING_MS = DAY_MS

export type UnlimitedAiCountdown =
  | { state: "running" }
  | { state: "ending"; hours: number }
  | { state: "ending"; minutes: number }
  | { state: "ended" }

/**
 * Where an invited lawyer's unlimited AI stands (the API's unlimitedUntil, the trial's end): running
 * with more than a day left; ending, in whole hours left (rounded down) or, under an hour, minutes
 * (rounded up, so never "0 min"); or ended, until the allowance is fetched again.
 */
export function unlimitedAiCountdown(unlimitedUntil: string, now: Date = new Date()): UnlimitedAiCountdown {
  const left = new Date(unlimitedUntil).getTime() - now.getTime()
  if (left <= 0) return { state: "ended" }
  if (left > UNLIMITED_AI_WARNING_MS) return { state: "running" }
  const hours = Math.floor(left / (60 * 60 * 1000))
  return hours >= 1 ? { state: "ending", hours } : { state: "ending", minutes: Math.ceil(left / (60 * 1000)) }
}

/** The trial's whole length in days, from when it ends: it started just now. */
export function trialDaysLeft(trialEndsAt: string, now: Date = new Date()): number {
  return Math.max(1, Math.round((new Date(trialEndsAt).getTime() - now.getTime()) / DAY_MS))
}

/**
 * After an invited lawyer's application is approved on submission: fetch the account again (the plan
 * gate is open now, so the protected layout and onboarding stop holding them) and the plans (the
 * trial), then say the trial has started and when it ends. Resolves once /me is fresh, so a caller
 * that routes next routes by the open gate. Never throws: the application is saved either way.
 */
export function useAnnounceInvitedTrial() {
  const queryClient = useQueryClient()
  const { t, i18n } = useTranslation("onboarding")

  return async () => {
    void queryClient.invalidateQueries({ queryKey: accountAiAllowanceKey })
    const [, , plans] = await Promise.allSettled([
      queryClient.refetchQueries({ queryKey: userKeys.me(), exact: true }),
      queryClient.refetchQueries({ queryKey: userKeys.planGate(), exact: true }),
      queryClient.fetchQuery({ queryKey: paymentPlansKey, queryFn: () => apiFetch<PaymentPlanOptions>("/api/payment-plans"), staleTime: 0 }),
    ])
    const trialEndsAt = plans.status === "fulfilled" ? plans.value.trialEndsAt : null
    if (!trialEndsAt) {
      toast.success(t("invitedTrial.startedNoDate"))
      return
    }
    const endsOn = new Date(trialEndsAt).toLocaleDateString(i18n.language, { year: "numeric", month: "long", day: "numeric" })
    toast.success(t("invitedTrial.started", { count: trialDaysLeft(trialEndsAt), date: endsOn }), { duration: 8000 })
  }
}
