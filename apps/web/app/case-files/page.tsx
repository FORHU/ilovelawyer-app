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

const title = "Case File Management for UK Solicitors | ilovelawyer"
const description = "Case file management for UK solicitors: keep a matter’s documents, key dates and open questions together, and see what each document supports before a review."

export async function generateMetadata(): Promise<Metadata> {
  const tenantCode = await getTenantCodeHint()
  if (tenantCode === null) return {}
  if (tenantCode !== "UK") return getRegionalFooterMetadata(tenantCode, "caseFiles")

  return {
    title: { absolute: title },
    description,
    robots: { index: true, follow: true },
    alternates: { canonical: "/case-files" },
    openGraph: { title, description, url: "/case-files", locale: "en_GB", type: "website", images: shareImages("UK", title) },
    twitter: { card: "summary_large_image", title, description, images: shareImages("UK", title) },
  }
}

const workflow = [
  {
    title: "Start with the key dates",
    body: "Write a short chronology of the events. Mark each date as confirmed or still to check, and note where it came from.",
  },
  {
    title: "Link each document to the facts",
    body: "For each event, list the documents that support it, such as an agreement, an email or a delivery record. Note what each one shows and what it doesn’t.",
  },
  {
    title: "Keep the open questions separate",
    body: "Record conflicting accounts, gaps in the evidence and documents you still need. Keep them apart from confirmed facts, so the next review starts with what is unresolved.",
  },
]

const example = [
  {
    term: "The dispute",
    detail: "A buyer says the goods arrived late. The supplier says it delivered them on time.",
  },
  {
    term: "The documents",
    detail: "An order confirmation with the agreed date, a delivery note signed on 12 March, and the buyer’s email of 14 March saying the goods hadn’t arrived.",
  },
  {
    term: "The open question",
    detail: "Who signed the delivery note, and for which order? Ask for the courier’s proof of delivery before the review.",
  },
]

type AnswerPart = string | { href: string; label: string }

const questions: { title: string; body: AnswerPart[] }[] = [
  {
    title: "Can I upload my own case files during the pilot?",
    body: [UK_PILOT_DOCUMENT_POLICY],
  },
  {
    title: "How should I handle documents that disagree?",
    body: ["Compare the originals, note exactly where the accounts differ and record what would resolve the difference. Keep both versions until you have resolved it."],
  },
  {
    title: "Who can open Case Files?",
    body: ["Access to the UK lawyer pilot is by invitation. Follow the link in your invitation email to set up access, or see the pilot page."],
  },
  {
    title: "Where can I explore a research question?",
    body: ["See ", { href: "/ai-legal-consultation", label: "AI Legal Consultation" }, " for how to turn a question from your case review into a research plan."],
  },
]

const SECTION = "border-t border-border py-8 md:pt-12 md:pb-13"
const SECTION_HEADING = "max-w-[30ch] font-display text-[clamp(1.75rem,4vw,2.75rem)] leading-[1.12] tracking-tight text-balance"
const ITEM_HEADING = "text-lg font-semibold leading-[1.4]"
const SECONDARY_TEXT = "text-foreground/75"
const LINK_FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-gold"

export default async function CaseFilesPage() {
  const tenantCode = await getTenantCodeHint()
  if (tenantCode === null) notFound()
  if (tenantCode !== "UK") return <RegionalFooterContent tenantCode={tenantCode} page="caseFiles" />

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground [overflow-wrap:anywhere]">
      <a
        href="#case-files-main"
        className={`sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-3 focus:z-(--z-header-drawer) focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-sm focus:bg-card focus:px-3 ${LINK_FOCUS}`}
      >
        Skip to content
      </a>
      <LandingNavbar overHero={false} sectionLinks={false} sticky />
      <PageJsonLd tenantCode="UK" page="caseFiles" faq={questions.map(({ title, body }) => ({ question: title, answer: body }))} />

      <main id="case-files-main" tabIndex={-1} className="mx-auto w-[calc(100%-2.5rem)] max-w-280 flex-1 leading-[1.65] md:w-[calc(100%-4rem)]">
        <section
          aria-labelledby="case-files-title"
          className="grid items-center gap-5 py-9 md:pt-14 md:pb-12 min-[60rem]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] min-[60rem]:gap-16 min-[60rem]:pt-19 min-[60rem]:pb-16"
        >
          <div className="min-w-0">
            <p className="mb-2 font-semibold">Case Files · For UK solicitors</p>
            <h1 id="case-files-title" className="max-w-[15ch] font-display text-[clamp(2.375rem,6vw,4.5rem)] leading-[1.04] tracking-tight text-balance">
              Case file management for UK solicitors
            </h1>
          </div>
          <div>
            <p className={`max-w-[60ch] md:text-lg md:leading-[1.65] ${SECONDARY_TEXT}`}>
              For UK solicitors preparing a matter. Put the key documents and dates in order, link each one to the facts it supports, and see what is agreed, what is disputed and what is still missing.
            </p>
            <UkPilotAccessActions />
          </div>
        </section>

        <section aria-labelledby="case-files-workflow" className={SECTION}>
          <h2 id="case-files-workflow" className={SECTION_HEADING}>Get a matter ready for review</h2>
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

        <section aria-labelledby="case-files-example" className={SECTION}>
          <div className="grid items-start gap-4 rounded-2xl border border-white/25 bg-brand-navy-900 p-5 text-white md:gap-6 md:p-8 min-[60rem]:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)] min-[60rem]:gap-x-10">
            <h2 id="case-files-example" className={SECTION_HEADING}>Fictional example</h2>
            <div className="min-w-0">
              <dl className="grid gap-3 border-s-2 border-brand-gold ps-3 leading-[1.6] md:gap-4 md:ps-4.5 md:text-lg md:leading-[1.6]">
                {example.map((item) => (
                  <div key={item.term}>
                    <dt className="font-semibold">{item.term}</dt>
                    <dd className="select-text text-white/90">{item.detail}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 text-sm leading-[1.65] text-white/80">
                {UK_PILOT_DOCUMENT_POLICY} Leave out client names, confidential documents and identifying details.
              </p>
            </div>
          </div>
        </section>

        <section aria-labelledby="case-files-questions" className={SECTION}>
          <h2 id="case-files-questions" className={SECTION_HEADING}>Common questions</h2>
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

      <FooterSectionBase tenantCode="UK" standalone currentPage="/case-files" />
    </div>
  )
}
