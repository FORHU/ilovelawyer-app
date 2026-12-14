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

const title = "Matter Management Workspace for UK Solicitors | ilovelawyer"
const description = "Plan a matter review in one legal workspace: set the decision it needs to make, rank the open questions that could change it and record the next step."

export async function generateMetadata(): Promise<Metadata> {
  const tenantCode = await getTenantCodeHint()
  if (tenantCode === null) return {}
  if (tenantCode !== "UK") return getRegionalFooterMetadata(tenantCode, "caseWorkspace")

  return {
    title: { absolute: title },
    description,
    robots: { index: true, follow: true },
    alternates: { canonical: "/case-workspace" },
    openGraph: { title, description, url: "/case-workspace", locale: "en_GB", type: "website", images: shareImages("UK", title) },
    twitter: { card: "summary_large_image", title, description, images: shareImages("UK", title) },
  }
}

const workflow = [
  {
    title: "Define the decision",
    body: "Write one sentence on what the review needs to resolve, such as whether to accept a proposal or what to ask the other side for. If there are several issues, start with the one that affects the next decision.",
  },
  {
    title: "Rank the open questions",
    body: "List the questions that could change your view. For each one, note whether it needs research, a conversation with the client or a closer look at the evidence, and deal with the most important first.",
  },
  {
    title: "Record the outcome",
    body: "Write down what you decided, what is still open and who does what next. When you or a colleague return to the matter, you start from that note.",
  },
]

const example = [
  {
    term: "The situation",
    detail: "A supplier proposes moving three deliveries back by two weeks and asks for a reply by Friday.",
  },
  {
    term: "The decision",
    detail: "Whether to accept the new schedule, ask for changes or reserve the client’s position.",
  },
  {
    term: "The checks",
    detail: "Which orders the change covers, what the contract says about varying delivery dates and whether the delay causes the client a loss.",
  },
  {
    term: "The next step",
    detail: "Confirm the affected orders with the client before replying.",
  },
]

type AnswerPart = string | { href: string; label: string }

const questions: { title: string; body: AnswerPart[] }[] = [
  {
    title: "Where should I start if I’m still gathering documents?",
    body: ["Use ", { href: "/case-files", label: "Case Files" }, " for a walkthrough on organising documents and key dates. Return here when you’re ready to decide what the matter review needs to resolve."],
  },
  {
    title: "What should a case brief include?",
    body: ["Summarise the issue, the key facts and the evidence, then record the questions that are still open. Review the brief against the original material before using it."],
  },
  {
    title: "What material can I use during the pilot?",
    body: [UK_PILOT_DOCUMENT_POLICY],
  },
  {
    title: "How do I get access to the UK lawyer workspace?",
    body: ["Access is by invitation during the UK pilot. Follow the link in your invitation email to set up access, or see the pilot page."],
  },
]

const SECTION = "border-t border-border py-8 md:pt-12 md:pb-13"
const SECTION_HEADING = "max-w-[30ch] font-display text-[clamp(1.75rem,4vw,2.75rem)] leading-[1.12] tracking-tight text-balance"
const ITEM_HEADING = "text-lg font-semibold leading-[1.4]"
const SECONDARY_TEXT = "text-foreground/75"
const LINK_FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-gold"

export default async function CaseWorkspacePage() {
  const tenantCode = await getTenantCodeHint()
  if (tenantCode === null) notFound()
  if (tenantCode !== "UK") return <RegionalFooterContent tenantCode={tenantCode} page="caseWorkspace" />

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground [overflow-wrap:anywhere]">
      <a
        href="#case-workspace-main"
        className={`sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-3 focus:z-(--z-header-drawer) focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-sm focus:bg-card focus:px-3 ${LINK_FOCUS}`}
      >
        Skip to content
      </a>
      <LandingNavbar overHero={false} sectionLinks={false} sticky />
      <PageJsonLd tenantCode="UK" page="caseWorkspace" faq={questions.map(({ title, body }) => ({ question: title, answer: body }))} />

      <main id="case-workspace-main" tabIndex={-1} className="mx-auto w-[calc(100%-2.5rem)] max-w-280 flex-1 leading-[1.65] md:w-[calc(100%-4rem)]">
        <section
          aria-labelledby="case-workspace-title"
          className="grid items-center gap-5 py-9 md:pt-14 md:pb-12 min-[60rem]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] min-[60rem]:gap-16 min-[60rem]:pt-19 min-[60rem]:pb-16"
        >
          <div className="min-w-0">
            <p className="mb-2 font-semibold">Case Workspace · For UK solicitors</p>
            <h1 id="case-workspace-title" className="max-w-[15ch] font-display text-[clamp(2.375rem,6vw,4.5rem)] leading-[1.04] tracking-tight text-balance">
              A matter workspace for UK solicitors
            </h1>
          </div>
          <div>
            <p className={`max-w-[60ch] md:text-lg md:leading-[1.65] ${SECONDARY_TEXT}`}>
              For UK solicitors preparing a matter. Decide what the review needs to resolve, rank the open questions that could change your view, and leave with a recorded next step that you or a colleague can pick up.
            </p>
            <UkPilotAccessActions />
          </div>
        </section>

        <section aria-labelledby="case-workspace-workflow" className={SECTION}>
          <h2 id="case-workspace-workflow" className={SECTION_HEADING}>Three steps to a focused review</h2>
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

        <section aria-labelledby="case-workspace-example" className={SECTION}>
          <div className="grid items-start gap-4 rounded-2xl border border-white/25 bg-brand-navy-900 p-5 text-white md:gap-6 md:p-8 min-[60rem]:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)] min-[60rem]:gap-x-10">
            <h2 id="case-workspace-example" className={SECTION_HEADING}>Fictional walkthrough</h2>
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
                {UK_PILOT_DOCUMENT_POLICY} Leave out client names, confidential information and identifying details.
              </p>
            </div>
          </div>
        </section>

        <section aria-labelledby="case-workspace-questions" className={SECTION}>
          <h2 id="case-workspace-questions" className={SECTION_HEADING}>Common questions</h2>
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

      <FooterSectionBase tenantCode="UK" standalone currentPage="/case-workspace" />
    </div>
  )
}
