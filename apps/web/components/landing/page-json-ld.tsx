import { REGIONAL_FOOTER_PAGES, regionalFooterLabel, type RegionalFooterPage } from "@/config/public-footer-pages"
import { getTenantCodeConfig } from "@/config/tenant-codes"
import { buildFaqJsonLd, type FaqItem } from "@/lib/seo/faq"
import { getRequestOrigin } from "@/lib/tenant-code/get-request-origin"
import type { TenantCode } from "@/lib/tenant-code/resolve-host"

/** Breadcrumb data for a footer page, plus FAQ data when it shows questions. `faq` must match the visible text. */
export async function PageJsonLd({
  tenantCode,
  page,
  faq = [],
}: {
  tenantCode: TenantCode
  page: RegionalFooterPage
  faq?: FaqItem[]
}) {
  const origin = await getRequestOrigin()
  const { path, labels } = REGIONAL_FOOTER_PAGES[page]
  const name = tenantCode === "UK"
    ? labels.PH.en.replace("Center", "Centre")
    : regionalFooterLabel(page, tenantCode, getTenantCodeConfig(tenantCode).defaultLanguage)
  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "ilovelawyer", item: `${origin}/` },
      { "@type": "ListItem", position: 2, name, item: `${origin}${path}` },
    ],
  }
  const data = faq.length > 0 ? [breadcrumbs, buildFaqJsonLd(faq)] : [breadcrumbs]

  // `<` is escaped so no text can close the script tag early.
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  )
}
