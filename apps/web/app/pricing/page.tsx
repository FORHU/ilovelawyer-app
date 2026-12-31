import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { FooterSectionBase } from "@/components/landing/footer-section-base"
import { UkPilotAccessActions } from "@/components/landing/uk-pilot-access-actions"
import { LandingNavbar } from "@/components/landing/navbar"
import { RegionalFooterContent, getRegionalFooterMetadata } from "@/components/landing/regional-footer-content"
import { getRequestOrigin } from "@/lib/tenant-code/get-request-origin"
import { PageJsonLd } from "@/components/landing/page-json-ld"
import { shareImages } from "@/config/share-images"
import { getTenantCodeHint } from "@/lib/tenant-code/get-tenant-code-hint"
import { getUkLawyerPlans } from "./catalog"

const PAGE_PATH = "/pricing"
const title = "Legal Software Pricing for UK Solicitors | ilovelawyer"
const description = "What ilovelawyer plans for UK solicitors cover, what to weigh when choosing one and how pricing works during the invitation-only UK pilot."

export async function generateMetadata(): Promise<Metadata> {
  const tenantCode = await getTenantCodeHint()
  if (tenantCode === null) return {}
  if (tenantCode !== "UK") return getRegionalFooterMetadata(tenantCode, "plansAndPricing")

  return {
    title: { absolute: title },
    description,
    robots: { index: true, follow: true },
    alternates: { canonical: PAGE_PATH },
    openGraph: { title, description, url: PAGE_PATH, locale: "en_GB", type: "website", images: shareImages("UK", title) },
    twitter: { card: "summary_large_image", title, description, images: shareImages("UK", title) },
  }
}

const considerations = [
  {
    title: "Case allowance",
    body: "Consider how many matters you expect to prepare in the workspace.",
  },
  {
    title: "AI usage",
    body: "Consider how often you expect to use AI-assisted research and case preparation. Include the time you’ll need to review the responses and check the relevant sources.",
  },
]

const priceFormat = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" })
const SECTION = "border-t border-border py-8 md:pt-12 md:pb-13"
const SECTION_HEADING = "font-display text-[clamp(1.75rem,4vw,2.75rem)] leading-[1.12] tracking-tight text-balance"
const ITEM_HEADING = "text-lg font-semibold leading-[1.4]"
const SECONDARY_TEXT = "text-foreground/75"
const LINK_FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-gold"

