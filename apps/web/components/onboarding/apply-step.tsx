"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { LawyerApplicationFields } from "@/components/account/lawyer-application-fields";
import { setupHeadingClass, setupPrimaryButtonClass, setupSecondaryButtonClass, setupSubtitleClass } from "@/components/onboarding/styles";
import { useUpdateClientRequestProfileMutation, type ClientRequestProfile } from "@/lib/client-requests/profile";
import { applicationPatchFromForm, formFromProfile, missingFromForm, validateForm, type ProfileForm } from "@/lib/client-requests/profile-form";
import { startedInvitedTrial, useAnnounceInvitedTrial } from "@/lib/user/invited-trial";
import { useCurrentUserQuery } from "@/lib/user/mutations";

/**
 * Onboarding's Apply step: the Lawyer Application form (the same fields as the Profile page's Apply
 * dialog), with Submit and Later. Later leaves it unsubmitted; the Profile page and the homepage
 * reminder bring the lawyer back to it. `required` (verify before plan, lib/user/plan-gate.ts): no
 * Later, since the lawyer can't use the app until it's verified.
 */
export function ApplyStep({ profile, onDone, required = false }: { profile: ClientRequestProfile; onDone: () => void; required?: boolean }) {
  const { t } = useTranslation("onboarding");
  const { t: tProfile } = useTranslation("profile");
  const update = useUpdateClientRequestProfileMutation();
  const { data: me } = useCurrentUserQuery();
  const announceInvitedTrial = useAnnounceInvitedTrial();
  // Announcing an invited lawyer's trial waits on the account, after the save: keep Submit busy.
  const [finishing, setFinishing] = useState(false);
  const busy = update.isPending || finishing;
  const [form, setForm] = useState<ProfileForm>(() => formFromProfile(profile));
  const set = (patch: Partial<ProfileForm>) => setForm((f) => ({ ...f, ...patch }));

  const errors = validateForm(form);
  const missing = missingFromForm(form);
  const canSubmit = missing.length === 0 && Object.keys(errors).length === 0 && !busy;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    update.mutate(applicationPatchFromForm(form), {
      onSuccess: async (saved) => {
        // An invited lawyer's application is approved on submission, and their trial starts:
        // that's what they hear, once the account shows the open gate.
        if (startedInvitedTrial(me, saved)) {
          setFinishing(true);
          await announceInvitedTrial();
        } else toast.success(t("apply.submitted"));
        onDone();
      },
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className={setupHeadingClass}>{tProfile(`clientRequests.copy.${profile.country}.dialogTitle`)}</h1>
        <p className={setupSubtitleClass}>{me?.invited ? t("apply.invited") : required ? t("apply.required") : tProfile(`clientRequests.copy.${profile.country}.dialogDescription`)}</p>
      </div>

      <LawyerApplicationFields form={form} set={set} errors={errors} heldPracticeAreas={profile.practiceAreas} singleColumn />

      {update.isError && (
        <p className="text-[13px] text-red-600" role="alert">
          {(update.error as Error).message}
        </p>
      )}
      {missing.length > 0 && (
        <p className="text-[13px] text-muted-foreground">
          {tProfile("clientRequests.dialog.missing", { fields: missing.map((m) => tProfile(`clientRequests.missingFields.${m}`)).join(", ") })}
        </p>
      )}
      <div className="flex flex-col gap-3">
        <button type="submit" disabled={!canSubmit} className={setupPrimaryButtonClass}>
          {busy && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
          {busy ? t("apply.submitting") : t("apply.submit")}
        </button>
        {!required && (
          <button type="button" onClick={onDone} disabled={busy} className={setupSecondaryButtonClass}>
            {t("apply.later")}
          </button>
        )}
      </div>
    </form>
  );
}
