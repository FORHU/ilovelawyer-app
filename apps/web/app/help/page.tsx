import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { FaqAnswer } from "@/components/landing/faq-answer"
import { FooterSectionBase } from "@/components/landing/footer-section-base"
import { UK_PILOT_INVITATION_GUIDANCE } from "@/components/landing/uk-pilot-access-actions"
import { LandingNavbar } from "@/components/landing/navbar"
import { RegionalFooterContent, getRegionalFooterMetadata } from "@/components/landing/regional-footer-content"
import { UK_FAQ_ITEMS, UK_FAQ_TOPICS } from "@/lib/seo/uk-faq"
import { PageJsonLd } from "@/components/landing/page-json-ld"
import { shareImages } from "@/config/share-images"
import { getTenantCodeHint } from "@/lib/tenant-code/get-tenant-code-hint"

const title = "UK Help Centre and FAQ | ilovelawyer"
const description = "Get help with UK lawyer pilot invitations, sign-in and password resets, and find answers about ilovelawyer research, case preparation and firm access."

export async function generateMetadata(): Promise<Metadata> {
  const tenantCode = await getTenantCodeHint()
  if (tenantCode === null) return {}
  if (tenantCode !== "UK") return getRegionalFooterMetadata(tenantCode, "helpCentre")

  return {
    title: { absolute: title },
    description,
    robots: { index: true, follow: true },
    alternates: { canonical: "/help" },
    openGraph: { title, description, url: "/help", locale: "en_GB", type: "website", images: shareImages("UK", title) },
    twitter: { card: "summary_large_image", title, description, images: shareImages("UK", title) },
  }
}

const section = "border-t border-border py-8 md:py-12"
const sectionHeading = "font-display text-[clamp(1.75rem,4vw,2.75rem)] leading-[1.12] tracking-tight text-balance"
const questionHeading = "text-lg font-semibold leading-[1.4]"
const focus = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-gold"
const inlineLink = `font-semibold text-foreground underline underline-offset-4 ${focus}`
const action = `inline-flex min-h-12 w-full items-center justify-center rounded-full px-6 py-2.5 text-center font-semibold underline-offset-4 hover:underline md:w-auto ${focus}`
const supportEmail = "ilovelawyer@forhu.ai"

