import { useCallback } from "react"
import { useTranslation } from "react-i18next"
import { tenantI18nContext } from "@/config/tenant-codes"
import { useTenantCodeHint } from "@/components/tenant-code-provider"
import { useAuthStore } from "@/lib/store/auth.store"

/** The party designations the API accepts (PARTY_DESIGNATIONS), with their create-case locale
 * keys. The stored value is English and the same on every site; anything that shows it should
 * show the label instead, in the site's own terms: each key has a `_UK` variant ("Claimant /
 * Applicant", not "Petitioner / Plaintiff"), and KR reads its own Korean labels. */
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

/** A function from a stored designation to its label on the signed-in organisation's site (the
 * hostname's before sign-in), e.g. "Claimant / Applicant" on UK for "Petitioner / Plaintiff". */
export function usePartyDesignationLabel(): (value: string) => string {
  const { t } = useTranslation("create-case")
  const orgTenantCode = useAuthStore((s) => s.organization?.tenantCode)
  const hostTenantCode = useTenantCodeHint()
  const context = tenantI18nContext(orgTenantCode ?? hostTenantCode)?.context
  return useCallback(
    (value: string) => {
      const key = partyDesignationLabelKey(value)
      return key ? t(key, { ns: "create-case", context }) : value
    },
    [t, context],
  )
}
