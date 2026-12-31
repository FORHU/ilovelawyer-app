import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { FooterSectionBase } from "@/components/landing/footer-section-base"
import { UkPilotAccessActions } from "@/components/landing/uk-pilot-access-actions"
import { LandingNavbar } from "@/components/landing/navbar"
import { RegionalFooterContent, getRegionalFooterMetadata } from "@/components/landing/regional-footer-content"
import { PageJsonLd } from "@/components/landing/page-json-ld"
import { shareImages } from "@/config/share-images"
import { getTenantCodeHint } from "@/lib/tenant-code/get-tenant-code-hint"

const title = "Legal Calendar for Hearings and Deadlines | ilovelawyer UK"
const description = "Track hearings, deadlines and case notes in the ilovelawyer calendar, link each date to its matter and set a reminder. For UK solicitors in the pilot."

export async function generateMetadata(): Promise<Metadata> {
  const tenantCode = await getTenantCodeHint()
  if (tenantCode === null) return {}
  if (tenantCode !== "UK") return getRegionalFooterMetadata(tenantCode, "calendar")

  return {
    title: { absolute: title },
    description,
    robots: { index: true, follow: true },
    alternates: { canonical: "/calendar" },
    openGraph: { title, description, url: "/calendar", locale: "en_GB", type: "website", images: shareImages("UK", title) },
    twitter: { card: "summary_large_image", title, description, images: shareImages("UK", title) },
  }
}

const reviewSteps = [
  {
    title: "Add the date to its matter",
    description: "Add an appointment or a note on the day and link it to the matter. Note what the date is for and where it came from, such as an email, a case document or an internal review plan.",
  },
  {
    title: "Set a reminder and mark what needs checking",
    description: "Choose a reminder from one day to a week before. Keep proposed and confirmed dates clearly labelled, and verify any deadline independently before relying on it.",
  },
  {
    label: "Fictional example",
    title: "Check the source.",
    description: "A fictional email proposes a meeting on 18 June. Record the email as the source and confirm acceptance before treating the date as agreed.",
  },
]

const relatedGuidance = [
  {
    href: "/case-workspace",
    label: "Case Workspace",
    description: "Plan the next matter review and decide what to check first.",
  },
  {
    href: "/help",
    label: "Help centre and FAQ",
    description: "Get help with your invitation, sign-in or pilot questions.",
  },
]

const section = "border-t border-border py-[32px] md:pt-12 md:pb-13"
const sectionHeading = "font-display text-[clamp(1.75rem,4vw,2.75rem)] leading-[1.12] tracking-tight text-balance"
const focus = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-gold"

export default async function CalendarPage() {
  const tenantCode = await getTenantCodeHint()
  if (tenantCode === null) notFound()
  if (tenantCode !== "UK") return <RegionalFooterContent tenantCode={tenantCode} page="calendar" />

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground [overflow-wrap:anywhere]">
      <a
        href="#calendar-main"
        className={`sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-3 focus:z-(--z-header-drawer) focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-sm focus:bg-card focus:px-3 ${focus}`}
      >
        Skip to content
      </a>
      <LandingNavbar overHero={false} sectionLinks={false} sticky />
      <PageJsonLd tenantCode="UK" page="calendar" />

      <main id="calendar-main" tabIndex={-1} className="mx-auto w-[calc(100%-40px)] max-w-[1120px] flex-1 leading-[1.65] md:w-[calc(100%-64px)] [html:has(&)]:scroll-auto">
        <section
          aria-labelledby="calendar-title"
          className="grid items-center gap-[20px] py-[36px] md:pt-[56px] md:pb-[48px] min-[60rem]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] min-[60rem]:gap-[64px] min-[60rem]:pt-[76px] min-[60rem]:pb-[64px]"
        >
          <div className="min-w-0">
            <p className="mb-2 font-semibold">Calendar · For UK solicitors</p>
            <h1 id="calendar-title" className="max-w-[15ch] font-display text-[clamp(2.375rem,6vw,4.5rem)] leading-[1.04] tracking-tight text-balance">
              A legal calendar for hearings and deadlines
            </h1>
          </div>
          <div>
            <p className="max-w-[60ch] text-foreground/75">
              Add appointments and notes, link them to a matter and set a reminder. Record where each date came from, and verify any deadline independently before relying on it.
            </p>
            <UkPilotAccessActions />
          </div>
        </section>

        <section aria-labelledby="calendar-review" className={section}>
          <h2 id="calendar-review" className={sectionHeading}>Keep matter dates in one calendar</h2>
          <p className="mt-2 text-foreground/75">During the pilot, use the supplied fictional materials to practise reviewing dates alongside the rest of a matter.</p>
          <ol role="list" className="mt-4 grid items-start gap-[10px] md:mt-6 md:grid-cols-3 md:gap-[16px] min-[60rem]:items-stretch">
            {reviewSteps.map((step) => (
              <li key={step.title} className="min-w-0 rounded-2xl border border-border bg-card p-[16px] md:p-[22px]">
                {step.label && <p className="mb-1 text-sm font-semibold">{step.label}</p>}
                <h3 className="text-lg leading-[1.4] font-semibold">{step.title}</h3>
                <p className="mt-2 text-foreground/75">{step.description}</p>
              </li>
            ))}
          </ol>
        </section>

        {relatedGuidance.length > 0 && (
          <section aria-labelledby="calendar-related" className={section}>
            <h2 id="calendar-related" className={sectionHeading}>Related guidance</h2>
            <ul role="list" className="mt-4 max-w-[70ch] divide-y divide-border">
              {relatedGuidance.map((item) => (
                <li key={item.href} className="pb-3">
                  <Link
                    href={item.href}
                    className={`inline-flex min-h-11 max-w-full items-center rounded-sm font-semibold underline underline-offset-4 ${focus}`}
                  >
                    {item.label}
                  </Link>
                  <p className="text-foreground/75">{item.description}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>

      <FooterSectionBase tenantCode="UK" standalone currentPage="/calendar" />
    </div>
  )
}
