"use client";
import React, { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertCircle, Plus, X } from "lucide-react";
import { RequiredMark } from "@workspace/ui/components/input";
import { focusFirstInvalid } from "@/lib/focus-first-invalid";
import CustomSelect from "@/components/ui/custom-select";
import { CharCount } from "@/components/ui/char-count";
import { CASE_NAME_MAX_LENGTH, CASE_NOTES_MAX_LENGTH, PARTY_NAME_MAX_LENGTH } from "@/lib/cases/limits";
import type { CaseRecord, UpdateCasePayload } from "@/lib/cases/mutations";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";
import { TooltipText } from "@/components/tooltip-text";
import { Dialog, DialogContent, DialogTitle } from "@workspace/ui/components/dialog";
import { useAuthStore } from "@/lib/store/auth.store";
import { getTenantCodeConfig, UK_JURISDICTION_LABEL_KEYS } from "@/config/tenant-codes";

const DESIGNATION_OPTIONS = [
  { value: "Petitioner / Plaintiff", labelKey: "designations.petitionerPlaintiff" },
  { value: "Respondent / Defendant", labelKey: "designations.respondentDefendant" },
  { value: "Intervenor / Third-Party", labelKey: "designations.intervenorThirdParty" },
] as const;

interface Party {
  id: string;
  name: string;
  designation: string;
}

function initialParties(parties: Party[]): Party[] {
  if (parties.length === 0) return [{ id: "party-1", name: "", designation: DESIGNATION_OPTIONS[0].value }];
  return parties.map((p) => ({ ...p }));
}

interface EditCaseModalProps {
  caseRecord: CaseRecord;
  isSubmitting: boolean;
  onSubmit: (payload: UpdateCasePayload) => void;
  onClose: () => void;
}

