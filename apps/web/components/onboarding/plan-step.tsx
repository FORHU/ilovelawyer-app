"use client";

import { useTranslation } from "react-i18next";
import { usePaymentPlansQuery } from "@/lib/account/payment-plans";
import { PlanPicker } from "@/components/account/plan-picker";
import { setupSecondaryButtonClass } from "@/components/onboarding/styles";

/**
 * Onboarding's last step, for a solo lawyer and a firm's founder: subscribing to a plan
 * (PlanPicker), or skipping it. Skipping leaves the account on the cheapest plan, unpaid. A solo
 * lawyer (`trial`) then has a site-configured free trial of it, from approval (ilovelawyer-api's
 * PlanTrialSvc), after which the account is read-only until they subscribe on /plans; a firm's
 * founder has no trial yet. `trialStartsNow`: the /verification plan step, where the trial starts on
 * that click rather than at approval (verify before plan).
 *
 * `onDone` runs once they've subscribed (or already had); `onSkip`, when given, runs for Skip
 * instead, and `skipping` holds the Skip button while that's under way.
 */
export function PlanStep({
  onDone,
  onSkip,
  skipping = false,
  trial,
  trialStartsNow = false,
}: {
  onDone: () => void;
  onSkip?: () => void;
  skipping?: boolean;
  trial: boolean;
  trialStartsNow?: boolean;
}) {
  const { t, i18n } = useTranslation("onboarding");
  const { data: plans } = usePaymentPlansQuery();
  let trialNote = t("plan.skipNoteTrialPending");
  if (plans?.trialEndsAt) {
    const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: "long" }).format(new Date(plans.trialEndsAt));
    trialNote = t("plan.skipNoteTrialEnd", { date });
  } else if (plans?.planTrialDays) {
    const duration = new Intl.NumberFormat(i18n.language, { style: "unit", unit: "day", unitDisplay: "long" }).format(plans.planTrialDays);
    trialNote = t(trialStartsNow ? "plan.skipNoteTrialNow" : "plan.skipNoteTrial", { duration });
  }
  return (
    <PlanPicker
      onDone={onDone}
      subtitle={trial && !plans?.trialEndsAt ? t("plan.subtitleTrial") : undefined}
      footer={
        <div className="mx-auto flex w-full max-w-sm flex-col gap-3">
          <button type="button" onClick={onSkip ?? onDone} disabled={skipping} className={setupSecondaryButtonClass}>
            {trial ? t(plans?.trialEndsAt ? "plan.continue" : "plan.skipTrial") : t("plan.skip")}
          </button>
          <p className="text-center text-xs text-muted-foreground">{trial ? trialNote : t("plan.skipNote")}</p>
        </div>
      }
    />
  );
}
