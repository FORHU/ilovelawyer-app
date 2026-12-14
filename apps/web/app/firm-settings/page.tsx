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

const path = "/firm-settings"
const title = "Firm Workspace Settings for UK Solicitors | ilovelawyer"
const description = "Where UK solicitors change their own profile, who manages firm workspace members and roles, and who to ask when a change affects colleagues."

export async function generateMetadata(): Promise<Metadata> {
  const tenantCode = await getTenantCodeHint()
  if (tenantCode === null) return {}
  if (tenantCode !== "UK") return getRegionalFooterMetadata(tenantCode, "firmSettings")

  return {
    title: { absolute: title },
    description,
    robots: { index: true, follow: true },
    alternates: { canonical: path },
    openGraph: { title, description, url: path, locale: "en_GB", type: "website", images: shareImages("UK", title) },
    twitter: { card: "summary_large_image", title, description, images: shareImages("UK", title) },
  }
}

const section = "border-t border-border py-8 md:pt-12 md:pb-13"
const sectionHeading = "font-display text-[clamp(1.75rem,4vw,2.75rem)] leading-[1.12] tracking-tight text-balance"
const card = "min-w-0 rounded-2xl border border-border bg-card p-4 md:p-5.5"
const cardHeading = "text-lg font-semibold leading-[1.4]"
const linkFocus = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-gold"

const relatedGuidance = [
  {
    href: "/roles-and-permissions",
    title: "Roles and permissions",
    description: "Check which firm workspace or matter you’re expected to access.",
  },
  {
    href: "/invite-your-team",
    title: "Invite your team",
    description: "See what to confirm before a colleague joins the pilot.",
  },
]

export default async function FirmSettingsPage() {
  const tenantCode = await getTenantCodeHint()
  if (tenantCode === null) notFound()
  if (tenantCode !== "UK") return <RegionalFooterContent tenantCode={tenantCode} page="firmSettings" />

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground [overflow-wrap:anywhere]">
      <a
        href="#firm-settings-main"
        className={`sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-3 focus:z-(--z-header-drawer) focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-sm focus:bg-card focus:px-3 ${linkFocus}`}
      >
        Skip to content
      </a>
      <LandingNavbar overHero={false} sectionLinks={false} sticky />
      <PageJsonLd tenantCode="UK" page="firmSettings" />

      <main id="firm-settings-main" tabIndex={-1} className="mx-auto w-[calc(100%-2.5rem)] max-w-280 flex-1 text-base leading-[1.65] md:w-[calc(100%-4rem)]">
        <section
          aria-labelledby="firm-settings-title"
          className="grid items-start gap-5 py-9 md:pt-14 md:pb-12 min-[60rem]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] min-[60rem]:gap-16 min-[60rem]:pt-19 min-[60rem]:pb-16"
        >
          <div className="min-w-0">
            <p className="mb-2 font-semibold">Firm settings · For UK solicitors</p>
            <h1 id="firm-settings-title" className="max-w-[17ch] font-display text-[clamp(2.375rem,6vw,4.5rem)] leading-[1.04] tracking-tight text-balance">
              Firm workspace settings and your profile
            </h1>
          </div>
          <div>
            <p className="max-w-[60ch] text-foreground/75">
              Your profile covers your own account. Firm changes, such as who joins the workspace and with which role, are made by an Owner or Admin.
            </p>
            <UkPilotAccessActions />
          </div>
        </section>

        <section aria-labelledby="where-to-start" className={section}>
          <h2 id="where-to-start" className={sectionHeading}>Where to start</h2>
          <div className="mt-4 grid items-start gap-2.5 md:mt-6 md:grid-cols-2 md:gap-4">
            <article className={card}>
              <h3 className={cardHeading}>Your profile</h3>
              <p className="mt-2 text-foreground/75">
                For a change to your individual account, check which email address received your pilot invitation. If you can’t sign in or need help with the account, contact the person who invited you.
              </p>
            </article>
            <article className={card}>
              <h3 className={cardHeading}>Changes that affect colleagues</h3>
              <p className="mt-2 text-foreground/75">
                Name the workspace and the people affected, then agree the change with your firm’s Owner or Admin, or with your pilot contact.
              </p>
            </article>
          </div>
        </section>

        <section aria-labelledby="related-guidance" className={section}>
          <h2 id="related-guidance" className={sectionHeading}>Related guidance</h2>
          <ul role="list" className="mt-4 grid max-w-[66ch] gap-3">
            {relatedGuidance.map(({ href, title, description }) => (
              <li key={href}>
                <Link
                  href={href}
                  className={`inline-flex min-h-11 items-center rounded-sm font-semibold underline underline-offset-4 ${linkFocus}`}
                >
                  {title}
                </Link>
                <p className="text-foreground/75">{description}</p>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <FooterSectionBase tenantCode="UK" standalone currentPage={path} />
    </div>
  )
}
