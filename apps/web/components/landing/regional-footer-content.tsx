import type { Metadata } from "next"
import { LandingLocaleProvider } from "@/components/landing/landing-locale-provider"
import { RegionalFooterPageBody } from "@/components/landing/regional-footer-page"
import { REGIONAL_FOOTER_PAGES, type RegionalFooterPage, type RegionalFooterTenant } from "@/config/public-footer-pages"
import { getTenantCodeConfig } from "@/config/tenant-codes"
import { getRegionalFooterCopy } from "@/lib/landing/regional-footer-copy"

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
    openGraph: { title, description, url: path, locale, type: "website" },
    twitter: { title, description },
  }
}

export function RegionalFooterContent({
  tenantCode,
  page,
}: {
  tenantCode: RegionalFooterTenant
  page: RegionalFooterPage
}) {
  // The provider carries the visitor's chosen display language to the page body and its footer.
  return (
    <LandingLocaleProvider
      tenantCode={tenantCode}
      className="flex min-h-dvh flex-col bg-background text-foreground [overflow-wrap:anywhere]"
    >
      <RegionalFooterPageBody tenantCode={tenantCode} page={page} />
    </LandingLocaleProvider>
  )
}
