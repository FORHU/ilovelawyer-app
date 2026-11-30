"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Lock, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { PageShell } from "@/components/page-shell";
import { AddCardModal } from "@/components/client-requests/add-card-modal";
import { AnonymisedIntake } from "@/components/client-requests/anonymised-intake";
import { ConfirmPassModal } from "@/components/client-requests/confirm-pass-modal";
import { DirectConsultation } from "@/components/client-requests/direct-consultation";
import { ClientFile } from "@/components/client-requests/client-file";
import { ConfirmAcceptModal } from "@/components/client-requests/confirm-accept-modal";
import { CloseEngagementModal } from "@/components/client-requests/close-engagement-modal";
import { EngagementAiMeter } from "@/components/client-requests/engagement-ai-budget";
import { EngagementInvoice } from "@/components/client-requests/engagement-invoice";
import { EngagementMessages } from "@/components/client-requests/engagement-messages";
import { claimEndedKey } from "@/lib/client-requests/claim-ended";
import { RequestStepper } from "@/components/client-requests/request-stepper";
import { RequestTags } from "@/components/client-requests/request-tags";
import { ErrorState } from "@/components/error-state";
import { CONTENT_WIDTH_LG } from "@/lib/layout-constants";
import type { QuoteType } from "@/lib/client-handoff";
import { useClaimClientRequestMutation, usePassClientRequestMutation } from "@/lib/client-requests/inbox";
import {
  useClientRequestQuery,
  useCloseClientRequestMutation,
  useCopyClientRequestCaseMutation,
  useQuoteClientRequestMutation,
  useRetryClientRequestChargeMutation,
  useWithdrawQuotationMutation,
} from "@/lib/client-requests/detail";
import { QUOTE_DEFAULT_VALIDITY_DAYS, QUOTE_MAX_VALIDITY_DAYS, dateInputValue, endOfDayIso, formatRate, platformFeeOf } from "@/lib/client-requests/quote-terms";
import type { ClientRequestForLawyer } from "@/lib/client-requests/types";
import { formatCountdown, useCountdown } from "@/lib/client-requests/use-countdown";
import { amountPlaceholder, currencyDecimals, currencySymbol, formatMoney, toMinor } from "@/lib/money";
import { useClientRequestProfileQuery } from "@/lib/client-requests/profile";
import { useEnterSharedWorkspace } from "@/lib/organizations/mutations";
import { useCardSetupReturn } from "@/lib/organizations/use-card-setup-return";
import { PLANS_PATH, toastPassError, toastRequestError } from "@/lib/client-requests/plan-errors";
import { isNotFoundError } from "@/lib/fetch";
import { useAuthStore } from "@/lib/store/auth.store";
import { useDateLocale } from "@/lib/i18n/date-locale";
import { Button } from "@workspace/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog";
import { EmptyState } from "@workspace/ui/components/empty-state";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";
import { useDelayedLoading } from "@workspace/ui/hooks/use-delayed-loading";
import { cn } from "@workspace/ui/lib/utils";

const CARD = "rounded-2xl border border-border bg-card p-5";
const LABEL = "text-[10px] font-semibold tracking-[1.2px] uppercase text-muted-foreground";
const QUOTE_FORM_ID = "client-request-quote-form";
const TWO_HOURS_MS = 2 * 3_600_000;

/** Counts down a claim's 24h hold; turns amber in the last two hours. */
function HeldTimer({ until }: { until: number }) {
  const { t } = useTranslation("client-request");
  const remaining = useCountdown(until);
  const urgent = remaining < TWO_HOURS_MS;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[10px] font-semibold tracking-[1.2px] uppercase tabular-nums",
        urgent ? "border-red-500/40 bg-red-500/10 text-red-600" : "border-border text-foreground"
      )}
    >
      {t("detail.heldForYou", { time: formatCountdown(remaining) })}
    </span>
  );
}

/** "6 November 2026", in the app's language. */
function useLongDate() {
  const locale = useDateLocale();
  return (iso: string) => new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" });
}

/** A quote amount the form can send: a fixed fee needs more than 0, a first consultation may be
 * free (0). Never left blank, which Number() would read as 0. Whole won only on KR. */
function quoteAmountOk(amount: string, type: QuoteType, currency: string): boolean {
  const value = Number(amount);
  if (amount.trim() === "" || !Number.isFinite(value)) return false;
  if (currencyDecimals(currency) === 0 && !Number.isInteger(value)) return false;
  return type === "FIRST_CONSULTATION" ? value >= 0 : value > 0;
}

