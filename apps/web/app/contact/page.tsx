import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { ContactPageBody } from "@/components/landing/contact-page-body"
import { FooterSectionBase } from "@/components/landing/footer-section-base"
import { LandingLocaleProvider } from "@/components/landing/landing-locale-provider"
import { LandingNavbar } from "@/components/landing/navbar"
import { shareImages } from "@/config/share-images"
import { getTenantCodeConfig } from "@/config/tenant-codes"
import { getTenantCodeHint } from "@/lib/tenant-code/get-tenant-code-hint"
import type { TenantCode } from "@/lib/tenant-code/resolve-host"

// Metadata is in the tenant's default language: the display language lives in the browser.
const META: Record<TenantCode, { title: string; description: string }> = {
  UK: {
    title: "Contact us | ilovelawyer",
    description: "Send the ilovelawyer team a message about the UK lawyer pilot, your account or your firm. We reply by email.",
  },
  PH: {
    title: "Contact us | ilovelawyer",
    description: "Send the ilovelawyer team a message about your account, your firm or the platform. We reply by email.",
  },
  KR: {
    title: "문의하기 | ilovelawyer",
    description: "계정, 로펌, 플랫폼에 관해 ilovelawyer 팀에 메시지를 보내 주세요. 이메일로 답변드립니다.",
  },
}

export async function generateMetadata(): Promise<Metadata> {
  const tenantCode = await getTenantCodeHint()
  if (tenantCode === null) return {}
  const { title, description } = META[tenantCode]
  const locale = getTenantCodeConfig(tenantCode).locale.replace("-", "_")
  return {
    title: { absolute: title },
    description,
    robots: { index: true, follow: true },
    alternates: { canonical: "/contact" },
    openGraph: { title, description, url: "/contact", locale, type: "website", images: shareImages(tenantCode, title) },
    twitter: { card: "summary_large_image", title, description, images: shareImages(tenantCode, title) },
  }
}

export default async function ContactPage() {
  const tenantCode = await getTenantCodeHint()
  if (tenantCode === null) notFound()

  // The provider carries the visitor's display language to the navbar, form and footer.
  return (
    <LandingLocaleProvider tenantCode={tenantCode} className="flex min-h-dvh flex-col bg-background text-foreground [overflow-wrap:anywhere]">
      <LandingNavbar overHero={false} sectionLinks={false} sticky />
      <ContactPageBody />
      <FooterSectionBase tenantCode={tenantCode} standalone currentPage="/contact" />
    </LandingLocaleProvider>
  )
}
