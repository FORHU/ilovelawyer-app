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

const path = "/invite-your-team"
const title = "Invite Colleagues to Your Firm Workspace | ilovelawyer UK"
const description = "How UK solicitors invite colleagues to an ilovelawyer firm workspace by email, choose each person’s role and agree matter access during the invitation-only pilot."

export async function generateMetadata(): Promise<Metadata> {
  const tenantCode = await getTenantCodeHint()
  if (tenantCode === null) return {}
  if (tenantCode !== "UK") return getRegionalFooterMetadata(tenantCode, "inviteYourTeam")

  return {
    title: { absolute: title },
    description,
    robots: { index: true, follow: true },
    alternates: { canonical: path },
    openGraph: { title, description, url: path, locale: "en_GB", type: "website", images: shareImages("UK", title) },
    twitter: { card: "summary_large_image", title, description, images: shareImages("UK", title) },
  }
}

const preparationSteps = [
  {
    title: "Confirm their pilot invitation",
    description: "If a colleague is expecting access to the pilot, ask them to check for an invitation addressed to them. If it hasn’t arrived, ask the person coordinating your firm’s pilot who should follow up.",
  },
  {
    title: "Add them to the firm workspace",
    description: "An Owner or Admin invites the colleague to the firm workspace by email and chooses their role: Owner, Admin or Member. A pilot invitation sets up a lawyer account only, so confirm workspace membership separately.",
  },
  {
    title: "Confirm which matters they need",
    description: "Agree which matters the colleague will work on, then give them View, Edit or Manage access to each one. Check with the person coordinating a matter before sharing any material.",
  },
]

const section = "border-t border-border py-8 md:pt-12 md:pb-13"
const sectionHeading = "font-display text-[clamp(1.75rem,4vw,2.75rem)] leading-[1.12] tracking-tight text-balance"
const linkFocus = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-gold"

export default async function InviteYourTeamPage() {
  const tenantCode = await getTenantCodeHint()
  if (tenantCode === null) notFound()
  if (tenantCode !== "UK") return <RegionalFooterContent tenantCode={tenantCode} page="inviteYourTeam" />

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground [overflow-wrap:anywhere]">
      <a
        href="#invite-your-team-main"
        className={`sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-3 focus:z-(--z-header-drawer) focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-sm focus:bg-card focus:px-3 ${linkFocus}`}
      >
        Skip to content
      </a>
      <LandingNavbar overHero={false} sectionLinks={false} sticky />
      <PageJsonLd tenantCode="UK" page="inviteYourTeam" />

      <main id="invite-your-team-main" tabIndex={-1} className="mx-auto w-[calc(100%-2.5rem)] max-w-280 flex-1 text-base leading-[1.65] md:w-[calc(100%-4rem)]">
        <section
          aria-labelledby="invite-your-team-title"
          className="grid items-center gap-5 py-9 md:pt-14 md:pb-12 min-[60rem]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] min-[60rem]:gap-16 min-[60rem]:pt-19 min-[60rem]:pb-16"
        >
          <div className="min-w-0">
            <p className="mb-2 font-semibold">Invite your team · For UK solicitors</p>
            <h1 id="invite-your-team-title" className="max-w-[17ch] font-display text-[clamp(2.375rem,6vw,4.5rem)] leading-[1.04] tracking-tight text-balance">
              Invite colleagues to your firm workspace
            </h1>
          </div>
          <div>
            <p className="max-w-[60ch] text-foreground/75">
              Each colleague needs their own pilot invitation. An Owner or Admin then adds them to the firm workspace with a role, and you agree which matters they’ll work on.
            </p>
            <UkPilotAccessActions />
          </div>
        </section>

        <section aria-labelledby="preparation-steps" className={section}>
          <h2 id="preparation-steps" className={sectionHeading}>Before a colleague joins</h2>
          <ol role="list" className="mt-4 grid gap-2.5 md:mt-6 md:grid-cols-3 md:gap-4">
            {preparationSteps.map((step) => (
              <li key={step.title} className="min-w-0 rounded-2xl border border-border bg-card p-4 md:p-5.5">
                <h3 className="text-lg font-semibold leading-[1.4]">{step.title}</h3>
                <p className="mt-2 text-foreground/75">{step.description}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="already-invited" className={section}>
          <div className="max-w-[66ch]">
            <h2 id="already-invited" className={sectionHeading}>Already have an invitation?</h2>
            <p className="mt-4 text-foreground/75">
              Each invited colleague should use their own pilot email. Confirm firm membership and matter access with the person coordinating the pilot. If you’ve received an invitation, use the link in your email. If it has expired or you expected a different workspace, contact the person who invited you.
            </p>
            <p className="mt-3 text-foreground/75">
              See{" "}
              <Link
                href="/roles-and-permissions"
                className={`rounded-sm font-semibold text-foreground underline underline-offset-4 ${linkFocus}`}
              >
                Roles and permissions
              </Link>{" "}
              for more on checking workspace and matter access.
            </p>
          </div>
        </section>
      </main>

      <FooterSectionBase tenantCode="UK" standalone currentPage={path} />
    </div>
  )
}
