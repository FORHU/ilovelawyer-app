"use client"

import Link from "next/link"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { useDelayedLoading } from "@workspace/ui/hooks/use-delayed-loading"
import { ErrorState } from "@/components/error-state"
import { useTenantCodeHint } from "@/components/tenant-code-provider"
import { getTenantCodeConfig } from "@/config/tenant-codes"
import { useDateLocale } from "@/lib/i18n/date-locale"
import { formatPrice } from "@/lib/money"
import { useAccountAiAllowanceQuery } from "@/lib/account/ai-allowance"
import { usePaymentPlansQuery } from "@/lib/account/payment-plans"
import { subscriptionStatus } from "@/lib/account/subscription-status"

/** Where Earnings was on a solo lawyer's Profile (ilovelawyer-api#836): the current plan, its
 * renewal or scheduled change, a trial's end, or an admin invitation's unlimited AI — read-only,
 * with a link to manage it on the Plans page. Hidden on PH regardless of the "plans" capability,
 * whose on/off switch is site-wide and so can't express "PH only": there's also no tl/onboarding.json
 * for this section's strings to fall back to. */
export function SubscriptionSection() {
  const { t } = useTranslation("onboarding")
  const { t: tCommon } = useTranslation("common")
  const tenantCode = useTenantCodeHint()
  const priceLocale = getTenantCodeConfig(tenantCode).locale
  const dateLocale = useDateLocale()

  const plans = usePaymentPlansQuery()
  const allowance = useAccountAiAllowanceQuery()
  // Both queries decide the status (subscriptionStatus reads allowance.data.unlimitedUntil), so an
  // invited lawyer's "Unlimited until" must wait for the allowance query too, not just plans.
  const showSkeleton = useDelayedLoading(plans.isLoading || allowance.isLoading)

  const day = (iso: string) => new Date(iso).toLocaleDateString(dateLocale, { day: "numeric", month: "long", year: "numeric" })
  const dayTime = (iso: string) => new Date(iso).toLocaleString(dateLocale, { day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "numeric" })

  if (tenantCode === "PH") return null

  const data = plans.data
  const status = data ? subscriptionStatus(data, allowance.data?.unlimitedUntil) : null
  const current = data?.plans.find((p) => p.code === data.currentPlanCode)
  const scheduled = status?.kind === "scheduled" ? data?.plans.find((p) => p.code === status.planCode) : undefined

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xl ring-1 shadow-black/20 ring-black/5 dark:ring-white/[0.06]">
      <div className="border-b border-border px-6 py-5 md:px-8">
        <h2 className="font-['Libre_Caslon_Text',serif] text-[22px] text-foreground">{t("subscription.heading")}</h2>
      </div>

      <div className="flex flex-col gap-4 px-6 py-5 md:px-8">
        {showSkeleton ? (
          <Skeleton className="h-9 w-64" />
        ) : plans.isError || !data || !status ? (
          <ErrorState message={t("subscription.loadFailed")} retryLabel={t("subscription.retry")} onRetry={() => plans.refetch()} />
        ) : (
          <>
            {status.kind === "renews" || status.kind === "scheduled" ? (
              <div>
                <p className="flex items-baseline gap-1.5 text-[16px] font-semibold text-foreground">
                  {current?.name ?? data.currentPlanCode}
                  {current && (
                    <span className="text-[13px] font-normal text-muted-foreground">
                      {formatPrice(current.price, { locale: priceLocale })}
                      {t("plan.perMonth")}
                    </span>
                  )}
                </p>
                <p className="mt-1 text-[13px] text-muted-foreground">
                  {status.kind === "scheduled"
                    ? t("planChange.subtitleScheduled", { current: current?.name ?? data.currentPlanCode, plan: scheduled?.name ?? status.planCode, date: day(status.renewsAt) })
                    : t("planChange.subtitle", { current: current?.name ?? data.currentPlanCode, date: day(status.renewsAt) })}
                </p>
              </div>
            ) : status.kind === "unlimited" ? (
              <p className="text-[13px] text-foreground">{tCommon("userMenu.aiUnlimitedUntil", { date: day(status.until) })}</p>
            ) : status.kind === "trialEnded" ? (
              <p className="text-[13px] text-foreground">{t("plansPage.trialEnded")}</p>
            ) : status.kind === "trial" ? (
              <p className="text-[13px] text-foreground">{t("plansPage.trialEndsOn", { date: dayTime(status.endsAt) })}</p>
            ) : (
              <p className="text-[13px] text-muted-foreground">{t("plansPage.subtitle")}</p>
            )}

            <Button asChild variant="outline" className="self-start">
              <Link href="/homepage/plans">{t("subscription.manage")}</Link>
            </Button>
          </>
        )}
      </div>
    </section>
  )
}