export default async function HelpPage() {
  const tenantCode = await getTenantCodeHint()
  if (tenantCode === null) notFound()
  if (tenantCode !== "UK") return <RegionalFooterContent tenantCode={tenantCode} page="helpCentre" />

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground [overflow-wrap:anywhere]">
      <a
        href="#help-main"
        className={`sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-3 focus:z-(--z-header-drawer) focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-sm focus:bg-card focus:px-3 ${focus}`}
      >
        Skip to content
      </a>
      <LandingNavbar overHero={false} sectionLinks={false} sticky />
      <PageJsonLd tenantCode="UK" page="helpCentre" faq={UK_FAQ_ITEMS.map(({ question, answer }) => ({ question, answer }))} />

      {/* Keep native fragment focus and scrolling in sync on this page. */}
      <main id="help-main" tabIndex={-1} className="mx-auto w-[calc(100%-2.5rem)] max-w-280 flex-1 leading-[1.65] md:w-[calc(100%-4rem)] [html:has(&)]:scroll-auto">
        <section
          aria-labelledby="help-title"
          className="grid items-center gap-5 py-9 md:pt-14 md:pb-12 min-[60rem]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] min-[60rem]:gap-16 min-[60rem]:pt-19 min-[60rem]:pb-16"
        >
          <h1 id="help-title" className="max-w-[15ch] font-display text-[clamp(2.375rem,6vw,4.5rem)] leading-[1.04] tracking-tight text-balance">
            Get help with the UK lawyer pilot
          </h1>
          <div>
            <p className="max-w-[60ch] text-foreground/75 md:text-lg md:leading-[1.65]">
              Find your next step if you’re setting up an invited account, trying to sign in or looking for an answer about the workspace.
            </p>
            <div className="mt-5.5 flex flex-wrap gap-3">
              <Link href="/login" className={`${action} bg-brand-gold text-brand-gold-foreground`}>
                Sign in
              </Link>
              <Link href="/forgot-password" className={`${action} border border-border bg-card`}>
                Reset your password
              </Link>
              <Link href="/trial" className={`${action} border border-border bg-card`}>
                View UK pilot access
              </Link>
            </div>
            <p className="mt-3 max-w-[44ch] text-sm text-foreground/75">{UK_PILOT_INVITATION_GUIDANCE}</p>
          </div>
        </section>

        <section aria-labelledby="account-help" className={section}>
          <h2 id="account-help" className={sectionHeading}>Invitation and account help</h2>
          <div className="mt-4 max-w-[70ch] divide-y divide-border rounded-2xl border border-border bg-card px-4 md:mt-6 md:px-6">
            <div className="py-4">
              <h3 className={questionHeading}>Start with the email that received your invitation.</h3>
              <p className="mt-2 text-foreground/75">
                Follow the invitation to set up access, or use password reset if you already have an account. If the link has expired or you were expecting an invitation, contact the person coordinating your pilot access.
              </p>
            </div>
            <div className="py-4">
              <h3 className={questionHeading}>What if I can’t sign in?</h3>
              <p className="mt-2 text-foreground/75">
                Use the email address that received your invitation. If you’ve already set up your account and forgotten your password,{" "}
                <Link href="/forgot-password" className={inlineLink}>reset your password</Link>.
              </p>
            </div>
            <div className="py-4">
              <h3 className={questionHeading}>How can I contact ilovelawyer?</h3>
              <p className="mt-2 text-foreground/75">
                Email <a href={`mailto:${supportEmail}`} className={inlineLink}>{supportEmail}</a>. Include the step you were trying to complete and the error you saw, with personal and case details removed. Keep passwords, invitation links and case documents out of your message.
              </p>
            </div>
          </div>
        </section>

        <div className={`${section} grid items-start gap-8 min-[60rem]:grid-cols-[13.5rem_minmax(0,1fr)] min-[60rem]:gap-10`}>
          <nav
            aria-labelledby="help-topics"
            className="rounded-2xl border border-border bg-card p-4 min-[60rem]:[@media(min-height:36em)]:sticky min-[60rem]:top-6"
          >
            <h2 id="help-topics" className="px-2 font-semibold">On this page</h2>
            <ul className="mt-1">
              {UK_FAQ_TOPICS.map(({ id, title }) => (
                <li key={id}>
                  <a href={`#${id}`} className={`flex min-h-11 items-center rounded-sm px-2 py-2 underline underline-offset-4 ${focus}`}>
                    {title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <section aria-labelledby="product-questions" className="min-w-0 max-w-[70ch]">
            <h2 id="product-questions" className={sectionHeading}>Product questions</h2>
            <div className="mt-6 space-y-8 md:space-y-12">
              {UK_FAQ_TOPICS.map(({ id, title }) => (
                <section key={id} aria-labelledby={id}>
                  <h3
                    id={id}
                    tabIndex={-1}
                    className={`scroll-mt-24 font-display text-2xl leading-tight tracking-tight md:text-3xl ${focus}`}
                  >
                    {title}
                  </h3>
                  <div className="mt-3 divide-y divide-border border-t border-border">
                    {UK_FAQ_ITEMS.filter((item) => item.topic === id).map(({ question, answer }) => (
                      <div key={question} className="py-4">
                        <h4 className={questionHeading}>{question}</h4>
                        <p className="mt-2 text-foreground/75"><FaqAnswer answer={answer} /></p>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </section>
        </div>
      </main>

      <FooterSectionBase tenantCode="UK" standalone currentPage="/help" />
    </div>
  )
}