export default async function PricingPage() {
  const tenantCode = await getTenantCodeHint()
  if (tenantCode === null) notFound()
  if (tenantCode !== "UK") return <RegionalFooterContent tenantCode={tenantCode} page="plansAndPricing" />

  const plans = await getUkLawyerPlans(await getRequestOrigin())
  const hasPrices = plans.length > 0

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground [overflow-wrap:anywhere]">
      <a
        href="#pricing-main"
        className={`sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-3 focus:z-(--z-header-drawer) focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-sm focus:bg-card focus:px-3 ${LINK_FOCUS}`}
      >
        Skip to content
      </a>
      <LandingNavbar overHero={false} sectionLinks={false} sticky />
      <PageJsonLd tenantCode="UK" page="plansAndPricing" />

      <main id="pricing-main" tabIndex={-1} className="mx-auto w-[calc(100%-40px)] max-w-280 flex-1 text-base leading-[1.65] md:w-[calc(100%-64px)]">
        <section
          aria-labelledby="pricing-title"
          className="grid items-end gap-4 py-7 md:pt-10 md:pb-8 min-[60rem]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] min-[60rem]:gap-12 min-[60rem]:pt-12.5 min-[60rem]:pb-11"
        >
          <div className="min-w-0">
            <p className="mb-2 font-semibold">Plans and pricing · For UK solicitors</p>
            <h1 id="pricing-title" className="max-w-[16ch] font-display text-[clamp(2.375rem,5vw,4rem)] leading-[1.04] tracking-tight text-balance">
              Legal software pricing for UK solicitors
            </h1>
          </div>
          <div>
            <p className={`max-w-[60ch] ${SECONDARY_TEXT}`}>
              Choose a plan by your expected caseload and how often you’ll use AI-assisted research. During the invitation-only pilot, confirm the terms with the person who invited you.
            </p>
            <UkPilotAccessActions />
          </div>
        </section>

        {hasPrices && (
          <section aria-labelledby="pricing-plans" className="rounded-2xl border border-white/20 bg-brand-navy-900 px-3.5 py-5 text-white md:rounded-3xl md:px-8 md:py-7.5">
            <h2 id="pricing-plans" className="font-display text-[clamp(1.75rem,3vw,2.375rem)] leading-[1.15] tracking-tight">Plans</h2>
            <p className="mt-2 text-sm text-white/80">Confirm plan terms with your pilot contact before relying on the prices shown here.</p>
            <ul role="list" className="mt-3.5 grid gap-2.5 md:mt-5.5 md:grid-cols-3 md:gap-4">
              {plans.map(({ code, name, amountMinor }) => (
                <li key={code} className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] items-center gap-3 rounded-xl border border-white/20 bg-white/5 p-3.5 md:row-span-2 md:grid-cols-1 md:grid-rows-subgrid md:items-start md:gap-y-4.5 md:px-5 md:py-5.5">
                  <h3 className="font-display text-[1.3125rem] leading-[1.2] md:text-2xl">{name}</h3>
                  <p className="grid min-w-0 gap-0.75 text-right md:gap-1.5 md:text-left">
                    <span className="font-display text-[clamp(1.875rem,8vw,2.5rem)] leading-none tracking-[-0.045em] text-amber-300 lining-nums tabular-nums md:text-[clamp(2.375rem,4.3vw,3.625rem)]">{priceFormat.format(amountMinor / 100)}</span>{" "}
                    <span className="text-xs leading-[1.65] text-white/80 md:text-sm">per lawyer per month</span>
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="pricing-considerations" className={hasPrices ? "py-8 md:pt-12 md:pb-13" : SECTION}>
          <h2 id="pricing-considerations" className={SECTION_HEADING}>What to consider when choosing a plan</h2>
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            {considerations.map((item) => (
              <article key={item.title} className="min-w-0">
                <h3 className={ITEM_HEADING}>{item.title}</h3>
                <p className={`mt-1 ${SECONDARY_TEXT}`}>{item.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section aria-labelledby="pricing-pilot-access" className={SECTION}>
          <h2 id="pricing-pilot-access" className={SECTION_HEADING}>UK pilot access</h2>
          <div className="mt-4 max-w-[70ch] divide-y divide-border md:mt-6">
            <div className="pb-4">
              <h3 className={ITEM_HEADING}>Can I join the pilot from this page?</h3>
              <p className={`mt-2 ${SECONDARY_TEXT}`}>
                The UK lawyer pilot is open to invited lawyers. Use the link in your invitation email to get started, or visit the pilot page for sign-in instructions.
              </p>
            </div>
            <div className="pt-4">
              <h3 className={ITEM_HEADING}>How do I check the offer that applies to me?</h3>
              <p className={`mt-2 ${SECONDARY_TEXT}`}>If you’ve been invited, ask the person who invited you about the plan terms applicable to you.</p>
            </div>
            <div className="py-4">
              <h3 className={ITEM_HEADING}>{hasPrices ? "Where can I find billing terms?" : "Where can I find current prices and billing terms?"}</h3>
              <p className={`mt-2 ${SECONDARY_TEXT}`}>
                {hasPrices
                  ? "If you’ve been invited and have questions about the offer or its billing terms, contact the person who invited you."
                  : "A public price list and billing terms are not shown here during the invitation-only pilot. If you’ve been invited and have questions about the offer, contact the person who invited you."}
              </p>
            </div>
          </div>
        </section>
      </main>

      <FooterSectionBase tenantCode="UK" standalone currentPage={PAGE_PATH} />
    </div>
  )
}
