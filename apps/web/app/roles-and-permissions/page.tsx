import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { FooterSectionBase } from "@/components/landing/footer-section-base"
import { UkPilotAccessActions } from "@/components/landing/uk-pilot-access-actions"
import { LandingNavbar } from "@/components/landing/navbar"
import { RegionalFooterContent, getRegionalFooterMetadata } from "@/components/landing/regional-footer-content"
import { PageJsonLd } from "@/components/landing/page-json-ld"
import { shareImages } from "@/config/share-images"
import { getTenantCodeHint } from "@/lib/tenant-code/get-tenant-code-hint"

const path = "/roles-and-permissions"
const title = "Roles and Permissions for UK Solicitors | ilovelawyer"
const description = "See what to check for UK lawyer pilot access, firm workspace access and matter access in ilovelawyer. Use your invitation to get started."

export async function generateMetadata(): Promise<Metadata> {
  const tenantCode = await getTenantCodeHint()
  if (tenantCode === null) return {}
  if (tenantCode !== "UK") return getRegionalFooterMetadata(tenantCode, "rolesAndPermissions")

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
const itemHeading = "text-lg font-semibold leading-[1.4]"
const linkFocus = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-gold"

export default async function RolesAndPermissionsPage() {
  const tenantCode = await getTenantCodeHint()
  if (tenantCode === null) notFound()
  if (tenantCode !== "UK") return <RegionalFooterContent tenantCode={tenantCode} page="rolesAndPermissions" />

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground [overflow-wrap:anywhere]">
      <a
        href="#roles-and-permissions-main"
        className={`sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-3 focus:z-(--z-header-drawer) focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-sm focus:bg-card focus:px-3 ${linkFocus}`}
      >
        Skip to content
      </a>
      <LandingNavbar overHero={false} sectionLinks={false} sticky />
      <PageJsonLd tenantCode="UK" page="rolesAndPermissions" />

      <main id="roles-and-permissions-main" tabIndex={-1} className="mx-auto w-[calc(100%-2.5rem)] max-w-280 flex-1 text-base leading-[1.65] md:w-[calc(100%-4rem)]">
        <section
          aria-labelledby="roles-and-permissions-title"
          className="grid items-center gap-5 py-9 md:pt-14 md:pb-12 min-[60rem]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] min-[60rem]:gap-16 min-[60rem]:pt-19 min-[60rem]:pb-16"
        >
          <div className="min-w-0">
            <p className="mb-2 font-semibold">Roles and permissions · For UK solicitors</p>
            <h1 id="roles-and-permissions-title" className="max-w-[17ch] font-display text-[clamp(2.375rem,6vw,4.5rem)] leading-[1.04] tracking-tight text-balance">
              Know who needs access to which matter
            </h1>
          </div>
          <div>
            <p className="max-w-[60ch] text-foreground/75">
              Confirm the right firm workspace and matter before you start work or share material.
            </p>
            <UkPilotAccessActions />
          </div>
        </section>

        <section aria-labelledby="access-checks" className={section}>
          <h2 id="access-checks" className={sectionHeading}>What to check before you start</h2>
          <div className="mt-4 grid gap-2.5 md:mt-6 md:grid-cols-2 md:gap-4">
            <article className="min-w-0 rounded-2xl border border-border bg-card p-4 md:p-5.5">
              <h3 className={itemHeading}>Your firm workspace</h3>
              <p className="mt-2 text-foreground/75">
                Confirm which workspace you should use and who to contact at your firm if you need access or your responsibilities change.
              </p>
            </article>
            <article className="min-w-0 rounded-2xl border border-border bg-card p-4 md:p-5.5">
              <h3 className={itemHeading}>The matter you’re working on</h3>
              <p className="mt-2 text-foreground/75">
                Confirm which matter you’ve been asked to work on and what you need to do there. Ask the person coordinating the matter if you expected access and can’t find it.
              </p>
            </article>
          </div>
        </section>

        <section aria-labelledby="access-questions" className={section}>
          <h2 id="access-questions" className={sectionHeading}>Access questions</h2>
          <div className="mt-4 max-w-[70ch] divide-y divide-border">
            <article className="py-4">
              <h3 className={itemHeading}>Does a UK pilot invitation give me access to a firm workspace or a matter?</h3>
              <p className="mt-2 text-foreground/75">
                Use the pilot invitation to set up your lawyer account. Check with the person who invited you about any separate workspace or matter access you need.
              </p>
            </article>
            <article className="py-4">
              <h3 className={itemHeading}>Check the scope.</h3>
              <p className="mt-2 text-foreground/75">
                If you can sign in but can’t find a matter, check which account you used and confirm access with the person coordinating that matter.
              </p>
            </article>
          </div>
        </section>
      </main>

      <FooterSectionBase tenantCode="UK" standalone currentPage={path} />
    </div>
  )
}
