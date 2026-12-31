import type { MetadataRoute } from "next"
import { getTenantCodeHint } from "@/lib/tenant-code/get-tenant-code-hint"
import { getRequestOrigin } from "@/lib/tenant-code/get-request-origin"
import { getTenantCodeConfig } from "@/config/tenant-codes"
import { PUBLIC_FOOTER_PATHS } from "@/config/public-footer-pages"
import { TENANT_CODES, hostForTenantCode, type TenantCode } from "@/lib/tenant-code/resolve-host"

// Update these dates when the listed content changes. Dates use UTC.
const LANDING_LAST_MODIFIED = "2026-12-01"
const UK_LANDING_LAST_MODIFIED = "2026-12-12"
const LLMS_TXT_LAST_MODIFIED = "2026-12-14"
const UK_PUBLIC_PAGES_LAST_MODIFIED = "2026-12-14"
const REGIONAL_PUBLIC_PAGES_LAST_MODIFIED = "2026-12-14"
const CONTACT_LAST_MODIFIED = "2026-12-14"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [tenantCode, origin] = await Promise.all([getTenantCodeHint(), getRequestOrigin()])

  // Apex/unresolved host: nothing indexable to list (see robots.ts, which disallows
  // everything on this host anyway).
  if (tenantCode === null) return []

  // Each page's versions on every tenant host as hreflang alternates (for "/", the same set as
  // app/page.tsx), so Google treats them as regional versions of one page.
  const { protocol, host } = new URL(origin)
  const alternatesFor = (path: string) => {
    const urlFor = (code: TenantCode) => `${protocol}//${hostForTenantCode(code, host)}${path}`
    const languages = Object.fromEntries(TENANT_CODES.map((code) => [getTenantCodeConfig(code).locale, urlFor(code)]))
    return { languages: { ...languages, "x-default": urlFor("PH") } }
  }

  return [
    {
      url: `${origin}/`,
      lastModified: tenantCode === "UK" ? UK_LANDING_LAST_MODIFIED : LANDING_LAST_MODIFIED,
      changeFrequency: "weekly",
      priority: 1,
      alternates: alternatesFor("/"),
    },
    {
      // Not an HTML page — listed so crawlers that discover URLs via the sitemap (rather
      // than only checking well-known paths like robots.txt) also find this one. See
      // public/llms.txt.
      url: `${origin}/llms.txt`,
      lastModified: LLMS_TXT_LAST_MODIFIED,
      changeFrequency: "monthly",
      priority: 0.1,
    },
    ...PUBLIC_FOOTER_PATHS.map((path) => ({
      url: `${origin}${path}`,
      lastModified: tenantCode === "UK" ? UK_PUBLIC_PAGES_LAST_MODIFIED : REGIONAL_PUBLIC_PAGES_LAST_MODIFIED,
      alternates: alternatesFor(path),
    })),
    {
      url: `${origin}/contact`,
      lastModified: CONTACT_LAST_MODIFIED,
      alternates: alternatesFor("/contact"),
    },
  ]
}