export default function EditCaseModal({ caseRecord, isSubmitting, onSubmit, onClose }: EditCaseModalProps) {
  const { t } = useTranslation(["case-portfolio", "create-case"]);
  const [caseName, setCaseName] = useState(caseRecord.caseName);
  const [parties, setParties] = useState<Party[]>(() => initialParties(caseRecord.parties));
  const [notes, setNotes] = useState(caseRecord.notes ?? "");
  const [ukJurisdiction, setUkJurisdiction] = useState(caseRecord.ukJurisdiction ?? "");
  const tenantCode = useAuthStore((s) => s.organization?.tenantCode);
  const ukJurisdictionOptions = getTenantCodeConfig(tenantCode).ui.caseIntake.ukJurisdictionOptions;
  const [nameError, setNameError] = useState(false);
  const nextPartyIdRef = useRef(parties.length + 1);

  const updateParty = (id: string, field: "name" | "designation", value: string) => {
    setParties((prev) => prev.map((p) => (p.id === id ? { ...p, [field]: value } : p)));
  };

  const addParty = () => {
    const id = `party-${nextPartyIdRef.current++}`;
    setParties((prev) => [...prev, { id, name: "", designation: "Respondent / Defendant" }]);
  };

  const removeParty = (id: string) => {
    setParties((prev) => {
      if (prev.length <= 1) return prev;
      const target = prev.find((p) => p.id === id);
      if (target?.name.trim() && !window.confirm(t("sectionParties.removePartyConfirm", { name: target.name, ns: "create-case" }))) {
        return prev;
      }
      return prev.filter((p) => p.id !== id);
    });
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!caseName.trim()) {
      setNameError(true);
      focusFirstInvalid(e.currentTarget);
      return;
    }
    onSubmit({
      caseName: caseName.trim(),
      parties: parties
        .filter((p) => p.name.trim())
        .map((p) => ({ name: p.name.trim(), designation: p.designation })),
      notes,
      // Only sent when changed — the API has no way to clear it, and an unchanged value
      // shouldn't count as an edit.
      ...(ukJurisdiction && ukJurisdiction !== caseRecord.ukJurisdiction ? { ukJurisdiction } : {}),
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false} className="flex max-h-[calc(100vh-4rem)] max-w-2xl flex-col gap-0 overflow-hidden p-0">
      <form
        onSubmit={handleSubmit}
        className="flex min-h-0 flex-1 flex-col"
      >
        <div className="flex items-center justify-between px-6 py-5 border-b border-border bg-muted/60 shrink-0">
          <div className="flex items-center gap-2.5">
            <DialogTitle asChild>
              <h2 className="font-['Libre_Caslon_Text'] text-lg text-foreground font-normal">
                {t("Edit Case")}
              </h2>
            </DialogTitle>
            {caseRecord.status === "ARCHIVED" && (
              <span className="text-[9.5px] font-semibold tracking-[1px] uppercase text-muted-foreground border border-border rounded-md px-1.5 py-0.5">
                {t("archivedBadge")}
              </span>
            )}
          </div>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full p-1.5 -m-1 text-muted-foreground hover:text-foreground hover:bg-muted dark:hover:bg-overlay-hover transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                aria-label={t("closeDialog")}
              >
                <X className="w-4 h-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent>{t("closeDialog")}</TooltipContent>
          </Tooltip>
        </div>

        <div className="px-6 py-6 flex flex-col gap-5 overflow-y-auto">
          <div className="flex flex-col gap-2">
            <label htmlFor="edit-case-name" className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
              {t("Case Name")}
              <RequiredMark />
            </label>
            <input
              id="edit-case-name"
              type="text"
              className={`w-full rounded-xl border bg-transparent px-3 py-2.5 outline-none text-base sm:text-sm transition-colors focus:ring-2 ${
                nameError
                  ? "border-red-400 focus:border-red-500 focus:ring-red-500/10"
                  : "border-border hover:border-foreground/30 focus:border-foreground focus:ring-foreground/5"
              }`}
              value={caseName}
              maxLength={CASE_NAME_MAX_LENGTH}
              aria-describedby="edit-case-name-count"
              onChange={(e) => {
                setCaseName(e.target.value);
                if (e.target.value.trim()) setNameError(false);
              }}
              aria-required="true"
              aria-invalid={nameError}
            />
            {nameError && (
              <p className="flex items-center gap-1.5 text-xs text-red-600">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {t("editModal.caseNameError")}
              </p>
            )}
            <CharCount id="edit-case-name-count" length={caseName.length} max={CASE_NAME_MAX_LENGTH} />
          </div>

          {ukJurisdictionOptions.length > 0 && (
            <div className="flex flex-col gap-2">
              <label htmlFor="edit-case-uk-jurisdiction" className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                {t("sectionIdentity.ukJurisdictionLabel", { ns: "create-case" })}
              </label>
              <CustomSelect
                id="edit-case-uk-jurisdiction"
                value={ukJurisdiction}
                onChange={setUkJurisdiction}
                options={ukJurisdictionOptions.map((v) => ({
                  value: v,
                  label: t(UK_JURISDICTION_LABEL_KEYS[v] ?? v, { ns: "create-case" }),
                }))}
                placeholder={t("sectionIdentity.selectUkJurisdiction", { ns: "create-case" })}
                triggerTooltip="Which UK jurisdiction's law, courts, and procedure apply to this case"
              />
            </div>
          )}

          <div className="flex flex-col gap-3">
            <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
              {t("detail.party")}
            </span>

            <div className="flex flex-col gap-3">
              {parties.map((party, index) => (
                <div
                  key={party.id}
                  className="border border-l-4 border-border border-l-primary/15 rounded-xl p-4 flex flex-col gap-3 transition-colors hover:border-l-primary/30"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-1 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                      {t("sectionParties.partyLabel", { number: index + 1, ns: "create-case" })}
                    </span>
                    {parties.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeParty(party.id)}
                        className="cursor-pointer rounded-full p-2 -m-1 text-muted-foreground transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/15 dark:hover:text-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30"
                        aria-label={t("sectionParties.removeParty", { number: index + 1, ns: "create-case" })}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex flex-col gap-2">
                      <label htmlFor={`edit-party-name-${party.id}`} className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                        {t("sectionParties.fullNameLabel", { ns: "create-case" })}
                      </label>
                      <input
                        id={`edit-party-name-${party.id}`}
                        type="text"
                        className="w-full rounded-xl border border-border bg-transparent px-3 py-2.5 outline-none text-base sm:text-sm transition-colors hover:border-foreground/30 focus:border-foreground focus:ring-2 focus:ring-foreground/5"
                        placeholder={t("sectionParties.fullNamePlaceholder", { ns: "create-case" })}
                        value={party.name}
                        maxLength={PARTY_NAME_MAX_LENGTH}
                        aria-describedby={`edit-party-name-count-${party.id}`}
                        onChange={(e) => updateParty(party.id, "name", e.target.value)}
                      />
                      <CharCount id={`edit-party-name-count-${party.id}`} length={party.name.length} max={PARTY_NAME_MAX_LENGTH} />
                    </div>

                    <div className="flex flex-col gap-2">
                      <label htmlFor={`edit-party-designation-${party.id}`} className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                        {t("sectionParties.designationLabel", { ns: "create-case" })}
                      </label>
                      <CustomSelect
                        id={`edit-party-designation-${party.id}`}
                        value={party.designation}
                        onChange={(v) => updateParty(party.id, "designation", v)}
                        options={DESIGNATION_OPTIONS.map((o) => ({ value: o.value, label: t(o.labelKey, { ns: "create-case" }) }))}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={addParty}
              className="self-start flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground hover:text-primary hover:border-primary/30 hover:bg-muted dark:hover:bg-overlay-hover border border-dashed border-border rounded-full px-4 py-2.5 uppercase transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              {t("sectionParties.addParty", { ns: "create-case" })}
            </button>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="edit-case-notes" className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
              {t("detail.notes")}
            </label>
            <textarea
              id="edit-case-notes"
              rows={4}
              className="w-full rounded-xl border border-border bg-transparent px-3 py-2.5 outline-none text-base sm:text-sm transition-colors resize-none hover:border-foreground/30 focus:border-foreground focus:ring-2 focus:ring-foreground/5"
              maxLength={CASE_NOTES_MAX_LENGTH}
              aria-describedby="edit-case-notes-count"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
            <CharCount id="edit-case-notes-count" length={notes.length} max={CASE_NOTES_MAX_LENGTH} />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-border bg-muted/40 shrink-0">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={onClose}
                className="text-xs font-semibold tracking-wider uppercase text-muted-foreground hover:text-foreground px-4 py-2.5 rounded-full transition-colors cursor-pointer"
              >
                {t("Cancel")}
              </button>
            </TooltipTrigger>
            <TooltipContent><TooltipText id="discardAndClose" /></TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="submit"
                disabled={isSubmitting}
                className="bg-brand-navy-900 text-white text-xs font-semibold tracking-wider px-6 py-2.5 rounded-full hover:bg-brand-navy-800 transition-colors uppercase cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy-900/40 focus-visible:ring-offset-2 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isSubmitting ? t("editModal.saving") : t("Save Changes")}
              </button>
            </TooltipTrigger>
            <TooltipContent><TooltipText id="saveCaseDetails" /></TooltipContent>
          </Tooltip>
        </div>
      </form>
      </DialogContent>
    </Dialog>
  );
}
