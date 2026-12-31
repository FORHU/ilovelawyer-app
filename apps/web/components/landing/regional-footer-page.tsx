"use client"

import Link from "next/link"
import { useTranslation } from "react-i18next"
import { FooterSectionBase } from "@/components/landing/footer-section-base"
import { LandingNavbar } from "@/components/landing/navbar"
import { REGIONAL_FOOTER_PAGES, regionalFooterLabel, type RegionalFooterPage, type RegionalFooterTenant } from "@/config/public-footer-pages"
import { getRegionalFooterCopy } from "@/lib/landing/regional-footer-copy"
import { TerminalMockWindow } from "@/components/landing/terminal-mock-window"
import { PANEL_TEXTURES, cardKeyOf, panelsForTenant } from "@/components/landing/terminal-panel-cards"

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-gold"
const INLINE_LINK = `font-semibold text-foreground underline underline-offset-4 ${FOCUS}`
const TARGET_LINK = `inline-flex min-h-11 max-w-full items-center align-middle ${INLINE_LINK}`
const ACTION = `inline-flex min-h-12 w-full items-center justify-center rounded-full px-6 py-2.5 text-center font-semibold underline-offset-4 hover:underline md:w-auto ${FOCUS}`

export function RegionalFooterPageBody({
  tenantCode,
  page,
}: {
  tenantCode: RegionalFooterTenant
  page: RegionalFooterPage
}) {
  // LandingLocaleProvider (see regional-footer-content.tsx) supplies the visitor's display language.
  const { i18n } = useTranslation()
  const copy = getRegionalFooterCopy(tenantCode, i18n.language)
  const pageLabel = (key: RegionalFooterPage) => regionalFooterLabel(key, tenantCode, copy.language) ?? ""
  const { path, layout } = REGIONAL_FOOTER_PAGES[page]
  const { heading, intro, sections, related, caption } = copy.pages[page]
  const { signIn, signUp, resetPassword, audience, skip } = copy.ui
  const help = page === "helpCentre"
  const accounts = help
    ? [{ href: "/login", label: signIn }, { href: "/forgot-password", label: resetPassword }, { href: "/signup", label: signUp }]
    : [{ href: "/signup", label: signUp }, { href: "/login", label: signIn }]
  const korean = copy.language === "ko"
  const headingWrap = korean ? "break-keep [overflow-wrap:anywhere]" : ""
  const mainId = `${path.slice(1)}-main`
  const titleId = `${path.slice(1)}-title`
  const Step = layout === "workflow" ? "li" : "div"
  const stepStyle = {
    faq: "py-4",
    workflow: "rounded-2xl border border-border bg-card p-4 md:p-5.5",
    guidance: "rounded-2xl border border-border bg-card p-4 md:p-5.5",
    showcase: "rounded-xl border border-white/25 p-4",
  }[layout]
  const panels = panelsForTenant(tenantCode)
  const steps = sections.map(({ label, heading, body, pane }, index) => {
    const panel = layout === "showcase" && pane ? panels.find((p) => cardKeyOf(p) === pane) : undefined
    return (
      <Step key={heading} className={`min-w-0 ${stepStyle}`}>
        {panel && (
          <div
            className="mb-4 min-w-0 rounded-lg bg-brand-navy-950 bg-cover bg-center p-3"
            style={{ backgroundImage: `url('${PANEL_TEXTURES[index % PANEL_TEXTURES.length]}')` }}
          >
            <TerminalMockWindow panel={panel} tenantCode={tenantCode} placement="inline" />
          </div>
        )}
        {label && <p className="mb-1 text-sm font-semibold">{label}</p>}
        <h2 className={`text-lg font-semibold leading-[1.4] ${headingWrap}`}>{heading}</h2>
        <p className={`mt-2 ${layout === "showcase" ? "text-white/85" : "text-foreground/85"}`}>
          {typeof body === "string" ? body : body.map((part) => (
            typeof part === "string" ? part : (
              part.href.startsWith("mailto:") ? (
                <a key={part.href} href={part.href} className={TARGET_LINK}>{part.label}</a>
              ) : (
                <Link key={part.href} href={part.href} className={TARGET_LINK}>{part.label}</Link>
              )
            )
          ))}
        </p>
      </Step>
    )
  })

  return (
    <>
      <a
        href={`#${mainId}`}
        className={`sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-3 focus:z-(--z-header-drawer) focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-sm focus:bg-card focus:px-3 ${FOCUS}`}
      >
        {skip}
      </a>
      <LandingNavbar overHero={false} sectionLinks={false} sticky />
      <main
        id={mainId}
        tabIndex={-1}
        className={`mx-auto w-[calc(100%-2.5rem)] max-w-280 flex-1 md:w-[calc(100%-4rem)] [html:has(&)]:scroll-auto ${korean ? "text-base leading-[1.7] md:text-[1.0625rem]" : "leading-[1.65]"}`}
      >
        <section
          aria-labelledby={titleId}
          className="grid items-center gap-5 py-9 md:pt-14 md:pb-12 min-[60rem]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] min-[60rem]:gap-16 min-[60rem]:pt-19 min-[60rem]:pb-16"
        >
          <div className="min-w-0">
            {!help && (
              <p className="mb-2 font-semibold">
                {pageLabel(page)}{page !== "aiConsultation" && ` · ${audience}`}
              </p>
            )}
            <h1
              id={titleId}
              className={`text-balance ${korean
                ? `text-[clamp(2.25rem,5.25vw,4rem)] leading-[1.2] font-semibold ${headingWrap}`
                : "max-w-[15ch] font-display text-[clamp(2.375rem,6vw,4.5rem)] leading-[1.04] tracking-tight"}`}
            >
              {heading}
            </h1>
          </div>
          <div className="min-w-0">
            <p className={`max-w-[60ch] text-foreground/85 ${korean ? "" : "md:text-lg"}`}>{intro}</p>
            <div className="mt-5.5 flex flex-wrap gap-3">
              {accounts.map(({ href, label }, index) => (
                <Link key={href} href={href} className={`${ACTION} ${index === 0 ? "bg-brand-gold text-brand-gold-foreground" : "border border-border bg-card"}`}>
                  {label}
                </Link>
              ))}
            </div>
          </div>
        </section>

        <div className="border-t border-border py-8 md:py-12">
          {layout === "faq" ? (
            <div className="max-w-[70ch] divide-y divide-border rounded-2xl border border-border bg-card px-4 md:px-6">{steps}</div>
          ) : layout === "showcase" ? (
            <figure className="rounded-2xl border border-white/25 bg-brand-navy-900 p-4 text-white md:p-8">
              <figcaption className="mb-4 border-s-2 border-brand-gold ps-3 md:mb-6 md:ps-4.5">{caption}</figcaption>
              <div className="grid gap-3 md:grid-cols-2 md:gap-4">{steps}</div>
            </figure>
          ) : layout === "workflow" ? (
            <ol role="list" className={`grid gap-2.5 md:gap-4 ${steps.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
              {steps}
            </ol>
          ) : (
            <div className="grid gap-2.5 md:grid-cols-2 md:gap-4">{steps}</div>
          )}
          {related && (
            <ul role="list" className="mt-5 flex flex-wrap gap-x-6 gap-y-2">
              {related.map((key) => {
                return <li key={key} className="min-w-0"><Link href={REGIONAL_FOOTER_PAGES[key].path} className={TARGET_LINK}>{pageLabel(key)}</Link></li>
              })}
            </ul>
          )}
        </div>
      </main>
      <FooterSectionBase tenantCode={tenantCode} standalone currentPage={path} />
    </>
  )
}
