"use client";

import { isDirectConsultation } from "@/lib/client-requests/direct-consultation";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";
import { useDateLocale } from "@/lib/i18n/date-locale";
import { useCloseClientRequestMutation } from "@/lib/client-requests/detail";
import type { EngagementCompletion } from "@/lib/client-handoff";
import type { ClientRequestForLawyer, Engagement } from "@/lib/client-requests/types";
import { CloseEngagementModal } from "./close-engagement-modal";

/** The lawyer's "the work is finished" on an open engagement: waiting on the client (and when it
 * closes by itself), or the client's last "it isn't finished yet", with what's left. */
export function CompletionBanner({ completion, direct = false }: { completion: EngagementCompletion; direct?: boolean }) {
  const { t } = useTranslation("client-request");
  const locale = useDateLocale();
  const day = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" });
  if (completion.requestedAt) {
    return (
      <div role="status" className="flex flex-col gap-1 rounded-xl border border-amber-500/30 bg-amber-500/5 px-3.5 py-3 text-[13px]">
        <div className="font-semibold text-foreground">{t("detail.engaged.completion.waiting")}</div>
        <div className="text-muted-foreground">
          {completion.autoClosesAt
            ? t(direct ? "direct.waitingHint" : "detail.engaged.completion.waitingHint", { asked: day(completion.requestedAt), closes: day(completion.autoClosesAt) })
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
        <div className="text-[12px] text-muted-foreground">{t(direct ? "direct.declinedHint" : "detail.engaged.completion.declinedHint")}</div>
      </div>
    );
  }
  return null;
}

export function CloseEngagementControl({ request }: { request: ClientRequestForLawyer }) {
  const { t } = useTranslation("client-request");
  const close = useCloseClientRequestMutation(request.id);
  const [closing, setClosing] = useState(false);
  const engagement = request.engagement;
  if (!engagement) return null;
  const direct = isDirectConsultation(request);
  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="outline"
            className="self-start border-red-500/30 text-[11px] font-semibold tracking-[1.2px] uppercase text-red-600 hover:border-red-500/60 hover:bg-red-500/5"
            onClick={() => setClosing(true)}
          >
            {t(direct ? "direct.finish" : "detail.engaged.close")}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{t(direct ? "direct.finishHint" : "detail.engaged.closeTooltip")}</TooltipContent>
      </Tooltip>
      <CloseEngagementModal
        open={closing}
        isPending={close.isPending}
        direct={direct}
        // Older quotation workflows omitted the payment flag.
        paid={!direct && (engagement.paid ?? true)}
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
    </>
  );
}

export function ClosedEngagementReason({ engagement, direct = false }: { engagement: Engagement | null; direct?: boolean }) {
  const { t } = useTranslation("client-request");
  const scope = direct ? "direct.closed" : "detail.closed";
  if (engagement?.closedBy === "CLIENT") return t(`${scope}.byClient`);
  if (engagement?.exit) return t(`${scope}.byLawyerExit`);
  if (engagement?.completion?.confirmedBy === "CLIENT") return t(`${scope}.confirmedByClient`);
  if (engagement?.completion?.confirmedBy === "AUTO") return t(`${scope}.confirmedAuto`);
  return t(`${scope}.byLawyer`);
}
