import type { TenantCode } from "@/lib/tenant-code/resolve-host"
import type { CapabilityStatus, TenantCapabilities } from "./types"
import { getTenantCodeConfig } from "./index"

export type { CapabilityStatus, TenantCapabilities } from "./types"

export function isOrganizationPlansDemo(): boolean {
  return process.env.NEXT_PUBLIC_ORGANIZATION_PLANS_DEMO === "true"
}

/** NEXT_PUBLIC_ORGANIZATION_PLANS_DEMO=true holds features back that the tenant configs have on:
 * Organization, Plans and case sharing on every site. Anything else, including a build without the
 * variable, leaves them all on. KR no longer needs an exception here: its own config turns case
 * sharing off (#1187), so Share is hidden there with the switch either way. */
export function getTenantCapabilities(tenantCode: TenantCode | null | undefined): TenantCapabilities {
  const { ui: { capabilities } } = getTenantCodeConfig(tenantCode)
  if (!isOrganizationPlansDemo()) return capabilities
  return {
    ...capabilities,
    organization: "coming-soon",
    plans: "coming-soon",
    caseSharing: "coming-soon",
  }
}

/**
 * A feature is usable when its status is anything other than "coming-soon" — provisional and
 * pending-persona features are real, working functionality flagged with a caveat, not gated
 * access. Components that need to render that caveat should read the status directly via
 * getTenantCapabilities instead of this boolean.
 */
export function isFeatureEnabled(
  tenantCode: TenantCode | null | undefined,
  feature: keyof TenantCapabilities,
): boolean {
  return getStatus(tenantCode, feature) !== "coming-soon"
}

export function getStatus(
  tenantCode: TenantCode | null | undefined,
  feature: keyof TenantCapabilities,
): CapabilityStatus {
  return getTenantCapabilities(tenantCode)[feature]
}
