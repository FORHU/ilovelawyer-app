import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { FooterSectionBase } from "@/components/landing/footer-section-base"
import { UkPilotAccessActions } from "@/components/landing/uk-pilot-access-actions"
import { LandingNavbar } from "@/components/landing/navbar"
import { RegionalFooterContent, getRegionalFooterMetadata } from "@/components/landing/regional-footer-content"
import { PageJsonLd } from "@/components/landing/page-json-ld"
import { shareImages } from "@/config/share-images"
import { getTenantCodeHint } from "@/lib/tenant-code/get-tenant-code-hint"
import { UK_PILOT_DOCUMENT_POLICY } from "@/lib/seo/uk-faq"

const title = "AI Legal Research Assistant for UK Solicitors | ilovelawyer"
const description = "Set out the facts, ask a focused question and plan which UK sources to check with ilovelawyer’s AI legal research assistant. General information, not legal advice."

export async function generateMetadata(): Promise<Metadata> {
  const tenantCode = await getTenantCodeHint()
  if (tenantCode === null) return {}
  if (tenantCode !== "UK") return getRegionalFooterMetadata(tenantCode, "aiConsultation")

  return {
    title: { absolute: title },
    description,
    robots: { index: true, follow: true },
    alternates: { canonical: "/ai-legal-consultation" },
    openGraph: { title, description, url: "/ai-legal-consultation", locale: "en_GB", type: "website", images: shareImages("UK", title) },
    twitter: { card: "summary_large_image", title, description, images: shareImages("UK", title) },
  }
}

const workflow = [
  {
    title: "Set out the facts",
    body: "Write a short chronology. Mark what is agreed, what is disputed and what you still need to find out. Say which jurisdiction applies and which dates matter.",
  },
  {
    title: "Ask one focused question",
    body: "Ask which issues to research, which assumptions to test or what kind of authority to look for. Take one issue at a time, so you can read each response against the facts you gave.",
  },
  {
    title: "Check the sources yourself",
    body: "Treat the response as a set of leads. Open each authority it mentions, read the passage in the original and decide whether it applies to the matter before you rely on it.",
  },
]

const example = [
  {
    term: "The facts",
    detail: "A supplier says it emailed a change to the delivery dates on 3 March. The buyer says it first saw the email on 10 March, after the original date had passed.",
  },
  {
    term: "The question",
    detail: "What would establish when the buyer received the notice, and does the contract say how notice must be given?",
  },
  {
    term: "Your checks",
    detail: "Read the contract’s notice clause and the email records, then check any authority the response mentions against the original source.",
  },
]

const questions = [
  {
    title: "Is an AI response legal advice?",
    body: "No. The assistant supports research and case preparation. You remain responsible for checking the research and deciding what advice to give. This page describes the product. It is not a consultation with a solicitor.",
  },
  {
    title: "What should I check before relying on a response?",
    body: "Check that each authority exists, read the original passage and decide whether it supports the point in your matter. Confirm that it applies in the right jurisdiction and that it is still current.",
  },
  {
    title: "Which parts of the UK does it cover?",
    body: "The UK site covers England and Wales, Scotland and Northern Ireland. State the jurisdiction in your question, because the law can differ between them.",
  },
  {
    title: "Can I use real client matters during the pilot?",
    body: `${UK_PILOT_DOCUMENT_POLICY} Keep client names and confidential information out of your questions.`,
  },
  {
    title: "How do I get access?",
    body: "The assistant is in the lawyer workspace, which is open to invited lawyers during the UK pilot. Follow the link in your invitation email to set up access, or see the pilot page.",
  },
]

const SECTION = "border-t border-border py-8 md:pt-12 md:pb-13"
const SECTION_HEADING = "max-w-[30ch] font-display text-[clamp(1.75rem,4vw,2.75rem)] leading-[1.12] tracking-tight text-balance"
const ITEM_HEADING = "text-lg font-semibold leading-[1.4]"
const SECONDARY_TEXT = "text-foreground/75"
const LINK_FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-gold"

