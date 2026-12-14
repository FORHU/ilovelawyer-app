import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { FooterSectionBase } from "@/components/landing/footer-section-base"
import { UkPilotAccessActions } from "@/components/landing/uk-pilot-access-actions"
import { LandingNavbar } from "@/components/landing/navbar"
import { RegionalFooterContent, getRegionalFooterMetadata } from "@/components/landing/regional-footer-content"
import { TerminalMockWindow } from "@/components/landing/terminal-mock-window"
import { PANEL_TEXTURES, cardKeyOf, cardTitleOf, orderForCategory, panelsForTenant } from "@/components/landing/terminal-panel-cards"
import { PageJsonLd } from "@/components/landing/page-json-ld"
import { shareImages } from "@/config/share-images"
import { getTenantCodeHint } from "@/lib/tenant-code/get-tenant-code-hint"
import { UK_PILOT_DOCUMENT_POLICY } from "@/lib/seo/uk-faq"
import { UK_PILOT_INVITATION_GUIDANCE } from "@/components/landing/uk-pilot-access-actions"

const title = "Legal Case Analysis Terminal for UK Solicitors | ilovelawyer"
const description = "Analyse a matter in one view: the facts, the law, the evidence and the other side’s arguments. See ilovelawyer’s Legal Terminal with a fictional inheritance dispute."

export async function generateMetadata(): Promise<Metadata> {
  const tenantCode = await getTenantCodeHint()
  if (tenantCode === null) return {}
  if (tenantCode !== "UK") return getRegionalFooterMetadata(tenantCode, "legalTerminal")

  return {
    title: { absolute: title },
    description,
    robots: { index: true, follow: true },
    alternates: { canonical: "/legal-terminal" },
    openGraph: { title, description, url: "/legal-terminal", locale: "en_GB", type: "website", images: shareImages("UK", title) },
    twitter: { card: "summary_large_image", title, description, images: shareImages("UK", title) },
  }
}

const questions = [
  {
    title: "What is agreed?",
    body: "The deceased made regular transfers to the claimant, and the bank statements record them. Keep those recorded facts separate from each side’s explanation of why the payments were made.",
  },
  {
    title: "Where do the accounts differ?",
    body: "The claimant says the payments were maintenance. The trustees say they were gifts and question the claimant’s financial need. Note which documents each account relies on.",
  },
  {
    title: "What should you check next?",
    body: "Look for any record that explains the payments and for the evidence of the claimant’s needs that is still outstanding. Confirm the timing point before you rely on any assessment.",
  },
]

const SECTION = "border-t border-border py-8 md:pt-12 md:pb-13"
const SECTION_HEADING = "max-w-[30ch] font-display text-[clamp(1.75rem,4vw,2.75rem)] leading-[1.12] tracking-tight text-balance"
const SECONDARY_TEXT = "text-foreground/75"
const LINK_FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-gold"

const paneDescriptions: Record<string, string> = {
  command: "Start with the parties, the claim and the main risks. The fictional example flags questions about when the claim was brought and what the payments were for.",
  law: "Review the legislation and cases listed for the fictional claim. The preview includes authorities that may support the argument and one that may weigh against it.",
  procedure: "See how the proposed approach connects to the evidence the team needs. The example focuses on establishing the purpose of the recurring payments.",
  redTeam: "Consider how the other side might challenge the claim. In the example, the trustees argue that the recurring payments were gifts and question the claimant’s financial need.",
  chat: "See a sample exchange about the documents that might support a maintenance argument. The answer points to bank statements and flags that the purpose of the transfers still needs checking.",
  evidence: "Follow the events alongside the documents listed for each one. The example traces recurring payments to bank statements and the beneficiary’s identity to the will.",
  legalIssues: "See which questions are open and which facts still need checking. The example puts each issue alongside the relevant authority or evidence to review.",
  mindMap: "See the legal basis, key facts, possible remedies and risks in one view. The example puts disputed payments and questions about timing alongside the proposed claim.",
  weaknesses: "See where the argument is vulnerable. The example flags the lack of a record explaining the payments and evidence of the claimant’s needs that is still outstanding.",
  chatResponse: "Read an example of an AI answer to a focused legal question. Check the sources it cites and the factual assumptions behind its provisional answer.",
  witnesses: "See who might give evidence and what each person could speak to. The example lists the claimant, the executor and a GP whose evidence is outstanding.",
  decisions: "Review the evidence for and against a provisional assessment. The example shows why regular transfers may support one interpretation while leaving room for a competing explanation.",
  attackStrategy: "See proposed steps to advance the claim and what each step needs. In the example, the bank records are available and the GP statement is still outstanding.",
  strengths: "See what may support the claim and why it matters. The example highlights recurring transfers, the identity of the beneficiary and the estate accounts.",
  caseReconstruction: "Follow one account of events with facts, inferences and allegations marked separately. The example distinguishes the recorded transfers from the disputed explanation for them.",
  defenseStrategy: "Review possible responses to the trustees’ objections. The example shows where the timing objection still depends on confirming which grant of representation came first.",
  damages: "Compare the possible orders considered in the example. The preview sets out periodic payments, a lump sum and a property transfer with their status in the fictional claim.",
  theories: "Compare two explanations of the claim side by side. One emphasises the recurring transfers and the other focuses on evidence of the claimant’s unmet needs.",
  audioOverview: "See how a sample audio briefing is broken into chapters. The preview lists the parties and claim, the question of financial support and possible orders.",
}

