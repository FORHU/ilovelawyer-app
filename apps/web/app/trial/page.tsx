import type { Metadata } from "next"
import Link from "next/link"
import { LandingNavbar } from "@/components/landing/navbar"
import { getTenantCodeHint } from "@/lib/tenant-code/get-tenant-code-hint"
import GuestTrial from "./guest-trial"

const title = "UK Lawyer Workspace Pilot | ilovelawyer"
const description = "Explore AI-assisted legal research and case preparation in the ilovelawyer UK lawyer pilot. Use your invitation email to get started or sign in."

export async function generateMetadata(): Promise<Metadata> {
  if (await getTenantCodeHint() !== "UK") return {}

  return {
    title: { absolute: title },
    description,
    robots: { index: false, follow: false },
    openGraph: { title, description, url: "/trial", locale: "en_GB", type: "website" },
    twitter: { title, description },
  }
}

const workflows = [
  {
    title: "Start with a research question",
    body: "Use a fictional scenario to see how the assistant helps you frame a legal research question and identify possible lines of enquiry.",
  },
  {
    title: "Review the research response",
    body: "Read the suggested lines of enquiry and check them against your own research.",
  },
  {
    title: "Prepare a matter for review",
    body: "For a pilot walkthrough, start with a fictional matter. Outline the key facts, list the questions you want to investigate and make a note of the sources you want to check.",
  },
]

const questions = [
  {
    title: "Who can join?",
    body: "The UK lawyer workspace pilot is open to invited lawyers. Use the link in your invitation email to set up access.",
  },
  {
    title: "What should I use for a first walkthrough?",
    body: "Start with a fictional scenario. Leave out client names, confidential information and identifying details.",
  },
  {
    title: "What if my invitation link has expired?",
    body: "Contact the person who invited you to check your access.",
  },
]

const WRAP = "mx-auto w-[calc(100%-2.5rem)] max-w-280 md:w-[calc(100%-4rem)]"
const SECTION = "border-t border-border py-8 md:pt-11 md:pb-12"
const SECTION_HEADING = "font-display text-[clamp(1.75rem,3.5vw,2.625rem)] leading-[1.12] tracking-tight"
const ITEM_HEADING = "text-[1.0625rem] font-semibold leading-[1.4]"
const SECONDARY_TEXT = "text-foreground/75"
const LINK_FOCUS = "rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-gold"

export default async function TrialPage() {
  if (await getTenantCodeHint() !== "UK") return <GuestTrial />

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground [overflow-wrap:anywhere]">
      <a
        href="#pilot-main"
        className={`sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-3 focus:z-(--z-header-drawer) focus:inline-flex focus:min-h-11 focus:items-center focus:bg-card focus:px-3 ${LINK_FOCUS}`}
      >
        Skip to content
      </a>
      <LandingNavbar compact />

      <main id="pilot-main" tabIndex={-1} className={`${WRAP} flex-1 leading-[1.65]`}>
        <section
          aria-labelledby="pilot-title"
          className="grid items-center gap-6 py-9 md:pt-14 md:pb-12 min-[60rem]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] min-[60rem]:gap-16 min-[60rem]:pt-20 min-[60rem]:pb-18"
        >
          <div>
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 text-[0.8125rem] font-semibold">
              <span aria-hidden="true" className="size-1.75 shrink-0 rounded-full bg-brand-gold" />
              Invitation only
            </p>
            <h1 id="pilot-title" className="max-w-[16ch] font-display text-[clamp(2.375rem,5.2vw,4.25rem)] leading-[1.04] tracking-tight text-balance">
              UK lawyer workspace pilot
            </h1>
            <p className={`mt-3.5 max-w-[42ch] md:mt-5 md:text-lg md:leading-[1.65] ${SECONDARY_TEXT}`}>
              Explore AI-assisted legal research and case preparation in the ilovelawyer workspace.
            </p>
          </div>

          <div className="max-w-160 rounded-2xl border border-white/25 bg-brand-navy-900 p-5 text-white/80 md:p-7">
            <p>The pilot is open to invited lawyers.</p>
            <p className="mt-2">If you’ve received an invitation, use the link in your email to set up your account.</p>
            <Link
              href="/login"
              className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-brand-gold px-6 py-2.5 text-center font-semibold text-brand-gold-foreground underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-gold md:w-auto"
            >
              Sign in
            </Link>
          </div>
        </section>

        <section aria-labelledby="pilot-explore" className={SECTION}>
          <h2 id="pilot-explore" className={SECTION_HEADING}>What you can explore</h2>
          <div className="mt-4 grid gap-2.5 md:mt-5.5 md:grid-cols-3 md:gap-4">
            {workflows.map((item) => (
              <article key={item.title} className="rounded-xl border border-border bg-card p-4 md:p-5.5">
                <h3 className={ITEM_HEADING}>{item.title}</h3>
                <p className={`mt-2 ${SECONDARY_TEXT}`}>{item.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section aria-labelledby="pilot-access" className={SECTION}>
          <h2 id="pilot-access" className={SECTION_HEADING}>How to access the pilot</h2>
          <ol className="mt-5 max-w-[64ch] list-decimal space-y-2 pl-[1.6em] [&>li]:pl-1.5 [&>li]:marker:font-bold [&>li]:marker:text-brand-gold">
            <li>Open the invitation link from your ilovelawyer email.</li>
            <li>Follow the setup instructions using the email address that received the invitation.</li>
            <li>If you’ve already set up your account, sign in to the lawyer workspace.</li>
          </ol>
        </section>

        <section aria-labelledby="pilot-questions" className={SECTION}>
          <h2 id="pilot-questions" className={SECTION_HEADING}>Pilot questions</h2>
          <div className="mt-4.5 max-w-[68ch] divide-y divide-border">
            {questions.map((item) => (
              <article key={item.title} className="py-3.5">
                <h3 className={ITEM_HEADING}>{item.title}</h3>
                <p className={`mt-2 ${SECONDARY_TEXT}`}>{item.body}</p>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-card">
        <div className={`${WRAP} flex flex-wrap items-center gap-x-5 gap-y-1 py-3 text-sm`}>
          <span>ilovelawyer</span>
          <Link href="/privacy" className={`inline-flex min-h-11 items-center underline underline-offset-4 ${LINK_FOCUS}`}>Privacy policy</Link>
          <Link href="/terms" className={`inline-flex min-h-11 items-center underline underline-offset-4 ${LINK_FOCUS}`}>Terms of service</Link>
        </div>
      </footer>
    </div>
  )
}
