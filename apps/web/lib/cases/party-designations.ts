/** The party designations the API accepts (PARTY_DESIGNATIONS), with their create-case locale
 * keys. The stored value is English; anything that shows it should show the label instead. */
export const PARTY_DESIGNATION_OPTIONS = [
  { value: "Petitioner / Plaintiff", labelKey: "designations.petitionerPlaintiff" },
  { value: "Respondent / Defendant", labelKey: "designations.respondentDefendant" },
  { value: "Intervenor / Third-Party", labelKey: "designations.intervenorThirdParty" },
] as const

/** The create-case locale key for a stored designation, or null for a value outside the list
 * (older free-text data), which is then shown as stored. */
export function partyDesignationLabelKey(value: string): string | null {
  return PARTY_DESIGNATION_OPTIONS.find((o) => o.value === value)?.labelKey ?? null
}
