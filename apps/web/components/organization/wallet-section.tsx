"use client"

import { useEffect, useRef, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Landmark } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { useDelayedLoading } from "@workspace/ui/hooks/use-delayed-loading"
import { ErrorState } from "@/components/error-state"
import { useTenantCodeHint } from "@/components/tenant-code-provider"
import { getTenantCodeConfig } from "@/config/tenant-codes"
import { Pagination } from "@/components/ui/pagination"
import { useDateLocale } from "@/lib/i18n/date-locale"
import { generateId } from "@/lib/id"
import { amountPlaceholder, currencyDecimals, currencySymbol, formatMoney, toMinor } from "@/lib/money"
import type { EarningStatus, WithdrawalStatus } from "@/lib/client-handoff"
import { OWN_WORKSPACE_ID } from "@/lib/store/auth.store"
import {
  WALLET_PAGE_SIZE,
  useRefreshPayoutAccountMutation,
  useStartPayoutOnboardingMutation,
  useWalletEarningsQuery,
  useWalletQuery,
  useWalletWithdrawalsQuery,
  useWithdrawMutation,
} from "@/lib/organizations/wallet"

/** The query parameter Stripe's onboarding comes back with, so the page reads the account again. */
const PAYOUTS_RETURN = "payouts"

const EARNING_TONE: Record<EarningStatus, "neutral" | "success" | "danger"> = { PENDING: "neutral", AVAILABLE: "success", REVERSED: "danger" }
const WITHDRAWAL_TONE: Record<WithdrawalStatus, "neutral" | "success" | "danger" | "caution"> = {
  REQUESTED: "neutral",
  PROCESSING: "caution",
  PAID: "success",
  FAILED: "danger",
  REJECTED: "danger",
}

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex min-w-[150px] flex-1 flex-col gap-1 rounded-2xl border border-border bg-background px-4 py-3">
      <span className="text-[10px] font-semibold tracking-[1.2px] uppercase text-muted-foreground">{label}</span>
      <span className="font-display text-[22px] text-foreground tabular-nums">{value}</span>
      {note && <span className="text-[11px] text-muted-foreground">{note}</span>}
    </div>
  )
}

/**
 * The payee's earnings from client quotations (ilovelawyer-api's WalletSvc): each client payment
 * puts the lawyer's quote, less the platform fee, in PENDING for the tenant's hold, then it becomes available to withdraw
 * to the bank through Stripe Connect. Owners and Admins only for a firm, same as the API's
 * requireOrgRole(ADMIN). Removed from a solo lawyer's profile (ilovelawyer-api#836); still used on
 * the Organization page.
 */
export function WalletSection({ organizationId }: { organizationId: string }) {
  // On a site where clients pay lawyers directly (KR) there's nothing to earn or pay out here.
  if (getTenantCodeConfig(useTenantCodeHint()).paysLawyerDirectly) return <DirectPaymentNotice />
  return <WalletDetails organizationId={organizationId} />
}

/** In place of Earnings where clients pay lawyers directly: says so, once. */
function DirectPaymentNotice() {
  const { t } = useTranslation("organization")
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xl ring-1 shadow-black/20 ring-black/5 dark:ring-white/[0.06]">
      <div className="px-6 py-5 md:px-8">
        <h2 className="font-['Libre_Caslon_Text',serif] text-[22px] text-foreground">{t("wallet.direct.heading")}</h2>
        <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{t("wallet.direct.body")}</p>
      </div>
    </section>
  )
}