const previewCards = orderForCategory(panelsForTenant("UK"), "all")
  .map((panel, index) => ({ panel, key: cardKeyOf(panel), texture: PANEL_TEXTURES[index % PANEL_TEXTURES.length] }))

export default async function LegalTerminalShowcasePage() {
  const tenantCode = await getTenantCodeHint()
  if (tenantCode === null) notFound()
  if (tenantCode !== "UK") return <RegionalFooterContent tenantCode={tenantCode} page="legalTerminal" />

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground [overflow-wrap:anywhere]">
      <a
        href="#legal-terminal-main"
        className={`sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-3 focus:z-(--z-header-drawer) focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-sm focus:bg-card focus:px-3 ${LINK_FOCUS}`}
      >
        Skip to content
      </a>
      <LandingNavbar overHero={false} sectionLinks={false} sticky />
      <PageJsonLd tenantCode="UK" page="legalTerminal" />

      <main id="legal-terminal-main" tabIndex={-1} className="mx-auto w-[calc(100%-2.5rem)] max-w-280 flex-1 leading-[1.65] md:w-[calc(100%-4rem)]">
        <section
          aria-labelledby="legal-terminal-title"
          className="grid items-center gap-5 py-9 md:pt-14 md:pb-12 min-[60rem]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] min-[60rem]:gap-16 min-[60rem]:pt-19 min-[60rem]:pb-16"
        >
          <div className="min-w-0">
            <p className="mb-2 font-semibold">Legal Terminal · For UK solicitors</p>
            <h1 id="legal-terminal-title" className="max-w-[15ch] font-display text-[clamp(2.375rem,6vw,4.5rem)] leading-[1.04] tracking-tight text-balance">
              Legal case analysis in one view
            </h1>
          </div>
          <div>
            <p className={`max-w-[60ch] md:text-lg md:leading-[1.65] ${SECONDARY_TEXT}`}>
              For UK solicitors preparing a matter. The Legal Terminal sets out views of one matter side by side: the facts, the law, the evidence, the other side’s likely arguments and the questions still open. The previews below use a fictional inheritance dispute.
            </p>
            <UkPilotAccessActions />
          </div>
        </section>

        <section aria-labelledby="legal-terminal-previews" className={SECTION}>
          <h2 id="legal-terminal-previews" className={SECTION_HEADING}>What each pane shows</h2>
          <p className="mt-3 text-sm font-semibold">Fictional inheritance dispute</p>
          <p className={`mt-2 max-w-[66ch] ${SECONDARY_TEXT}`}>
            Every preview uses the same fictional matter. A claimant seeks provision from an estate, and the parties disagree about why the deceased made regular payments to the claimant. Each pane shows one part of the picture.
          </p>
          <p className={`mt-4 max-w-[66ch] ${SECONDARY_TEXT}`}>
            AI assessments shown here are examples for a solicitor to review. They are not conclusions about any real matter.
          </p>
          <ul role="list" className="mt-6 grid gap-4">
            {previewCards.map(({ panel, key, texture }) => (
              <li
                key={key}
                className="grid min-w-0 items-start gap-4 rounded-2xl border border-border bg-card p-4 min-[900px]:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] min-[900px]:gap-6 min-[900px]:p-6"
              >
                <div>
                  <h3 className="font-display text-[1.375rem] leading-[1.2] min-[900px]:text-2xl min-[900px]:leading-[1.2]">
                    {cardTitleOf(panel)}
                  </h3>
                  <p className={`mt-2 max-w-[42ch] leading-[1.6] ${SECONDARY_TEXT}`}>{paneDescriptions[key]}</p>
                </div>
                <div
                  className="min-w-0 rounded-xl bg-brand-navy-950 bg-cover bg-center p-3"
                  style={{ backgroundImage: `url('${texture}')` }}
                >
                  <TerminalMockWindow panel={panel} tenantCode="UK" placement="inline" />
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="legal-terminal-walkthrough" className={SECTION}>
          <h2 id="legal-terminal-walkthrough" className={SECTION_HEADING}>Work through the fictional matter</h2>
          <p className={`mt-4 max-w-[66ch] ${SECONDARY_TEXT}`}>
            Take the inheritance dispute from the previews above and work through three questions, as you would when reviewing a real matter.
          </p>
          <ol role="list" className="mt-4 grid gap-2.5 md:mt-6 md:grid-cols-3 md:gap-4">
            {questions.map(({ title, body }, index) => (
              <li key={title} className="min-w-0 rounded-2xl border border-border bg-card p-4 md:p-5.5">
                <span aria-hidden="true" className="mb-2 block font-display text-2xl leading-none text-brand-gold">{index + 1}.</span>
                <h3 className="text-lg font-semibold leading-[1.4]">{title}</h3>
                <p className={`mt-2 ${SECONDARY_TEXT}`}>{body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="legal-terminal-access" className={SECTION}>
          <h2 id="legal-terminal-access" className={SECTION_HEADING}>UK lawyer pilot access</h2>
          <p className={`mt-4 max-w-[66ch] ${SECONDARY_TEXT}`}>
            {UK_PILOT_INVITATION_GUIDANCE} {UK_PILOT_DOCUMENT_POLICY} Leave out client names, confidential details and identifying information.
          </p>
        </section>
      </main>

      <FooterSectionBase tenantCode="UK" standalone currentPage="/legal-terminal" />
    </div>
  )
}
