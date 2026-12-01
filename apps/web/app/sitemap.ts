import type { MetadataRoute } from "next"
import { getTenantCodeHint } from "@/lib/tenant-code/get-tenant-code-hint"
import { getRequestOrigin } from "@/lib/tenant-code/get-request-origin"
import { getTenantCodeConfig } from "@/config/tenant-codes"
import { TENANT_CODES, hostForTenantCode, type TenantCode } from "@/lib/tenant-code/resolve-host"

// Real "last changed" dates, so Google can trust <lastmod>. Bump one when its content changes:
// the landing page (app/page.tsx, locales/*/landing.json, lib/seo/*) or public/llms.txt.
const LANDING_LAST_MODIFIED = "2026-12-01"
const LLMS_TXT_LAST_MODIFIED = "2026-12-01"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [tenantCode, origin] = await Promise.all([getTenantCodeHint(), getRequestOrigin()])

  // Apex/unresolved host: nothing indexable to list (see robots.ts, which disallows
  // everything on this host anyway).
  if (tenantCode === null) return []

  // Every tenant's landing page as an hreflang alternate (the same set as app/page.tsx), so Google
  // treats them as regional versions of one page and finds all of them from any one sitemap.
  const { protocol, host } = new URL(origin)
  const urlFor = (code: TenantCode) => `${protocol}//${hostForTenantCode(code, host)}/`
  const languages = Object.fromEntries(TENANT_CODES.map((code) => [getTenantCodeConfig(code).locale, urlFor(code)]))

  return [
    {
      url: `${origin}/`,
      lastModified: LANDING_LAST_MODIFIED,
      changeFrequency: "weekly",
      priority: 1,
      alternates: { languages: { ...languages, "x-default": urlFor("PH") } },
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
  ]
}