function WalletDetails({ organizationId }: { organizationId: string }) {
  const { t } = useTranslation("organization")
  const locale = useDateLocale()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const solo = organizationId === OWN_WORKSPACE_ID

  const wallet = useWalletQuery(organizationId)
  const [earningsPage, setEarningsPage] = useState(1)
  const [withdrawalsPage, setWithdrawalsPage] = useState(1)
  const earnings = useWalletEarningsQuery(organizationId, earningsPage)
  const withdrawals = useWalletWithdrawalsQuery(organizationId, withdrawalsPage)
  const onboarding = useStartPayoutOnboardingMutation(organizationId)
  const refresh = useRefreshPayoutAccountMutation(organizationId)
  const withdraw = useWithdrawMutation(organizationId)
  const showSkeleton = useDelayedLoading(wallet.isLoading)

  const [amount, setAmount] = useState("")
  const [amountError, setAmountError] = useState("")
  // The amount (pence) waiting on the lawyer's confirmation, or null when no withdrawal is being confirmed.
  const [confirming, setConfirming] = useState<number | null>(null)
  // One key per withdrawal the lawyer means to make, tied to its amount: a retry of the same amount
  // keeps it (so a lost response can't pay out twice), a different amount gets a new one (so it isn't
  // answered with the earlier withdrawal), and it's new once one has gone through.
  const [idempotency, setIdempotency] = useState<{ key: string; amountMinor: number | null }>(() => ({ key: generateId(), amountMinor: null }))

  // Back from Stripe's onboarding pages: read the account again, once, then drop the marker from the URL.
  const returned = searchParams.get(PAYOUTS_RETURN) === "return"
  const { mutate: refreshAccount } = refresh
  const handledReturn = useRef(false)
  useEffect(() => {
    if (!returned || handledReturn.current) return
    handledReturn.current = true
    refreshAccount(undefined, { onError: (err) => toast.error(err instanceof Error ? err.message : t("wallet.error")) })
    const params = new URLSearchParams(searchParams.toString())
    params.delete(PAYOUTS_RETURN)
    router.replace(params.size ? `${pathname}?${params.toString()}` : pathname)
  }, [returned, refreshAccount, searchParams, router, pathname, t])

  const date = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" })

  function setUpPayouts() {
    const returnUrl = `${window.location.origin}${pathname}?${PAYOUTS_RETURN}=return`
    onboarding.mutate(returnUrl, {
      onSuccess: (result) => {
        if (result.url) window.location.assign(result.url)
        else toast.success(t("wallet.payouts.ready"))
      },
      onError: (err) => toast.error(err instanceof Error ? err.message : t("wallet.error")),
    })
  }

  // Checks the amount, then asks the lawyer to confirm it before anything moves.
  function submitWithdrawal(e: React.FormEvent) {
    e.preventDefault()
    const data = wallet.data
    if (!data) return
    const value = Number(amount)
    // In the wallet's currency: pence on UK, whole won on KR.
    const amountMinor = toMinor(value, data.currency)
    if (!Number.isFinite(value) || amountMinor <= 0 || (currencyDecimals(data.currency) === 0 && !Number.isInteger(value))) return setAmountError(t("wallet.withdraw.invalid"))
    if (amountMinor < data.minWithdrawal.amountMinor) return setAmountError(t("wallet.withdraw.belowMinimum", { min: formatMoney(data.minWithdrawal.amountMinor, data.minWithdrawal.currency) }))
    if (amountMinor > data.balances.available.amountMinor) return setAmountError(t("wallet.withdraw.tooMuch", { available: formatMoney(data.balances.available.amountMinor, data.balances.available.currency) }))
    setConfirming(amountMinor)
  }

  function confirmWithdrawal() {
    if (confirming === null) return
    const key = idempotency.amountMinor === confirming ? idempotency.key : generateId()
    setIdempotency({ key, amountMinor: confirming })
    withdraw.mutate(
      { amountMinor: confirming, currency: wallet.data?.currency ?? "GBP", idempotencyKey: key },
      {
        onSuccess: (result) => {
          setConfirming(null)
          setAmount("")
          setIdempotency({ key: generateId(), amountMinor: null })
          // The amount the API says it withdrew, which is what happened even if it isn't what was typed.
          const amount = formatMoney(result.amount.amountMinor, result.amount.currency)
          if (result.status === "FAILED") toast.error(result.failureReason ?? t("wallet.withdraw.failed"))
          else toast.success(result.status === "PAID" ? t("wallet.withdraw.paid", { amount }) : t("wallet.withdraw.processing", { amount }))
        },
        onError: (err) => {
          setConfirming(null)
          toast.error(err instanceof Error ? err.message : t("wallet.error"))
        },
      }
    )
  }

  const data = wallet.data
  const account = data?.payoutAccount
  // Won wallets can't be paid out yet: earnings still build up, but there's nothing to set up or withdraw.
  const payoutsOff = account?.available === false
  const canWithdraw = !payoutsOff && !!account?.payoutsEnabled
  const earningRows = earnings.data?.data ?? []
  const withdrawalRows = withdrawals.data?.data ?? []
  const pageLabels = { previous: t("auditLog.previous"), next: t("auditLog.next") }

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xl ring-1 shadow-black/20 ring-black/5 dark:ring-white/[0.06]">
      <div className="border-b border-border px-6 py-5 md:px-8">
        <h2 className="font-['Libre_Caslon_Text',serif] text-[22px] text-foreground">{t("wallet.heading")}</h2>
        <p className="mt-0.5 text-[13px] text-muted-foreground">{t(solo ? "wallet.subheadingSolo" : "wallet.subheading")}</p>
      </div>

      {showSkeleton ? (
        <div className="flex flex-col gap-3 px-6 py-5 md:px-8">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-9 w-64" />
        </div>
      ) : wallet.isError || !data ? (
        <div className="px-6 py-5 md:px-8">
          <ErrorState message={t("wallet.error")} retryLabel={t("wallet.retry")} onRetry={() => wallet.refetch()} />
        </div>
      ) : (
        <div className="flex flex-col gap-5 px-6 py-5 md:px-8">
          <div className="flex flex-wrap gap-3">
            <Tile label={t("wallet.balances.available")} value={formatMoney(data.balances.available.amountMinor, data.balances.available.currency)} />
            <Tile
              label={t("wallet.balances.pending")}
              value={formatMoney(data.balances.pending.amountMinor, data.balances.pending.currency)}
              note={data.earningsHoldDays !== null ? t("wallet.balances.pendingNote", { days: data.earningsHoldDays }) : undefined}
            />
            <Tile label={t("wallet.balances.reserved")} value={formatMoney(data.balances.reserved.amountMinor, data.balances.reserved.currency)} />
            <Tile label={t("wallet.balances.withdrawn")} value={formatMoney(data.balances.withdrawn.amountMinor, data.balances.withdrawn.currency)} />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-background px-4 py-3">
            <div className="flex items-center gap-3">
              <Landmark className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
              <p className="text-[13px] text-foreground">
                {payoutsOff ? t("wallet.payouts.unavailable") : account?.payoutsEnabled ? t("wallet.payouts.enabled") : account?.connected ? t("wallet.payouts.unfinished") : t("wallet.payouts.none")}
              </p>
            </div>
            {!payoutsOff && !account?.payoutsEnabled && (
              <Button type="button" variant="accent" isPending={onboarding.isPending} onClick={setUpPayouts}>
                {account?.connected ? t("wallet.payouts.finish") : t("wallet.payouts.setUp")}
              </Button>
            )}
            {!payoutsOff && account?.payoutsEnabled && account.provider === "STRIPE" && (
              <Button type="button" variant="outline" isPending={onboarding.isPending} onClick={setUpPayouts}>
                {t("wallet.payouts.update")}
              </Button>
            )}
          </div>

          <form onSubmit={submitWithdrawal} noValidate className="flex flex-col gap-1.5">
            <label htmlFor="wallet-withdraw-amount" className="text-[10px] font-semibold tracking-[1.2px] uppercase text-muted-foreground">
              {t("wallet.withdraw.label")}
            </label>
            <div className="flex flex-wrap gap-2">
              <div className={`flex min-w-[200px] flex-1 items-center gap-2 rounded-full border bg-background px-4 focus-within:border-foreground ${amountError ? "border-red-500" : "border-border"}`}>
                <span className="text-sm text-muted-foreground" aria-hidden="true">
                  {currencySymbol(data.currency)}
                </span>
                <input
                  id="wallet-withdraw-amount"
                  inputMode="decimal"
                  value={amount}
                  placeholder={amountPlaceholder(data.currency)}
                  aria-invalid={!!amountError}
                  aria-describedby="wallet-withdraw-hint"
                  disabled={!canWithdraw}
                  onChange={(e) => {
                    setAmount(e.target.value.replace(/[^\d.]/g, ""))
                    setAmountError("")
                  }}
                  className="h-10 min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none tabular-nums"
                />
              </div>
              <Button type="submit" variant="accent" isPending={withdraw.isPending} disabled={!canWithdraw || data.balances.available.amountMinor <= 0}>
                {t("wallet.withdraw.submit")}
              </Button>
            </div>
            <p id="wallet-withdraw-hint" className={`text-xs ${amountError ? "text-red-600" : "text-muted-foreground"}`}>
              {amountError ||
                (payoutsOff
                  ? t("wallet.withdraw.unavailable")
                  : account?.payoutsEnabled
                    ? t("wallet.withdraw.hint", { min: formatMoney(data.minWithdrawal.amountMinor, data.minWithdrawal.currency) })
                    : t("wallet.withdraw.needsPayouts"))}
            </p>
          </form>

          <Dialog open={confirming !== null} onOpenChange={(open) => !open && !withdraw.isPending && setConfirming(null)}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t("wallet.withdraw.confirmTitle", { amount: formatMoney(confirming ?? 0, data.currency) })}</DialogTitle>
                <DialogDescription>{t("wallet.withdraw.confirmDescription")}</DialogDescription>
              </DialogHeader>
              <dl className="flex flex-col divide-y divide-border rounded-2xl border border-border text-[13px]">
                <div className="flex items-center justify-between gap-4 px-4 py-2.5">
                  <dt className="text-muted-foreground">{t("wallet.withdraw.confirmAmount")}</dt>
                  <dd className="font-semibold text-foreground tabular-nums">{formatMoney(confirming ?? 0, data.currency)}</dd>
                </div>
                <div className="flex items-center justify-between gap-4 px-4 py-2.5">
                  <dt className="text-muted-foreground">{t("wallet.withdraw.confirmLeft")}</dt>
                  <dd className="text-foreground tabular-nums">{formatMoney(data.balances.available.amountMinor - (confirming ?? 0), data.currency)}</dd>
                </div>
              </dl>
              {confirming === data.balances.available.amountMinor && <p className="text-[13px] text-muted-foreground">{t("wallet.withdraw.confirmAll")}</p>}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setConfirming(null)} disabled={withdraw.isPending}>
                  {t("wallet.withdraw.confirmCancel")}
                </Button>
                <Button type="button" variant="accent" isPending={withdraw.isPending} onClick={confirmWithdrawal}>
                  {t("wallet.withdraw.confirmSubmit", { amount: formatMoney(confirming ?? 0, data.currency) })}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <div className="flex flex-col gap-2">
            <h3 className="text-[13px] font-semibold text-foreground">{t("wallet.earnings.heading")}</h3>
            {earningRows.length === 0 ? (
              <p className="text-[13px] text-muted-foreground">{t("wallet.earnings.empty")}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-[13px]">
                  <thead>
                    <tr className="text-left text-[10px] font-semibold tracking-[1.2px] uppercase text-muted-foreground">
                      <th className="py-2 pr-3 font-semibold">{t("wallet.earnings.date")}</th>
                      <th className="py-2 pr-3 font-semibold">{t("wallet.earnings.clientPaid")}</th>
                      <th className="py-2 pr-3 font-semibold">{t("wallet.earnings.yours")}</th>
                      <th className="py-2 pr-3 font-semibold">{t("wallet.earnings.status")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {earningRows.map((e) => (
                      <tr key={e.id} className="border-t border-border">
                        <td className="py-2 pr-3 text-muted-foreground">{date(e.createdAt)}</td>
                        <td className="py-2 pr-3 tabular-nums">{formatMoney(e.gross.amountMinor, e.gross.currency)}</td>
                        <td className="py-2 pr-3 tabular-nums font-semibold">
                          {formatMoney(e.net.amountMinor - e.reversed.amountMinor, e.net.currency)}
                          {e.reversed.amountMinor > 0 && <span className="ml-1 font-normal text-muted-foreground">{t("wallet.earnings.refunded", { amount: formatMoney(e.reversed.amountMinor, e.reversed.currency) })}</span>}
                        </td>
                        <td className="py-2 pr-3">
                          <Badge tone={EARNING_TONE[e.status]} shape="pill">
                            {e.disputed ? t("wallet.earnings.disputed") : t(`wallet.earnings.statuses.${e.status}`)}
                          </Badge>
                          {e.status === "PENDING" && !e.disputed && (
                            <span className="ml-2 text-[11px] text-muted-foreground">
                              {e.availableAt ? t("wallet.earnings.availableOn", { date: date(e.availableAt) }) : t("wallet.earnings.heldUntilClose")}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Pagination page={earningsPage} totalPages={Math.ceil((earnings.data?.total ?? 0) / WALLET_PAGE_SIZE)} onPageChange={setEarningsPage} labels={pageLabels} />
          </div>

          <div className="flex flex-col gap-2">
            <h3 className="text-[13px] font-semibold text-foreground">{t("wallet.withdrawals.heading")}</h3>
            {withdrawalRows.length === 0 ? (
              <p className="text-[13px] text-muted-foreground">{t("wallet.withdrawals.empty")}</p>
            ) : (
              <ul className="flex flex-col">
                {withdrawalRows.map((w) => (
                  <li key={w.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-border py-2 text-[13px]">
                    <span className="text-muted-foreground">{date(w.createdAt)}</span>
                    <span className="tabular-nums font-semibold">{formatMoney(w.amount.amountMinor, w.amount.currency)}</span>
                    <span className="flex items-center gap-2">
                      <Badge tone={WITHDRAWAL_TONE[w.status]} shape="pill">
                        {t(`wallet.withdrawals.statuses.${w.status}`)}
                      </Badge>
                      {w.failureReason && <span className="text-[11px] text-muted-foreground">{w.failureReason}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <Pagination page={withdrawalsPage} totalPages={Math.ceil((withdrawals.data?.total ?? 0) / WALLET_PAGE_SIZE)} onPageChange={setWithdrawalsPage} labels={pageLabels} />
          </div>
        </div>
      )}
    </section>
  )
}
