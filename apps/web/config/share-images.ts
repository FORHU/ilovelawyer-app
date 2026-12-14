import type { TenantCode } from "@/lib/tenant-code/resolve-host"

// Per-site link-preview image (Open Graph/Twitter, plus the landing page's structured data): a
// localized headline over that site's own hero photo. app/opengraph-image.png stays the fallback
// for every other route.
export const OG_IMAGE: Record<TenantCode, string> = { UK: "/og/uk.jpg", PH: "/og/ph.jpg", KR: "/og/kr.jpg" }

// A page that sets its own openGraph replaces the parent's, image included, so each one adds this.
export function shareImages(tenantCode: TenantCode, alt: string) {
  return [{ url: OG_IMAGE[tenantCode], width: 1200, height: 630, alt }]
}
