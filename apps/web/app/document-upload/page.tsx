import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { FooterSectionBase } from "@/components/landing/footer-section-base"
import { UkPilotAccessActions } from "@/components/landing/uk-pilot-access-actions"
import { LandingNavbar } from "@/components/landing/navbar"
import { RegionalFooterContent, getRegionalFooterMetadata } from "@/components/landing/regional-footer-content"
import { UK_PILOT_DOCUMENT_POLICY } from "@/lib/seo/uk-faq"
import { PageJsonLd } from "@/components/landing/page-json-ld"
import { shareImages } from "@/config/share-images"
import { getTenantCodeHint } from "@/lib/tenant-code/get-tenant-code-hint"

const title = "Uploading Case Documents in the UK Pilot | ilovelawyer"
const description = "Which documents UK solicitors use in the invitation-only ilovelawyer pilot, why your own case files stay out of it and where to get help with access."

export async function generateMetadata(): Promise<Metadata> {
  const tenantCode = await getTenantCodeHint()
  if (tenantCode === null) return {}
  if (tenantCode !== "UK") return getRegionalFooterMetadata(tenantCode, "documentUpload")

  return {
    title: { absolute: title },
    description,
    robots: { index: true, follow: true },
    alternates: { canonical: "/document-upload" },
    openGraph: { title, description, url: "/document-upload", locale: "en_GB", type: "website", images: shareImages("UK", title) },
    twitter: { card: "summary_large_image", title, description, images: shareImages("UK", title) },
  }
}

const guidance = [
  {
    title: "Which documents should I use?",
    body: "Use the fictional materials supplied with the pilot and follow the walkthrough instructions. If you’re unsure which file they refer to, ask the person who invited you.",
  },
  {
    title: "Why can’t I upload my own case files?",
    body: "The pilot runs on fictional materials only, so client documents, personal information and confidential material stay out of it. Use the supplied materials even if you have a redacted copy of a real case file.",
  },
]

const relatedGuidance = [
  {
    href: "/case-files",
    label: "Case Files",
    body: "See a fictional example of organising documents for matter review.",
  },
  {
    href: "/help",
    label: "Help centre and FAQ",
    body: "Get help with your invitation, sign-in or pilot questions. Keep case documents and confidential details out of support emails.",
  },
]

const SECTION = "border-t border-border py-8 md:pt-12 md:pb-13"
const SECTION_HEADING = "font-display text-[clamp(1.75rem,4vw,2.75rem)] leading-[1.12] tracking-tight text-balance"
const LINK_FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-gold"

export default async function DocumentUploadPage() {
  const tenantCode = await getTenantCodeHint()
  if (tenantCode === null) notFound()
  if (tenantCode !== "UK") return <RegionalFooterContent tenantCode={tenantCode} page="documentUpload" />

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground [overflow-wrap:anywhere]">
      <a
        href="#document-upload-main"
        className={`sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-3 focus:z-(--z-header-drawer) focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-sm focus:bg-card focus:px-3 ${LINK_FOCUS}`}
      >
        Skip to content
      </a>
      <LandingNavbar overHero={false} sectionLinks={false} sticky />
      <PageJsonLd tenantCode="UK" page="documentUpload" />

      <main id="document-upload-main" tabIndex={-1} className="mx-auto w-[calc(100%-2.5rem)] max-w-280 flex-1 leading-[1.65] md:w-[calc(100%-4rem)]">
        <section
          aria-labelledby="document-upload-title"
          className="grid items-center gap-5 py-9 md:pt-14 md:pb-12 min-[60rem]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] min-[60rem]:gap-16 min-[60rem]:pt-19 min-[60rem]:pb-16"
        >
          <div className="min-w-0">
            <p className="mb-2 font-semibold">Document upload · For UK solicitors</p>
            <h1 id="document-upload-title" className="font-display text-[clamp(2.375rem,6vw,4.5rem)] leading-[1.04] tracking-tight text-balance">
              Case documents in the UK pilot
            </h1>
          </div>
          <div>
            <p className="max-w-[60ch] font-semibold">{UK_PILOT_DOCUMENT_POLICY}</p>
            <UkPilotAccessActions />
          </div>
        </section>

        <section aria-labelledby="document-upload-guidance" className={SECTION}>
          <h2 id="document-upload-guidance" className={SECTION_HEADING}>Documents in the pilot</h2>
          <div className="mt-4 grid gap-2.5 md:mt-6 md:grid-cols-2 md:gap-4">
            {guidance.map((item) => (
              <div key={item.title} className="min-w-0 rounded-2xl border border-border bg-card p-4 md:p-5.5">
                <h3 className="text-lg font-semibold leading-[1.4]">{item.title}</h3>
                <p className="mt-2 text-foreground/75">{item.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="document-upload-related" className={SECTION}>
          <h2 id="document-upload-related" className={SECTION_HEADING}>Related guidance</h2>
          <ul role="list" className="mt-4 max-w-[70ch] divide-y divide-border">
            {relatedGuidance.map((item) => (
              <li key={item.href} className="py-2">
                <Link href={item.href} className={`inline-flex min-h-11 max-w-full items-center font-semibold underline underline-offset-4 ${LINK_FOCUS}`}>
                  {item.label}
                </Link>
                <p className="text-foreground/75">{item.body}</p>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <FooterSectionBase tenantCode="UK" standalone currentPage="/document-upload" />
    </div>
  )
}
