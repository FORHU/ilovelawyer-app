import { getTenantCodeConfig } from "@/config/tenant-codes"
import type { TenantCode } from "@/lib/tenant-code/resolve-host"

/** ISO 3166 region for each site, for Intl.DisplayNames. */
const REGION: Record<TenantCode, string> = { PH: "PH", UK: "GB", KR: "KR" }

/** The site's country in the display language ("대한민국" in Korean), falling back to the
 * config's English name where the runtime has no display names. */
export function tenantCountryName(tenantCode: TenantCode | null | undefined, language: string | undefined): string {
  const fallback = getTenantCodeConfig(tenantCode).countryName
  const region = REGION[tenantCode ?? "PH"]
  try {
    // The display language itself, not the date locale: the KR site formats English dates
    // ko-KR, but an English reader wants "South Korea".
    return new Intl.DisplayNames([language || "en"], { type: "region" }).of(region) ?? fallback
  } catch {
    return fallback
  }
}
