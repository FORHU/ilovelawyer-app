import type { TenantCode } from "@/lib/tenant-code/resolve-host"
import { SUPPORTED_LANGUAGES } from "@/lib/i18n/languages"

/** The languages the Lawyer Application offers to add, by country (profile:
 * clientRequests.languageNames.*). */
export const SUGGESTED_LANGUAGES = {
  UK: ["english", "welsh", "scottishGaelic"],
  PH: ["english", "filipino", "ilocano"],
  KR: ["korean", "english", "chinese"],
} as const satisfies Record<TenantCode, readonly string[]>
export type SuggestedLanguage = (typeof SUGGESTED_LANGUAGES)[TenantCode][number]

/**
 * The suggestions still open for a lawyer's list, by name in the app's language. One already there is
 * left out whichever language it was added in, so "English" doesn't get "영어" beside it, and a full
 * list gets none.
 */
export function openLanguageSuggestions(
  country: TenantCode,
  added: readonly string[],
  max: number,
  name: (language: SuggestedLanguage, inLanguage?: string) => string,
): string[] {
  if (added.length >= max) return []
  const has = new Set(added.map((language) => language.toLowerCase()))
  return SUGGESTED_LANGUAGES[country]
    .filter((language) => !SUPPORTED_LANGUAGES.some((lng) => has.has(name(language, lng).toLowerCase())))
    .map((language) => name(language))
}
