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
import { UK_PILOT_DOCUMENT_POLICY } from "@/lib/seo/uk-faq"

const PAGE_PATH = "/research-library"
const title = "UK Case Law & Legislation Search for Solicitors | ilovelawyer"
const description = "Search UK judgments and legislation from Find Case Law and legislation.gov.uk, read each source in full and note what it supports. For UK solicitors in the pilot."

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
    title: "Search or browse",
    body: "Browse recent judgments from UK courts and tribunals by court, or search UK Acts and Statutory Instruments by title or citation, such as “Equality Act 2010”.",
  },
  {
    title: "Read it at source",
    body: "Open the judgment or the legislation itself before you rely on it. For legislation, check the version that applies on the date that matters to your question.",
  },
  {
    title: "Note what it supports",
    body: "Record the passage that bears on your point, any limits such as a different jurisdiction or different facts, and what you still need to check.",
  },
]

const researchNote = [
  {
    label: "Research question",
    value: "When does a notice of a delivery change count as received under the fictional supply agreement?",
  },
  {
    label: "Sources",
    value: "Clause 8 of the fictional agreement, and two judgments on contractual notice clauses found in the Library.",
  },
  {
    label: "Why it matters",
    value: "Clause 8 may say when a notice counts as received, which decides whether the buyer was told in time.",
  },
  {
    label: "Status",
    value: "Clause 8 reviewed. Both judgments found but not yet read.",
  },
  {
    label: "Next check",
    value: "Confirm clause 8 is from the version both parties signed, then read the two judgments in full.",
  },
]

type AnswerPart = string | { href: string; label: string }

const questions: { title: string; body: AnswerPart[] }[] = [
  {
    title: "Where do the judgments and legislation come from?",
    body: ["Judgments come from The National Archives’ Find Case Law service, and legislation comes from legislation.gov.uk. Open the original before you rely on it."],
  },
  {
    title: "Does a search result tell me whether an authority applies?",
    body: ["No. The Library helps you find and read sources. It isn’t legal advice, and whether an authority applies to your matter is for your own professional judgement."],
  },
  {
    title: "How do I frame the research question first?",
    body: ["See ", { href: "/ai-legal-consultation", label: "AI Legal Consultation" }, " for an example of turning the facts of a matter into a focused research question."],
  },
  {
    title: "What material can I use during the pilot?",
    body: [UK_PILOT_DOCUMENT_POLICY],
  },
  {
    title: "How do I get access?",
    body: ["Access is by invitation during the UK pilot. Follow the link in your invitation email to set up access, or see the pilot page."],
  },
]

const SECTION = "border-t border-border py-8 md:pt-12 md:pb-13"
const SECTION_HEADING = "max-w-[30ch] font-display text-[clamp(1.75rem,4vw,2.75rem)] leading-[1.12] tracking-tight text-balance"
const ITEM_HEADING = "text-lg font-semibold leading-[1.4]"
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
      <PageJsonLd tenantCode="UK" page="researchLibrary" faq={questions.map(({ title, body }) => ({ question: title, answer: body }))} />

      <main id="research-library-main" tabIndex={-1} className="mx-auto w-[calc(100%-2.5rem)] max-w-280 flex-1 leading-[1.65] md:w-[calc(100%-4rem)]">
        <section
          aria-labelledby="research-library-title"
          className="grid items-center gap-5 py-9 md:pt-14 md:pb-12 min-[60rem]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] min-[60rem]:gap-16 min-[60rem]:pt-19 min-[60rem]:pb-16"
        >
          <div className="min-w-0">
            <p className="mb-2 font-semibold">Research Library · For UK solicitors</p>
            <h1 id="research-library-title" className="max-w-[15ch] font-display text-[clamp(2.375rem,6vw,4.5rem)] leading-[1.04] tracking-tight text-balance">
              Search UK case law and legislation
            </h1>
          </div>
          <div>
            <p className={`max-w-[60ch] ${SECONDARY_TEXT}`}>
              For UK solicitors researching a matter. Browse judgments from UK courts and tribunals, or search UK Acts and Statutory Instruments by title or citation. Read each source in full, then note what it supports and what you still need to check.
            </p>
            <UkPilotAccessActions />
          </div>
        </section>

        <section aria-labelledby="research-library-workflow" className={SECTION}>
          <h2 id="research-library-workflow" className={SECTION_HEADING}>From search to source note</h2>
          <ol role="list" className="mt-4 grid gap-2.5 md:mt-6 md:grid-cols-3 md:gap-4">
            {workflow.map((step, index) => (
              <li key={step.title} className="min-w-0 rounded-2xl border border-border bg-card p-4 md:p-5.5">
                <span aria-hidden="true" className="mb-2 block font-display text-2xl leading-none text-brand-gold">{index + 1}.</span>
                <h3 className={ITEM_HEADING}>{step.title}</h3>
                <p className={`mt-2 ${SECONDARY_TEXT}`}>{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="research-library-note" className={SECTION}>
          <div className="rounded-2xl border border-white/25 bg-brand-navy-900 p-5 text-white md:p-8">
            <h2 id="research-library-note" className={SECTION_HEADING}>Fictional example</h2>
            <p className="mt-3"><strong>A source note you can pick up later.</strong> Keep the question, the sources, what they show and what you haven’t read yet together, so you or a colleague can carry on from where you stopped.</p>
            <dl className="mt-4 divide-y divide-brand-gold/50 border-y border-brand-gold/50 md:mt-6">
              {researchNote.map(({ label, value }) => (
                <div key={label} className="grid gap-1 py-3 md:grid-cols-[11rem_minmax(0,1fr)] md:gap-5">
                  <dt className="font-semibold">{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-sm leading-[1.65] text-white/80">
              {UK_PILOT_DOCUMENT_POLICY} Leave out client names, confidential documents and identifying details.
            </p>
          </div>
        </section>

        <section aria-labelledby="research-library-questions" className={SECTION}>
          <h2 id="research-library-questions" className={SECTION_HEADING}>Common questions</h2>
          <div className="mt-4 max-w-[70ch] divide-y divide-border">
            {questions.map((question) => (
              <article key={question.title} className="py-4">
                <h3 className={ITEM_HEADING}>{question.title}</h3>
                <p className={`mt-2 ${SECONDARY_TEXT}`}>
                  {question.body.map((part) => (
                    typeof part === "string" ? part : (
                      <Link
                        key={part.href}
                        href={part.href}
                        className={`inline-flex min-h-11 max-w-full items-center align-middle font-semibold text-foreground underline underline-offset-4 ${LINK_FOCUS}`}
                      >
                        {part.label}
                      </Link>
                    )
                  ))}
                </p>
              </article>
            ))}
          </div>
        </section>
      </main>

      <FooterSectionBase tenantCode="UK" standalone currentPage={PAGE_PATH} />
    </div>
  )
}
