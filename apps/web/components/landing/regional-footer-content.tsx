import type { Metadata } from "next"
import { LandingLocaleProvider } from "@/components/landing/landing-locale-provider"
import { PageJsonLd } from "@/components/landing/page-json-ld"
import { RegionalFooterPageBody } from "@/components/landing/regional-footer-page"
import { REGIONAL_FOOTER_PAGES, type RegionalFooterPage, type RegionalFooterTenant } from "@/config/public-footer-pages"
import { shareImages } from "@/config/share-images"
import { getTenantCodeConfig } from "@/config/tenant-codes"
import { getRegionalFooterCopy } from "@/lib/landing/regional-footer-copy"
import { questionSections } from "@/lib/seo/faq"

// Metadata is written in the tenant's default language: the display language lives in the
// visitor's browser, which the server never sees.
export function getRegionalFooterMetadata(tenant: RegionalFooterTenant, page: RegionalFooterPage): Metadata {
  const { description, title: pageTitle } = getRegionalFooterCopy(tenant).pages[page]
  const title = `${pageTitle} | ilovelawyer`
  const { path } = REGIONAL_FOOTER_PAGES[page]
  const locale = getTenantCodeConfig(tenant).locale.replace("-", "_")

  return {
    title: { absolute: title },
    description,
    robots: { index: true, follow: true },
    alternates: { canonical: path },
    openGraph: { title, description, url: path, locale, type: "website", images: shareImages(tenant, title) },
    twitter: { card: "summary_large_image", title, description, images: shareImages(tenant, title) },
  }
}

export function RegionalFooterContent({
  tenantCode,
  page,
}: {
  tenantCode: RegionalFooterTenant
  page: RegionalFooterPage
}) {
  // Structured data follows the server-rendered text, which is in the tenant's default language.
  const faq = questionSections(getRegionalFooterCopy(tenantCode).pages[page].sections)

  // The provider carries the visitor's chosen display language to the page body and its footer.
  return (
    <LandingLocaleProvider
      tenantCode={tenantCode}
      className="flex min-h-dvh flex-col bg-background text-foreground [overflow-wrap:anywhere]"
    >
      <PageJsonLd tenantCode={tenantCode} page={page} faq={faq} />
      <RegionalFooterPageBody tenantCode={tenantCode} page={page} />
    </LandingLocaleProvider>
  )
}
