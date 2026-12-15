import type { TenantCode } from "@/lib/tenant-code/resolve-host"
import { krLawyerNotice } from "./kr"
import { phLawyerNotice } from "./ph"
import { ukLawyerNotice } from "./uk"

export interface PrivacySection {
  /** Anchor for links into the notice, e.g. /privacy#cookies from the cookie banner. */
  id?: string
  title: string
  paragraphs: string[]
}

export interface PrivacyNotice {
  /** Recorded with the lawyer's consent once FORHU/ilovelawyer-api#718 stores it. */
  version: string
  effectiveDate: string
  sections: PrivacySection[]
}

export const PRIVACY_NOTICES: Record<TenantCode, PrivacyNotice> = {
  PH: phLawyerNotice,
  UK: ukLawyerNotice,
  KR: krLawyerNotice,
}

/** The host's own notice, or null ("being prepared") — also for an unknown host, never PH by default. */
export function privacyNoticeFor(tenantCode: TenantCode | null): PrivacyNotice | null {
  return tenantCode ? PRIVACY_NOTICES[tenantCode] : null
}

/** Only the revision served by this host's /privacy page can be marked seen. */
export function reviewableVersion(tenant: TenantCode | null, accountSite: string | undefined, current?: string | null) {
  if (tenant !== accountSite) return null
  const version = privacyNoticeFor(tenant)?.version
  return version && version === current ? version : null
}
