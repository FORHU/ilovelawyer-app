import type { TenantCode } from "@/lib/tenant-code/resolve-host"

export interface PrivacySection {
  title: string
  paragraphs: string[]
}

export interface PrivacyNotice {
  /** Recorded with the lawyer's consent once FORHU/ilovelawyer-api#718 stores it. */
  version: string
  effectiveDate: string
  sections: PrivacySection[]
}

/**
 * Each site's own privacy notice for lawyers; null while its text is with counsel (#1035). Every site
 * needs an entry, and none may borrow another's. Not in the i18n files on purpose: a missing `_UK`/`_KR`
 * variant there falls back to the PH copy. KR text needs counsel review before it goes in.
 */
export const PRIVACY_NOTICES: Record<TenantCode, PrivacyNotice | null> = {
  PH: null,
  UK: null,
  KR: null,
}

/** The host's own notice, or null ("being prepared") — also for an unknown host, never PH by default. */
export function privacyNoticeFor(tenantCode: TenantCode | null): PrivacyNotice | null {
  return tenantCode ? PRIVACY_NOTICES[tenantCode] : null
}
