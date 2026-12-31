"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ban } from "lucide-react";
import { useTranslation } from "react-i18next";
import { PageShell } from "@/components/page-shell";
import { LandingNavbar } from "@/components/landing/navbar";
import { FooterSectionBase } from "@/components/landing/footer-section-base";
import { LandingLocaleProvider } from "@/components/landing/landing-locale-provider";
import { useAuthStore } from "@/lib/store/auth.store";
import { useTenantCodeHint } from "@/components/tenant-code-provider";
import { tenantI18nContext } from "@/config/tenant-codes";
import { siteVariantKey } from "@/lib/i18n/site-variant-key";
import { Logo } from "@/components/logo";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";
import { TooltipText } from "@/components/tooltip-text";

interface Section {
  number: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
  prohibited?: string[];
  quote?: string;
}

export default function TermsPage() {
  const { t } = useTranslation("term");
  // In-app at /homepage/term the signed-in header already has navigation; only the public page needs its own.
  const isPublic = usePathname() === "/terms";
  // Public at /terms and in-app at /homepage/term: the signed-in organization's site, else the host's.
  // Site-specific copy lives under the `_UK` / `_KR` i18n context (sections_UK, effectiveDate_UK). The
  // sections are read by explicit key, as i18next's context isn't applied to arrays.
  const hostTenant = useTenantCodeHint();
  const tenantCode = useAuthStore((s) => s.organization?.tenantCode) ?? hostTenant;
  const tCtx = tenantI18nContext(tenantCode);
  const SECTIONS = t(siteVariantKey("term", "sections", tenantCode), { returnObjects: true }) as Section[];

  return (
    <PageShell className="bg-gradient-to-b from-slate-100 via-slate-300 to-[#3d4763] dark:from-background dark:via-muted dark:to-brand-navy-950 print:min-h-0 print:bg-none print:bg-white">
      {/* The public page wears the landing site's header, like every page the footer links to. */}
      {isPublic && (
        <div className="contents print:hidden">
          <LandingNavbar overHero={false} sectionLinks={false} sticky />
        </div>
      )}
      <main className={`mx-auto max-w-5xl px-6 pb-20 print:max-w-none print:p-0 ${isPublic ? "pt-12 sm:pt-20" : "pt-28"}`}>
        {/* "Download PDF" is the browser's print dialog, so print gets its own look: no chrome, no
            shadows, and light high-contrast tokens pinned here so printing from dark mode (or with
            the screen's faint muted grey) doesn't come out washed out or inverted. */}
        <article className="overflow-hidden rounded-2xl bg-card shadow-2xl ring-1 ring-border print:overflow-visible print:rounded-none print:shadow-none print:ring-0 print:[print-color-adjust:exact] print:[--border:#d4d4d4] print:[--card:#ffffff] print:[--foreground:#1a1a1a] print:[--muted-foreground:#4a4a4a] print:[--primary:#111111]">
          <div className="px-10 pb-4 pt-12 sm:px-14">
            <p className="border-b border-border pb-2 text-xs font-medium uppercase tracking-[2px] text-primary/70">
              {t("legalGovernanceModule")}
            </p>
            <h1 className="mt-6 font-['Libre_Caslon_Text'] text-4xl font-normal tracking-[-0.6px] text-primary sm:text-5xl">
              {t("title")}
            </h1>
            <p className="mt-3 text-sm italic text-muted-foreground">
              {t("effectiveDate", tCtx)}
            </p>
          </div>

          <div className="flex flex-col">
            {SECTIONS.map((section) => (
              <section
                key={section.number}
                className="grid grid-cols-1 gap-3 border-t border-border px-10 py-10 sm:grid-cols-[140px_1fr] sm:gap-8 sm:px-14 print:break-inside-avoid"
              >
                <p className="text-xs font-medium uppercase tracking-[1.5px] text-muted-foreground">{section.number}</p>

                <div>
                  <h2 className="font-['Libre_Caslon_Text'] text-xl font-normal text-primary">{section.title}</h2>

                  <div className="mt-3 flex flex-col gap-3 text-sm leading-relaxed text-muted-foreground">
                    {section.paragraphs.map((p, i) => (
                      <p key={i}>{p}</p>
                    ))}
                  </div>

                  {section.bullets && (
                    <ul className="mt-3 flex flex-col gap-2">
                      {section.bullets.map((item, i) => (
                        <li key={i} className="flex items-start gap-2.5 text-sm leading-relaxed text-muted-foreground">
                          <span className="mt-2 size-1.5 shrink-0 rounded-full bg-amber-500" aria-hidden="true" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  )}

                  {section.prohibited && (
                    <ul className="mt-3 flex flex-col gap-2">
                      {section.prohibited.map((item, i) => (
                        <li key={i} className="flex items-start gap-2.5 text-sm leading-relaxed text-muted-foreground">
                          <Ban className="mt-0.5 size-3.5 shrink-0 text-red-500 dark:text-red-400" aria-hidden="true" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  )}

                  {section.quote && (
                    <blockquote className="mt-4 border-l-2 border-primary bg-foreground/[0.03] py-2 pl-4 text-sm italic leading-relaxed text-muted-foreground">
                      {section.quote}
                    </blockquote>
                  )}
                </div>
              </section>
            ))}
          </div>

          <div className="flex flex-col gap-4 border-t border-border px-10 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-14">
            <div>
              <Logo forBackground="current" size={24} className="text-foreground" />
              <p className="text-[10px] uppercase tracking-[1.5px] text-muted-foreground">{t("verifiedJurisExcellence")}</p>
            </div>

            <div className="flex gap-3 print:hidden">
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="cursor-pointer rounded-md border border-primary/20 px-5 py-2.5 text-xs font-medium uppercase tracking-[1px] text-primary transition-colors hover:bg-foreground/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                  >
                    {t("downloadPdf")}
                  </button>
                </TooltipTrigger>
                <TooltipContent><TooltipText id="printTerms" /></TooltipContent>
              </Tooltip>
            </div>
          </div>
        </article>
      </main>

      {/* The public page shares the landing site's footer, like every other page that footer links to.
          The in-app copy (/homepage/term) and an unrecognised host keep the compact legal footer. */}
      {isPublic && hostTenant ? (
        <div className="print:hidden">
          <LandingLocaleProvider tenantCode={hostTenant} className="contents">
            <FooterSectionBase tenantCode={hostTenant} standalone currentPage="/terms" />
          </LandingLocaleProvider>
        </div>
      ) : (
        <footer className="border-t border-white/10 bg-[#0b132b]/95 print:hidden">
          <div className="mx-auto flex max-w-5xl flex-col gap-6 px-6 py-8 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <Logo forBackground="dark" size={24} />
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-white/50">
                {t("footerTagline")}
              </p>
            </div>

            <div className="flex flex-col gap-2 text-xs text-white/60 sm:items-end">
              <div className="flex flex-wrap gap-x-4 gap-y-1 sm:justify-end">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Link href="/terms" className="font-semibold text-white">
                      {t("footerLinks.termsOfService")}
                    </Link>
                  </TooltipTrigger>
                  <TooltipContent><TooltipText id="termsOfService" /></TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Link href="/privacy" className="transition-colors hover:text-white">
                      {t("footerLinks.privacyPolicy")}
                    </Link>
                  </TooltipTrigger>
                  <TooltipContent><TooltipText id="privacyPolicy" /></TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Link href="/terms" className="transition-colors hover:text-white">
                      {t("footerLinks.regulatoryCompliance")}
                    </Link>
                  </TooltipTrigger>
                  <TooltipContent><TooltipText id="complianceStatement" /></TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Link href="/terms" className="transition-colors hover:text-white">
                      {t("footerLinks.contactUs")}
                    </Link>
                  </TooltipTrigger>
                  <TooltipContent><TooltipText id="getInTouch" /></TooltipContent>
                </Tooltip>
              </div>
              <p className="text-white/40">{t("copyright", { year: new Date().getFullYear() })}</p>
            </div>
          </div>
        </footer>
      )}
    </PageShell>
  );
}