export default async function AiLegalConsultationPage() {
  const tenantCode = await getTenantCodeHint()
  if (tenantCode === null) notFound()
  if (tenantCode !== "UK") return <RegionalFooterContent tenantCode={tenantCode} page="aiConsultation" />

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground [overflow-wrap:anywhere]">
      <a
        href="#consultation-main"
        className={`sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-3 focus:z-(--z-header-drawer) focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-sm focus:bg-card focus:px-3 ${LINK_FOCUS}`}
      >
        Skip to content
      </a>
      <LandingNavbar overHero={false} sectionLinks={false} sticky />
      <PageJsonLd tenantCode="UK" page="aiConsultation" faq={questions.map(({ title, body }) => ({ question: title, answer: body }))} />

      <main id="consultation-main" tabIndex={-1} className="mx-auto w-[calc(100%-2.5rem)] max-w-280 flex-1 leading-[1.65] md:w-[calc(100%-4rem)]">
        <section
          aria-labelledby="consultation-title"
          className="grid items-center gap-5 py-9 md:pt-14 md:pb-12 min-[60rem]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] min-[60rem]:gap-16 min-[60rem]:pt-19 min-[60rem]:pb-16"
        >
          <div className="min-w-0">
            <p className="mb-2 font-semibold">AI Legal Consultation</p>
            <h1 id="consultation-title" className="max-w-[15ch] font-display text-[clamp(2.375rem,6vw,4.5rem)] leading-[1.04] tracking-tight text-balance">
              AI legal research for UK solicitors
            </h1>
          </div>
          <div>
            <p className={`max-w-[60ch] md:text-lg md:leading-[1.65] ${SECONDARY_TEXT}`}>
              For UK solicitors preparing a matter. Set out the facts, ask the assistant which issues and authorities to look at, and leave with a list of original sources to read. You stay in charge of the research and the advice. For advice about your own matter, speak with a qualified lawyer.
            </p>
            <UkPilotAccessActions />
          </div>
        </section>

        <section aria-labelledby="consultation-workflow" className={SECTION}>
          <h2 id="consultation-workflow" className={`${SECTION_HEADING} min-[60rem]:max-w-none`}>How it fits into your research</h2>
          <ol role="list" className="mt-4 grid gap-2.5 md:mt-6 md:grid-cols-3 md:gap-4">
            {workflow.map((step, index) => (
              <li key={step.title} className="min-w-0 rounded-2xl border border-border bg-card p-4 md:p-5.5">
                <span aria-hidden="true" className="mb-2 block font-display text-2xl leading-none text-brand-gold">{index + 1}.</span>
                <h3 className={ITEM_HEADING}>{step.title}</h3>
                <p className={`mt-2.5 ${SECONDARY_TEXT}`}>{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="consultation-example" className={SECTION}>
          <div className="grid items-start gap-4 rounded-2xl border border-white/25 bg-brand-navy-900 p-5 text-white md:gap-6 md:p-8 min-[60rem]:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)] min-[60rem]:gap-x-10">
            <h2 id="consultation-example" className={SECTION_HEADING}>Fictional example</h2>
            <div className="min-w-0">
              <dl className="grid gap-3 border-s-2 border-brand-gold ps-4.5 leading-[1.6] md:gap-4 md:text-lg md:leading-[1.6]">
                {example.map((item) => (
                  <div key={item.term}>
                    <dt className="font-semibold">{item.term}</dt>
                    <dd className="select-text text-white/90">{item.detail}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 text-sm leading-[1.65] text-white/80">
                {UK_PILOT_DOCUMENT_POLICY} Leave out client names, confidential information and identifying details.
              </p>
            </div>
          </div>
        </section>

        <section aria-labelledby="consultation-questions" className={SECTION}>
          <h2 id="consultation-questions" className={SECTION_HEADING}>Common questions</h2>
          <div className="mt-4 max-w-[70ch] divide-y divide-border">
            {questions.map((question) => (
              <article key={question.title} className="py-4">
                <h3 className={ITEM_HEADING}>{question.title}</h3>
                <p className={`mt-2.5 ${SECONDARY_TEXT}`}>{question.body}</p>
              </article>
            ))}
          </div>
        </section>
      </main>

      <FooterSectionBase tenantCode="UK" standalone />
    </div>
  )
}
