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

const PAGE_PATH = "/research-library"
const title = "Research Library for UK Solicitors | ilovelawyer"
const description = "See how UK solicitors can keep a record of sources, why they matter and what to check next. Learn about the invitation-only ilovelawyer pilot."

export async function generateMetadata(): Promise<Metadata> {
  const tenantCode = await getTenantCodeHint()
  if (tenantCode === null) return {}
  if (tenantCode !== "UK") return getRegionalFooterMetadata(tenantCode, "researchLibrary")

  return {
    title: { absolute: title },
    description,
    robots: { index: true, follow: true },
    alternates: { canonical: PAGE_PATH },
    openGraph: { title, description, url: PAGE_PATH, locale: "en_GB", type: "website", images: shareImages("UK", title) },
    twitter: { card: "summary_large_image", title, description, images: shareImages("UK", title) },
  }
}

const workflow = [
  {
    title: "Identify the source",
    body: "Record the title, citation or reference, and the link to the original. For legislation, make a note of the version relevant to your question.",
  },
  {
    title: "Explain why it matters",
    body: "Write a short note on the point you’re checking and the passage that bears on it. Include any limits on how you might use it, such as a different jurisdiction or factual context.",
  },
  {
    title: "Mark what still needs checking",
    body: "Separate the sources you’ve reviewed from references you’ve yet to open. Note the next check and the date you last reviewed the record.",
  },
]

const researchNote = [
  {
    label: "Research question",
    value: "What did the parties agree about how to give notice of a delivery change?",
  },
  {
    label: "Source to check",
    value: "The notice clause in the fictional agreement, clause 8",
  },
  {
    label: "Why it matters",
    value: "It may specify when a notice counts as received.",
  },
  {
    label: "Next check",
    value: "Confirm that clause 8 is from the version both parties signed.",
  },
]

const SECTION = "border-t border-border py-8 md:pt-12 md:pb-13"
const SECTION_HEADING = "max-w-[30ch] font-display text-[clamp(1.75rem,4vw,2.75rem)] leading-[1.12] tracking-tight text-balance"
const SECONDARY_TEXT = "text-foreground/75"
const LINK_FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-gold"

export default async function ResearchLibraryPage() {
  const tenantCode = await getTenantCodeHint()
  if (tenantCode === null) notFound()
  if (tenantCode !== "UK") return <RegionalFooterContent tenantCode={tenantCode} page="researchLibrary" />

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground [overflow-wrap:anywhere]">
      <a
        href="#research-library-main"
        className={`sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-3 focus:z-(--z-header-drawer) focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-sm focus:bg-card focus:px-3 ${LINK_FOCUS}`}
      >
        Skip to content
      </a>
      <LandingNavbar overHero={false} sectionLinks={false} sticky />
      <PageJsonLd tenantCode="UK" page="researchLibrary" />

      <main id="research-library-main" tabIndex={-1} className="mx-auto w-[calc(100%-2.5rem)] max-w-280 flex-1 leading-[1.65] md:w-[calc(100%-4rem)]">
        <section
          aria-labelledby="research-library-title"
          className="grid items-center gap-5 py-9 md:pt-14 md:pb-12 min-[60rem]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] min-[60rem]:gap-16 min-[60rem]:pt-19 min-[60rem]:pb-16"
        >
          <div className="min-w-0">
            <p className="mb-2 font-semibold">Research Library · For UK solicitors</p>
            <h1 id="research-library-title" className="max-w-[15ch] font-display text-[clamp(2.375rem,6vw,4.5rem)] leading-[1.04] tracking-tight text-balance">
              Keep a research record you can revisit
            </h1>
          </div>
          <div>
            <p className={`max-w-[60ch] ${SECONDARY_TEXT}`}>
              Record what you checked, why it matters and what’s still open, so you can pick up the research when you return to the matter.
            </p>
            <UkPilotAccessActions />
          </div>
        </section>

        <section aria-labelledby="research-library-workflow" className={SECTION}>
          <h2 id="research-library-workflow" className={SECTION_HEADING}>Build a research record you can revisit</h2>
          <ol role="list" className="mt-4 grid gap-2.5 md:mt-6 md:grid-cols-3 md:gap-4">
            {workflow.map((step, index) => (
              <li key={step.title} className="min-w-0 rounded-2xl border border-border bg-card p-4 md:p-5.5">
                <span aria-hidden="true" className="mb-2 block font-display text-2xl leading-none text-brand-gold">{index + 1}.</span>
                <h3 className="text-lg font-semibold leading-[1.4]">{step.title}</h3>
                <p className={`mt-2 ${SECONDARY_TEXT}`}>{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="research-library-note" className={SECTION}>
          <div className="rounded-2xl border border-white/25 bg-brand-navy-900 p-5 text-white md:p-8">
            <h2 id="research-library-note" className={SECTION_HEADING}>Fictional example</h2>
            <p className="mt-3"><strong>Leave a clear source note.</strong> Note the original source, the relevant passage and the next check, such as whether a clause comes from the version both parties signed.</p>
            <dl className="mt-4 divide-y divide-brand-gold/50 border-y border-brand-gold/50 md:mt-6">
              {researchNote.map(({ label, value }) => (
                <div key={label} className="grid gap-1 py-3 md:grid-cols-[11rem_minmax(0,1fr)] md:gap-5">
                  <dt className="font-semibold">{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-sm leading-[1.65] text-white/80">
              Use fictional material for your first walkthrough. Leave out client names, confidential documents and identifying details.
            </p>
          </div>
        </section>

        <section aria-labelledby="research-library-related" className={SECTION}>
          <h2 id="research-library-related" className={SECTION_HEADING}>Need to frame the research question first?</h2>
          <p className={`mt-2 max-w-[70ch] ${SECONDARY_TEXT}`}>
            See{" "}
            <Link
              href="/ai-legal-consultation"
              className={`inline-flex min-h-11 max-w-full items-center align-middle font-semibold text-foreground underline underline-offset-4 ${LINK_FOCUS}`}
            >
              AI Legal Consultation
            </Link>{" "}
            for an example of turning a broad question into a research plan.
          </p>
        </section>
      </main>

      <FooterSectionBase tenantCode="UK" standalone currentPage={PAGE_PATH} />
    </div>
  )
}