function QuoteForm({ request }: { request: ClientRequestForLawyer }) {
  const { t } = useTranslation("client-request");
  const id = request.id;
  const quote = useQuoteClientRequestMutation(id);
  const [type, setType] = useState<QuoteType>("FIXED_FEE");
  // Starts at the lawyer's own first-consultation fee from their Lawyer Application, until they type;
  // empty when they haven't set one, so the price is always theirs.
  const profile = useClientRequestProfileQuery(true);
  const [typedAmount, setTypedAmount] = useState<string | null>(null);
  const fee = profile.data?.firstConsultationFee;
  // The site's currency (GBP on UK, KRW on KR): the API gives its terms in it.
  const currency = request.quoteTerms.minPlatformFee.currency;
  const decimals = currencyDecimals(currency);
  const amount = typedAmount ?? (fee?.currency === currency ? (fee.amountMinor / 10 ** decimals).toFixed(decimals) : "");
  const [message, setMessage] = useState("");
  const [amountError, setAmountError] = useState(false);
  // The lawyer's own expiry: the client accepts and pays before the end of this day.
  const [expiry, setExpiry] = useState(() => dateInputValue(QUOTE_DEFAULT_VALIDITY_DAYS));
  const [expiryError, setExpiryError] = useState(false);

  const validUntil = useLongDate();
  const previewAmount = Number(amount);
  const hasPreviewAmount = quoteAmountOk(amount, type, currency);
  // What the lawyer types is what the client pays; the platform fee comes out of it.
  const quotedMinor = hasPreviewAmount ? toMinor(previewAmount, currency) : 0;
  // Where the client pays the lawyer directly (KR) there's no platform fee to preview.
  const direct = !!request.paysLawyerDirectly;
  const platformFeeMinor = direct ? 0 : platformFeeOf(quotedMinor, request.quoteTerms);
  const expiresAt = endOfDayIso(expiry);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const value = Number(amount);
    // What the preview shows is what the client is sent: a real amount, or £0 for a free first consultation.
    if (!quoteAmountOk(amount, type, currency)) return setAmountError(true);
    if (!expiresAt || expiry < dateInputValue(0) || expiry > dateInputValue(QUOTE_MAX_VALIDITY_DAYS)) return setExpiryError(true);
    const amountMinor = toMinor(value, currency);
    quote.mutate(
      { type, amount: { amountMinor, currency: currency as "GBP" }, message: message.trim(), expiresAt },
      {
        onSuccess: () => toast.success(t("detail.quote.sent")),
        onError: (err) => toast.error(err instanceof Error ? err.message : t("loadError")),
      }
    );
  }

  return (
    <section className={cn(CARD, "flex flex-col gap-4")}>
      <h2 className="text-[15px] font-semibold text-foreground">{t("detail.quote.title")}</h2>
      <form id={QUOTE_FORM_ID} onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <div role="radiogroup" className="flex gap-1 rounded-full bg-muted p-1">
          {(["FIXED_FEE", "FIRST_CONSULTATION"] as const).map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={type === option}
              onClick={() => setType(option)}
              className={cn(
                "flex-1 cursor-pointer rounded-full py-2 text-[10px] font-semibold tracking-[1.2px] uppercase transition-colors",
                type === option ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {option === "FIXED_FEE" ? t("detail.quote.fixed") : t("detail.quote.consultation")}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="quote-amount" className={LABEL}>
            {t("detail.quote.amount")}
          </label>
          <div className={cn("flex items-center gap-2 rounded-full border bg-background px-4 focus-within:border-foreground", amountError ? "border-red-500" : "border-border")}>
            <span className="text-sm text-muted-foreground" aria-hidden="true">
              {currencySymbol(currency)}
            </span>
            <input
              id="quote-amount"
              inputMode={decimals === 0 ? "numeric" : "decimal"}
              value={amount}
              placeholder={amountPlaceholder(currency)}
              aria-invalid={amountError}
              onChange={(e) => {
                setTypedAmount(e.target.value.replace(decimals === 0 ? /[^\d]/g : /[^\d.]/g, ""));
                setAmountError(false);
              }}
              className="h-10 min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none"
            />
            <span className={LABEL}>{t("detail.quote.incVat")}</span>
          </div>
          {amountError && <p className="text-xs text-red-600">{t(type === "FIRST_CONSULTATION" ? "detail.quote.amountInvalidConsultation" : "detail.quote.amountInvalid")}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="quote-expiry" className={LABEL}>
            {t("detail.quote.expiresAt")}
          </label>
          <input
            id="quote-expiry"
            type="date"
            value={expiry}
            min={dateInputValue(0)}
            max={dateInputValue(QUOTE_MAX_VALIDITY_DAYS)}
            aria-invalid={expiryError}
            aria-describedby="quote-expiry-hint"
            onChange={(e) => {
              setExpiry(e.target.value);
              setExpiryError(false);
            }}
            className={cn("h-10 rounded-full border bg-background px-4 text-sm text-foreground outline-none focus:border-foreground", expiryError ? "border-red-500" : "border-border")}
          />
          <p id="quote-expiry-hint" className={cn("text-xs", expiryError ? "text-red-600" : "text-muted-foreground")}>
            {expiryError ? t("detail.quote.expiryInvalid", { days: QUOTE_MAX_VALIDITY_DAYS }) : t("detail.quote.expiresHint", { days: QUOTE_MAX_VALIDITY_DAYS })}
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="quote-message" className={LABEL}>
            {t("detail.quote.message")}
          </label>
          <textarea
            id="quote-message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={2000}
            rows={4}
            className="w-full resize-none rounded-2xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none focus:border-foreground"
          />
          <p className="text-xs text-muted-foreground">{t("detail.quote.messageHint")}</p>
        </div>

        {/* What the client will be shown: the amount they pay, nothing added. Then, for the lawyer only, the platform fee deducted from it and what they receive. */}
        <div className="flex flex-col gap-2 rounded-2xl border border-dashed border-border px-4 py-3.5" aria-live="polite">
          <span className={LABEL}>{t("detail.quote.willSee")}</span>
          <span className="text-[13px] text-muted-foreground">{type === "FIXED_FEE" ? t("detail.quote.fixedQuote") : t("detail.quote.consultationQuote")}</span>
          <span className="font-display text-[30px] font-light leading-none tracking-[-0.02em] text-foreground">
            {hasPreviewAmount ? formatMoney(quotedMinor, currency) : t("detail.quote.amountPlaceholder")}
          </span>
          <div className="flex flex-col gap-1 text-[13px]">
            {!direct && (
              <div className="flex justify-between gap-3 text-muted-foreground">
                <span>
                  {t("detail.quote.platformFee", { rate: formatRate(request.quoteTerms.platformFeeBps), min: formatMoney(request.quoteTerms.minPlatformFee.amountMinor, request.quoteTerms.minPlatformFee.currency) })}
                </span>
                <span>{hasPreviewAmount ? `−${formatMoney(platformFeeMinor, currency)}` : "—"}</span>
              </div>
            )}
            <div className="flex justify-between gap-3 text-foreground">
              <span>{direct ? t("detail.quote.yourFeeDirect") : t("detail.quote.yourFee")}</span>
              <span className="font-semibold">{hasPreviewAmount ? formatMoney(quotedMinor - platformFeeMinor, currency) : "—"}</span>
            </div>
          </div>
          {expiresAt && <span className="text-xs text-muted-foreground">{t("detail.quote.validUntil", { date: validUntil(expiresAt) })}</span>}
          <span className="text-xs text-muted-foreground">{direct ? t("detail.quote.willSeeNoteDirect") : t("detail.quote.willSeeNote")}</span>
        </div>
      </form>
      <Tooltip>
        <TooltipTrigger asChild>
          {/* Wrapped so the tooltip still shows while the button is disabled for sending. */}
          <span className="block">
            <Button type="submit" form={QUOTE_FORM_ID} variant="accent" isPending={quote.isPending} className="h-12 w-full">
              {t("detail.quote.send")}
            </Button>
          </span>
        </TooltipTrigger>
        <TooltipContent>{t("detail.quote.sendTooltip")}</TooltipContent>
      </Tooltip>
    </section>
  );
}

function OpenRequestActions({ request }: { request: ClientRequestForLawyer }) {
  const { t } = useTranslation("client-request");
  const router = useRouter();
  const claim = useClaimClientRequestMutation();
  const pass = usePassClientRequestMutation();
  const [confirmingPass, setConfirmingPass] = useState(false);
  // Accept asks first, as in the inbox, so a stray click can't take the request.
  const [confirmingAccept, setConfirmingAccept] = useState(false);

  function confirmAccept() {
    claim.mutate(request.id, {
      onSettled: () => setConfirmingAccept(false),
      onError: (err) => {
        // Gone while the lawyer was deciding (the client deleted the case, or someone else took it):
        // say so plainly rather than with the API's "not found". The page itself shows it's gone.
        if (isNotFoundError(err)) toast.info(t("card.acceptGone"));
        else toastRequestError(err, { fallback: t("loadError"), choosePlan: t("choosePlan"), onChoosePlan: () => router.push(PLANS_PATH) });
      },
    });
  }

  return (
    <div className="flex gap-2.5">
      <Button type="button" variant="outline" className="flex-1" disabled={pass.isPending} onClick={() => setConfirmingPass(true)}>
        {t("card.pass")}
      </Button>
      <ConfirmPassModal
        open={confirmingPass}
        isPending={pass.isPending}
        onConfirm={(said) =>
          pass.mutate({ id: request.id, ...said }, {
            onSuccess: () => router.push("/homepage/client-requests"),
            onError: (err) => {
              setConfirmingPass(false);
              toastPassError(err, { gone: t("card.passGone"), fallback: t("card.passError"), choosePlan: t("choosePlan"), onChoosePlan: () => router.push(PLANS_PATH) });
              // Gone from the inbox: nothing left to do on this page.
              if (isNotFoundError(err)) router.push("/homepage/client-requests");
            },
          })
        }
        onClose={() => setConfirmingPass(false)}
      />
      <Button
        type="button"
        variant="accent"
        className="flex-1"
        isPending={claim.isPending}
        onClick={() => setConfirmingAccept(true)}
      >
        {t("card.accept")}
      </Button>
      <ConfirmAcceptModal open={confirmingAccept} isPending={claim.isPending} onConfirm={confirmAccept} onClose={() => setConfirmingAccept(false)} />
    </div>
  );
}

function QuotedCard({ request }: { request: ClientRequestForLawyer }) {
  const { t } = useTranslation("client-request");
  const withdraw = useWithdrawQuotationMutation(request.id);
  const validUntil = useLongDate();
  // Withdrawing ends the lawyer's claim for good, so it's confirmed first.
  const [confirmingWithdraw, setConfirmingWithdraw] = useState(false);
  if (!request.quote) return null;
  const quotation = request.quotation;
  return (
    <section className={CARD}>
      <div className={LABEL}>{t("detail.quote.sentTitle")}</div>
      <div className="mt-2 font-display text-[20px]">{formatMoney(quotation?.total.amountMinor ?? request.quote.amount.amountMinor, quotation?.total.currency ?? request.quote.amount.currency)}</div>
      {quotation && (
        <div className="mt-2 flex flex-col gap-1 text-[13px] text-muted-foreground">
          <span>
            {request.paysLawyerDirectly
              ? t("detail.quote.youReceiveDirect", { amount: formatMoney(quotation.total.amountMinor, quotation.total.currency) })
              : t("detail.quote.youReceive", { amount: formatMoney(quotation.serviceFee.amountMinor, quotation.serviceFee.currency), fee: formatMoney(quotation.platformFee.amountMinor, quotation.platformFee.currency) })}
          </span>
          <span>{t("detail.quote.validUntil", { date: validUntil(quotation.expiresAt) })}</span>
        </div>
      )}
      {request.quote.message && <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{request.quote.message}</p>}
      <p className="mt-3 text-[13px] text-muted-foreground">{request.paysLawyerDirectly ? t("detail.quote.sentDescriptionDirect") : t("detail.quote.sentDescription")}</p>
      {quotation?.status === "SENT" && request.status === "QUOTED" && (
        <Button type="button" variant="outline" className="mt-3" onClick={() => setConfirmingWithdraw(true)}>
          {t("detail.quote.withdraw")}
        </Button>
      )}
      <Dialog open={confirmingWithdraw} onOpenChange={(next) => !next && !withdraw.isPending && setConfirmingWithdraw(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("detail.quote.withdrawTitle")}</DialogTitle>
            <DialogDescription>{t("detail.quote.withdrawConfirm")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmingWithdraw(false)} disabled={withdraw.isPending}>
              {t("detail.quote.keepQuote")}
            </Button>
            <Button
              type="button"
              variant="accent"
              isPending={withdraw.isPending}
              onClick={() =>
                withdraw.mutate(undefined, {
                  onSuccess: () => {
                    setConfirmingWithdraw(false);
                    toast.success(t("detail.quote.withdrawn"));
                  },
                  onError: (err) => toast.error(err instanceof Error ? err.message : t("loadError")),
                })
              }
            >
              {t("detail.quote.withdraw")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function ConfirmedCard({ request }: { request: ClientRequestForLawyer }) {
  const { t } = useTranslation("client-request");
  const retry = useRetryClientRequestChargeMutation(request.id);
  const validUntil = useLongDate();
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const failed = request.charge?.status === "FAILED";
  // Quotation payments: the client accepted and is paying, or has just paid; nothing is charged to
  // the lawyer. Only a request accepted before quotation payments has a per-case fee (a charge).
  if (!request.charge && request.quotation) {
    const quotation = request.quotation;
    const accepted = quotation.acceptedAmount ?? quotation.total;
    const total = formatMoney(accepted.amountMinor, accepted.currency);
    return (
      <section className={CARD}>
        <div className={LABEL}>{t("detail.confirmed.acceptedTitle")}</div>
        <p className="mt-2 text-[13px] text-muted-foreground">
          {quotation.status === "PAID"
            ? t("detail.confirmed.paid", { total })
            : t("detail.confirmed.awaitingPayment", { total, date: validUntil(quotation.expiresAt) })}
        </p>
      </section>
    );
  }
  return (
    <section className={CARD}>
      <div className={LABEL}>{t("detail.confirmed.title")}</div>
      <p className="mt-2 text-[13px] text-muted-foreground">{failed ? request.charge?.failureReason ?? t("detail.confirmed.failed") : t("detail.confirmed.description")}</p>
      {failed && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" variant="accent" isPending={retry.isPending} onClick={() => retry.mutate(undefined, { onError: (err) => toast.error(err instanceof Error ? err.message : t("loadError")) })}>
            {t("detail.confirmed.retry")}
          </Button>
          {/* No card, or a declined one: add or change it here, and the charge is retried on the way back. */}
          <Button type="button" variant="outline" onClick={() => setCardModalOpen(true)}>
            {t("detail.confirmed.addCard")}
          </Button>
        </div>
      )}
      <AddCardModal open={cardModalOpen} onClose={() => setCardModalOpen(false)} extraReturnParams={{ retryCharge: "1" }} />
    </section>
  );
}

/** The lawyer's "the work is finished" on an open engagement: waiting on the client (and when it
 * closes by itself), or the client's last "it isn't finished yet", with what's left. */
function CompletionBanner({ completion }: { completion: NonNullable<NonNullable<ClientRequestForLawyer["engagement"]>["completion"]> }) {
  const { t } = useTranslation("client-request");
  const locale = useDateLocale();
  const day = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" });
  if (completion.requestedAt) {
    return (
      <div role="status" className="flex flex-col gap-1 rounded-xl border border-amber-500/30 bg-amber-500/5 px-3.5 py-3 text-[13px]">
        <div className="font-semibold text-foreground">{t("detail.engaged.completion.waiting")}</div>
        <div className="text-muted-foreground">
          {completion.autoClosesAt
            ? t("detail.engaged.completion.waitingHint", { asked: day(completion.requestedAt), closes: day(completion.autoClosesAt) })
            : t("detail.engaged.completion.asked", { asked: day(completion.requestedAt) })}
        </div>
      </div>
    );
  }
  if (completion.declinedAt) {
    return (
      <div role="status" className="flex flex-col gap-1 rounded-xl border border-red-500/30 bg-red-500/5 px-3.5 py-3 text-[13px]">
        <div className="font-semibold text-foreground">{t("detail.engaged.completion.declined", { date: day(completion.declinedAt) })}</div>
        {completion.declineReason && <p className="whitespace-pre-wrap break-words text-muted-foreground">{completion.declineReason}</p>}
        <div className="text-[12px] text-muted-foreground">{t("detail.engaged.completion.declinedHint")}</div>
      </div>
    );
  }
  return null;
}

function EngagedCard({ request }: { request: ClientRequestForLawyer }) {
  const { t } = useTranslation("client-request");
  const router = useRouter();
  const copy = useCopyClientRequestCaseMutation(request.id);
  const close = useCloseClientRequestMutation(request.id);
  const enterSharedWorkspace = useEnterSharedWorkspace();
  const [closing, setClosing] = useState(false);
  if (!request.engagement) return null;
  const engagement = request.engagement;

  // The case is the client's, in their workspace: open it there read-only, the way a case shared to
  // view opens (SharedCasesList), not in the lawyer's own workspace, where it isn't.
  const openCase = () => {
    enterSharedWorkspace({ id: engagement.workspaceId, ownerName: engagement.clientName });
    router.push(`/homepage/case-portfolio/${engagement.caseId}`);
  };

  return (
    <section className={cn(CARD, "flex flex-col gap-4")}>
      <div>
        <div className={LABEL}>{t("detail.engaged.client")}</div>
        <div className="mt-1 text-[15px] font-semibold text-foreground">{request.engagement.clientName}</div>
      </div>
      {engagement.completion && <CompletionBanner completion={engagement.completion} />}
      {request.paysLawyerDirectly && <p className="rounded-2xl border border-border px-4 py-3 text-[13px] leading-relaxed text-muted-foreground">{t("detail.engaged.paidDirectly")}</p>}
      <EngagementAiMeter requestId={request.id} />
      <EngagementInvoice requestId={request.id} />
      <div className="flex flex-wrap gap-2">
        <EngagementMessages requestId={request.id} clientName={request.engagement.clientName} closed={false} />
        <Button type="button" variant="outline" onClick={openCase}>
          {t("detail.engaged.openCase")}
        </Button>
        {!request.engagement.copyCaseId && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="outline"
                isPending={copy.isPending}
                onClick={() =>
                  copy.mutate(undefined, {
                    // The copy is a case of their own: the plan's case limit (or an ended trial) can refuse it.
                    onError: (err) => toastRequestError(err, { fallback: t("loadError"), choosePlan: t("choosePlan"), onChoosePlan: () => router.push(PLANS_PATH) }),
                  })
                }
              >
                {copy.isPending ? t("detail.engaged.copying") : t("detail.engaged.copy")}
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t("detail.engaged.copy")}</TooltipContent>
          </Tooltip>
        )}
      </div>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="outline"
            className="self-start border-red-500/30 text-[11px] font-semibold tracking-[1.2px] uppercase text-red-600 hover:border-red-500/60 hover:bg-red-500/5"
            onClick={() => setClosing(true)}
          >
            {t("detail.engaged.close")}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{t("detail.engaged.closeTooltip")}</TooltipContent>
      </Tooltip>
      <CloseEngagementModal
        open={closing}
        isPending={close.isPending}
        // An older API leaves `paid` out: ask for the outcome anyway, which it ignores.
        paid={engagement.paid ?? true}
        maxClaimMinor={request.quotation?.serviceFee.amountMinor ?? 0}
        currency={request.quotation?.serviceFee.currency ?? request.quoteTerms.minPlatformFee.currency}
        completionPending={!!engagement.completion?.requestedAt}
        onClose={() => setClosing(false)}
        onConfirm={(input) =>
          close.mutate(input, {
            onSuccess: (after) => {
              setClosing(false);
              // "The work is finished" doesn't close it: it waits on the client.
              if (after.status === "ENGAGED") toast.success(t("detail.engaged.completion.sent"));
            },
            onError: (err) => toast.error(err instanceof Error ? err.message : t("loadError")),
          })
        }
      />
    </section>
  );
}

/** The lawyer's own Lawyer Exit, once they closed saying they couldn't continue: where the client's
 * refund stands, and so when their earning (what's left of it) is released. */
function ExitSummary({ exit }: { exit: NonNullable<NonNullable<ClientRequestForLawyer["engagement"]>["exit"]> }) {
  const { t } = useTranslation("client-request");
  return (
    <div className="flex flex-col gap-1 rounded-xl bg-muted/50 px-3.5 py-3 text-[13px]">
      <div className="font-semibold text-foreground">{t(`detail.closed.exit.status.${exit.status}`)}</div>
      <div className="text-muted-foreground">
        {t(`closeEngagement.reasons.${exit.reason}`)}
        {exit.claimed && ` · ${t("detail.closed.exit.claimed", { amount: formatMoney(exit.claimed.amountMinor, exit.claimed.currency) })}`}
        {exit.refunded.amountMinor > 0 && ` · ${t("detail.closed.exit.refunded", { amount: formatMoney(exit.refunded.amountMinor, exit.refunded.currency) })}`}
      </div>
    </div>
  );
}

function ClosedCard({ request }: { request: ClientRequestForLawyer }) {
  const { t } = useTranslation("client-request");
  return (
    <section className={cn(CARD, "flex flex-col items-start gap-3")}>
      <div className="text-[13px] text-muted-foreground">
        {request.engagement?.closedBy === "CLIENT"
          ? t("detail.closed.byClient")
          : request.engagement?.exit
            ? t("detail.closed.byLawyerExit")
            : request.engagement?.completion?.confirmedBy === "CLIENT"
              ? t("detail.closed.confirmedByClient")
              : request.engagement?.completion?.confirmedBy === "AUTO"
                ? t("detail.closed.confirmedAuto")
                : t("detail.closed.byLawyer")}
      </div>
      {request.engagement?.exit && <ExitSummary exit={request.engagement.exit} />}
      {/* The thread stays readable after close (ilovelawyer-api#517). */}
      {request.engagement && <EngagementMessages requestId={request.id} clientName={request.engagement.clientName} closed />}
      <EngagementInvoice requestId={request.id} className="self-stretch" />
    </section>
  );
}

/** The lawyer's thread with the client before hire (phase 5b): open while they're on the request,
 * read-only once their claim has ended. The client isn't named until they hire this lawyer. */
function ClientQuestionsCard({ requestId, ended }: { requestId: string; ended: boolean }) {
  const { t } = useTranslation("client-request");
  return (
    <section className={cn(CARD, "flex flex-col items-start gap-3")}>
      <div>
        <div className={LABEL}>{t("messages.beforeHireTitle")}</div>
        {!ended && <p className="mt-1 text-[13px] text-muted-foreground">{t("messages.beforeHireBody")}</p>}
      </div>
      <EngagementMessages requestId={requestId} beforeHire={!ended} ended={ended} />
    </section>
  );
}

/** Several lawyers (ilovelawyer-api, phase 5): the client hired another lawyer on the request, or
 * didn't choose one in time. Nothing was charged to this lawyer. */
/** Why this lawyer is no longer on the request (claimEndedKey): not chosen, given back, out of time,
 * declined or withdrawn. They can't accept it again: the API leaves them out of it. */
function ClaimEndedCard({ endedKey }: { endedKey: string }) {
  const { t } = useTranslation("client-request");
  return (
    <section className={cn(CARD, "flex flex-col items-start gap-2")}>
      <div className="text-[13px] text-muted-foreground">{t(`${endedKey}.body`)}</div>
    </section>
  );
}

function RequestDetail({ request }: { request: ClientRequestForLawyer }) {
  const { t } = useTranslation("client-request");
  // Several lawyers: a lawyer whose claim ended (the client chose someone else, or they left) no
  // longer holds the request, even though it has moved on to CONFIRMED or ENGAGED for another lawyer.
  const mine = request.claim?.byMe ? request.claim : null;
  const held = !!mine && (mine.outcome == null || mine.outcome === "ENGAGED");
  // Their claim ended (not chosen, given back, out of time, declined, withdrawn): say so, rather than
  // showing the request as it looks to the lawyers still on it.
  const endedKey = claimEndedKey(mine);
  // Phase 5b: the thread with the client opens on joining; once the claim ends it stays readable.
  const beforeHire = held && mine?.outcome == null;
  const claimEnded = !!endedKey;
  const lawyersOn = request.lawyersOn ?? 0;
  const beforeEngagement = held && (request.status === "CLAIMED" || request.status === "QUOTED" || request.status === "CONFIRMED");

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-col gap-3">
          <h1 className="font-display text-[26px] font-light leading-[1.1] tracking-[-0.02em] text-foreground sm:text-[clamp(30px,3.2vw,40px)]">
            {endedKey ? t(`${endedKey}.title`) : t(`detail.status.${request.status}`)}
          </h1>
          <RequestTags brief={request.brief} />
          {request.status === "ROUTED" && request.onlyForYou && !endedKey && <p className="text-[13px] text-muted-foreground">{t("detail.onlyForYou")}</p>}
          {request.status === "ROUTED" && lawyersOn > 0 && !endedKey && (
            <p className="text-[13px] text-muted-foreground">{t("detail.lawyersOn", { count: lawyersOn, max: request.maxLawyers ?? 3 })}</p>
          )}
        </div>
        {request.status === "CLAIMED" && request.claim?.claimExpiresAt && <HeldTimer until={new Date(request.claim.claimExpiresAt).getTime()} />}
      </div>

      <div className="mt-6">
        <RequestStepper request={request} />
      </div>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex flex-col gap-5">
          <section className={cn(CARD, "bg-muted/40")}>
            <p className="mb-3 flex items-center gap-2">
              <span className="rounded-full bg-foreground px-2 py-0.5 text-[10px] font-semibold tracking-[1px] text-background">{t("detail.ai")}</span>
              <span className={LABEL}>{t("detail.aiSummary")}</span>
            </p>
            <p className="text-[15px] leading-relaxed text-foreground">{request.brief.summary}</p>
          </section>

          {request.brief.intake && <AnonymisedIntake intake={request.brief.intake} />}

          {request.brief.clientNote && (
            <section className={cn(CARD, "bg-muted/40")}>
              <h2 className={cn(LABEL, "mb-2")}>{t("detail.clientNote")}</h2>
              <p className="text-[14px] leading-relaxed text-foreground">{request.brief.clientNote}</p>
            </section>
          )}

          {!endedKey && (!held || beforeEngagement) && (
            <div className="flex items-center gap-3 rounded-2xl border border-dashed border-border p-4">
              <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Lock className="size-3.5" aria-hidden="true" />
              </span>
              <p className="text-[13px] text-muted-foreground">{held && request.status === "CONFIRMED" ? t("detail.lockedConfirmed") : t("detail.lockedFile")}</p>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-5">
          {endedKey && <ClaimEndedCard endedKey={endedKey} />}
          {(beforeHire || claimEnded) && <ClientQuestionsCard requestId={request.id} ended={claimEnded} />}
          {!mine && (request.status === "ROUTED" || request.status === "REQUESTED") && <OpenRequestActions request={request} />}
          {held && request.status === "CLAIMED" && <QuoteForm request={request} />}
          {held && request.status === "QUOTED" && <QuotedCard request={request} />}
          {held && request.status === "CONFIRMED" && <ConfirmedCard request={request} />}
          {held && request.status === "ENGAGED" && <EngagedCard request={request} />}
          {held && request.status === "CLOSED" && <ClosedCard request={request} />}
        </div>
      </div>

      {held && request.status === "ENGAGED" && <ClientFile requestId={request.id} />}
    </>
  );
}

export default function ClientRequestDetailPage() {
  const { t } = useTranslation("client-request");
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { data: request, isLoading, isError, error, refetch } = useClientRequestQuery(id);
  const showSkeleton = useDelayedLoading(isLoading);
  const organizationId = useAuthStore((s) => s.organization?.id);
  const retry = useRetryClientRequestChargeMutation(id);

  // Back from adding a card (AddCardModal, through Stripe) after a failed per-case fee: retry it.
  useCardSetupReturn(organizationId, (status, params) => {
    // Drop our own params too, so the address is just the request again.
    router.replace(`/homepage/client-requests/${id}`);
    if (status !== "done") return;
    const onError = (err: unknown) => toastRequestError(err, { fallback: t("loadError"), choosePlan: t("choosePlan"), onChoosePlan: () => router.push(PLANS_PATH) });
    if (params.get("retryCharge")) retry.mutate(undefined, { onError });
  });

  return (
    <PageShell>
      <main className={`mx-auto w-full ${CONTENT_WIDTH_LG} flex-1 px-6 pb-16 pt-24 md:px-16`}>
        <Link href="/homepage/client-requests" className="mb-4 inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-[1.2px] uppercase text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3" aria-hidden="true" />
          {t("detail.back")}
        </Link>

        {isError && !isNotFoundError(error) ? (
          <ErrorState message={t("loadError")} retryLabel={t("retry")} onRetry={() => refetch()} />
        ) : isLoading ? (
          showSkeleton ? (
            <div className="flex flex-col gap-4">
              <Skeleton className="h-10 w-2/3" />
              <Skeleton className="h-40 w-full" />
            </div>
          ) : null
        ) : !request || isError ? (
          // A 404 after the page had loaded (isError keeps the last data): the request is gone, so
          // none of its actions are shown any more.
          <EmptyState icon={<Users />} title={t("detail.notFound")} description={t("detail.notFoundDescription")} />
        ) : (
          request.workflow === "KR_DIRECT"
            ? <DirectConsultation key={request.id} request={request} />
            : <RequestDetail request={request} />
        )}
      </main>
    </PageShell>
  );
}
