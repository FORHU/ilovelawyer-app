import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { FooterSectionBase } from "@/components/landing/footer-section-base"
import { UkPilotAccessActions } from "@/components/landing/uk-pilot-access-actions"
import { LandingNavbar } from "@/components/landing/navbar"
import { RegionalFooterContent, getRegionalFooterMetadata } from "@/components/landing/regional-footer-content"
import { PageJsonLd } from "@/components/landing/page-json-ld"
import { shareImages } from "@/config/share-images"
import { getTenantCodeHint } from "@/lib/tenant-code/get-tenant-code-hint"

const title = "AI Legal Consultation for UK Solicitors | ilovelawyer"
const description = "See how UK solicitors can use ilovelawyer’s AI assistant to explore research questions, organise case facts and review what to check next. Learn about pilot access."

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
    body: "Start with a short chronology. Separate what you know from what you still need to establish. Give the question a jurisdiction and a date where they matter.",
  },
  {
    title: "Ask a focused question",
    body: "Ask the assistant to suggest issues to research, assumptions to test or types of authority to look for. Follow up on one issue at a time so you can assess the response against the facts you provided.",
  },
  {
    title: "Check before relying on the response",
    body: "Review the suggested lines of enquiry and check them against your own research. Check any cited authority against the original source and decide whether it applies to the matter.",
  },
]

const questions = [
  {
    title: "Does an AI response count as legal advice?",
    body: "The assistant supports research and case preparation. The solicitor remains responsible for checking the research and deciding what advice to give. This page provides product information. It does not offer a consultation with a solicitor.",
  },
  {
    title: "Can I open the assistant from this page?",
    body: "The assistant is available through the lawyer workspace during the invitation-only UK pilot. See the pilot page for access instructions.",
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
      <PageJsonLd tenantCode="UK" page="aiConsultation" />

      <main id="consultation-main" tabIndex={-1} className="mx-auto w-[calc(100%-2.5rem)] max-w-280 flex-1 leading-[1.65] md:w-[calc(100%-4rem)]">
        <section
          aria-labelledby="consultation-title"
          className="grid items-center gap-5 py-9 md:pt-14 md:pb-12 min-[60rem]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] min-[60rem]:gap-16 min-[60rem]:pt-19 min-[60rem]:pb-16"
        >
          <div className="min-w-0">
            <p className="mb-2 font-semibold">AI Legal Consultation</p>
            <h1 id="consultation-title" className="max-w-[15ch] font-display text-[clamp(2.375rem,6vw,4.5rem)] leading-[1.04] tracking-tight text-balance">
              Turn a legal question into a research plan
            </h1>
          </div>
          <div>
            <p className={`max-w-[60ch] md:text-lg md:leading-[1.65] ${SECONDARY_TEXT}`}>
              For UK solicitors preparing a matter. Start with the facts, identify the legal issues and decide which original sources to read. For advice about your own matter, speak with a qualified lawyer.
            </p>
            <UkPilotAccessActions />
          </div>
        </section>

        <section aria-labelledby="consultation-workflow" className={SECTION}>
          <h2 id="consultation-workflow" className={`${SECTION_HEADING} min-[60rem]:max-w-none`}>From a broad question to a research plan</h2>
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
            <p className="select-text border-s-2 border-brand-gold ps-4.5 leading-[1.6] md:text-lg md:leading-[1.6]">
              <strong>Start with one question.</strong> A supplier says it gave notice of a delivery change. Ask what facts would establish when the other party received it, then check the sources yourself.
            </p>
            <p className="text-sm leading-[1.65] text-white/80 min-[60rem]:col-start-2">
              Use a fictional scenario for your first walkthrough. Leave out client names, confidential information and identifying details.
            </p>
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
