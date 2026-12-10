"use client";

import { useId } from "react";
import { useTranslation } from "react-i18next";
import { AlertCircle } from "lucide-react";
import { Input } from "@workspace/ui/components/input";
import { keepDigits, keepRomanNumeral, splitMcleNumber } from "@/lib/forms/field-rules";
import { TEXT_MAX_LENGTH, type ProfileForm, type ProfileFormErrors } from "@/lib/client-requests/profile-form";

function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} className="flex items-center gap-1.5 text-xs text-red-600">
      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      {children}
    </p>
  );
}

/**
 * "MCLE Compliance No. VII-0012345" as two boxes, the period and the number, under one label and
 * hint so both start at the same height. The dash between them is only shown: the API adds the one
 * admins see. Styled as TextField is.
 */
export function McleComplianceFields({ form, set, errors }: { form: ProfileForm; set: (patch: Partial<ProfileForm>) => void; errors: ProfileFormErrors }) {
  const { t } = useTranslation("profile");
  const id = useId();
  const labelId = `${id}-label`;
  const helpId = `${id}-help`;
  const periodErrorId = `${id}-period-error`;
  const numberErrorId = `${id}-number-error`;
  const hasError = Boolean(errors.mclePeriod || errors.mcleNumber);

  return (
    <div role="group" aria-labelledby={labelId} aria-describedby={hasError ? undefined : helpId} className="flex flex-col gap-2">
      <span id={labelId} className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
        {t("clientRequests.fields.mcleComplianceNo")}
      </span>
      {!hasError && (
        <p id={helpId} className="break-keep text-xs text-muted-foreground">
          {t("clientRequests.fields.mcleHelp")}
        </p>
      )}
      <div className="grid grid-cols-[6rem_auto_minmax(0,1fr)] items-center gap-2">
        <Input
          aria-label={t("clientRequests.fields.mclePeriod")}
          value={form.mclePeriod}
          onChange={(e) => set({ mclePeriod: keepRomanNumeral(e.target.value) })}
          invalid={Boolean(errors.mclePeriod)}
          aria-describedby={errors.mclePeriod ? periodErrorId : undefined}
          maxLength={TEXT_MAX_LENGTH.mclePeriod}
        />
        <span aria-hidden="true" className="text-muted-foreground">
          –
        </span>
        <Input
          aria-label={t("clientRequests.fields.mcleNumber")}
          inputMode="numeric"
          value={form.mcleNumber}
          onChange={(e) => set({ mcleNumber: keepDigits(e.target.value) })}
          // A whole "VII-0012345" fills both boxes, and other punctuation is dropped. Done here
          // because maxLength would cut digits off such a paste before onChange saw it.
          onPaste={(e) => {
            const text = e.clipboardData.getData("text");
            const split = splitMcleNumber(text);
            if (!split && !/\D/.test(text)) return;
            e.preventDefault();
            const digits = keepDigits(text);
            if (digits) set(split ?? { mcleNumber: digits });
          }}
          invalid={Boolean(errors.mcleNumber)}
          aria-describedby={errors.mcleNumber ? numberErrorId : undefined}
          maxLength={TEXT_MAX_LENGTH.mcleNumber}
        />
      </div>
      {errors.mclePeriod && <FieldError id={periodErrorId}>{errors.mclePeriod}</FieldError>}
      {errors.mcleNumber && <FieldError id={numberErrorId}>{errors.mcleNumber}</FieldError>}
    </div>
  );
}
