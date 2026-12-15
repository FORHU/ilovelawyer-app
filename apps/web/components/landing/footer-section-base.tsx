"use client";

import Link from "next/link";
import { Fragment, useEffect, useState } from "react";
import { Check, Copy, Mail } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";
import { CookieSettingsButton } from "@/components/cookie-consent-banner";
import { FooterRevealPortal } from "@/components/landing/footer-reveal-portal";
import { REGIONAL_FOOTER_PAGES, regionalFooterLabel, type RegionalFooterPage } from "@/config/public-footer-pages";
import { SOCIAL_LINKS } from "@/config/social-links";
import { LANGUAGE_LABELS } from "@/lib/i18n/languages";
import { useTenantLanguages } from "@/lib/i18n/use-tenant-languages";
import { useLanguageStore } from "@/lib/store/language.store";
import type { TenantCode } from "@/lib/tenant-code/resolve-host";

type FooterLink = { key: string; href: string; page?: RegionalFooterPage };

function pageLink(key: RegionalFooterPage): FooterLink {
  return { key, href: REGIONAL_FOOTER_PAGES[key].path, page: key };
}

const SUPPORT_EMAIL = "ilovelawyer@forhu.ai";
// Gmail's web compose screen, addressed to support. Visitors who use another mail service take
// the address itself (a mailto: link to their default app) or copy it.
const GMAIL_COMPOSE_URL = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(SUPPORT_EMAIL)}`;
const PILL =
  "inline-flex min-h-10 items-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

/** How to reach support: Gmail compose in a new tab, the address as a mailto: link, or a copy button. */
function FooterContact() {
  const { t } = useTranslation("landing");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copyAddress = () => {
    // Clipboard access can be refused (permissions, an insecure origin); the address stays on screen.
    navigator.clipboard?.writeText(SUPPORT_EMAIL).then(() => setCopied(true), () => {});
  };

  return (
    <div className="mb-8 flex flex-col gap-4 rounded-2xl border border-white/[0.12] bg-white/[0.03] p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-3.5">
        <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-white/10 text-white">
          <Mail className="size-[18px]" />
        </span>
        <div className="min-w-0">
          <p className="text-[13px] text-white/60">{t("footer.contact.heading")}</p>
          <Tooltip>
            <TooltipTrigger asChild>
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="rounded-sm text-[15px] font-medium text-white underline-offset-4 [overflow-wrap:anywhere] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                {SUPPORT_EMAIL}
              </a>
            </TooltipTrigger>
            <TooltipContent>{t("footer.contact.mailHint")}</TooltipContent>
          </Tooltip>
        </div>
      </div>
      <div className="flex flex-wrap gap-2.5">
        <Tooltip>
          <TooltipTrigger asChild>
            <a
              href={GMAIL_COMPOSE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={`${PILL} bg-white text-[#1a1a1a] hover:bg-white/85`}
            >
              <Mail aria-hidden className="size-4" />
              {t("footer.contact.gmail")}
            </a>
          </TooltipTrigger>
          <TooltipContent>{t("footer.contact.gmailHint")}</TooltipContent>
        </Tooltip>
        <button
          type="button"
          onClick={copyAddress}
          className={`${PILL} border border-white/30 text-white/85 hover:border-white/60 hover:text-white`}
        >
          {copied ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
          {/* Announced when it flips to "Copied". */}
          <span aria-live="polite">{copied ? t("footer.contact.copied") : t("footer.contact.copy")}</span>
        </button>
      </div>
    </div>
  );
}

const JURISDICTION_KEYS = { PH: "philippines", UK: "unitedKingdom", KR: "southKorea" } as const;

const PRODUCT_LINKS = [
  pageLink("aiConsultation"),
  pageLink("caseFiles"),
  pageLink("caseWorkspace"),
  pageLink("legalTerminal"),
  pageLink("researchLibrary"),
];
const FIRM_LINKS = [
  pageLink("plansAndPricing"),
  pageLink("rolesAndPermissions"),
  pageLink("inviteYourTeam"),
  pageLink("firmSettings"),
];
const RESOURCE_LINKS = [pageLink("helpCentre"), pageLink("documentUpload"), pageLink("calendar")];
const COMPANY_LINKS = [
  { key: "termsOfService", href: "/terms" },
  { key: "privacyPolicy", href: "/privacy" },
];

export function FooterSectionBase({
  tenantCode,
  standalone = false,
  currentPage,
}: {
  tenantCode: TenantCode;
  standalone?: boolean;
  currentPage?: string;
}) {
  const { t, i18n } = useTranslation("landing");
  const columns: { columnKey: string; links: FooterLink[] }[] = [
    { columnKey: "product", links: PRODUCT_LINKS },
    { columnKey: "firms", links: FIRM_LINKS },
    { columnKey: "jurisdictions", links: [{ key: JURISDICTION_KEYS[tenantCode], href: "#business" }] },
    { columnKey: "resources", links: RESOURCE_LINKS },
    { columnKey: "company", links: COMPANY_LINKS },
  ];
  const language = useLanguageStore((s) => s.language);
  const setLanguage = useLanguageStore((s) => s.setLanguage);
  const languages = useTenantLanguages(tenantCode);
  const FooterWrapper = standalone ? Fragment : FooterRevealPortal;

  return (
    <FooterWrapper>
      {/* Same footer on the landing page and every page it links to: `standalone` only changes how it
          is mounted (in flow rather than the landing reveal), never how it looks. font-sans pins the app
          font, since some page wrappers (PageShell) set their own. */}
      <footer id="footer" className="bg-brand-navy-900 font-sans text-white py-16 px-6 md:px-16">
        <div className="max-w-[1440px] mx-auto">
          <div className={`grid grid-cols-2 gap-8 mb-12 ${columns.length >= 5 ? "md:grid-cols-5" : "md:grid-cols-4"}`}>
            {columns.map((col) => (
              <div key={col.columnKey} className="flex flex-col gap-3 text-sm">
                <span className="text-[13px] text-white/50">{t(`footer.columns.${col.columnKey}.heading`)}</span>
                {col.links.map((link) => {
                  // The regional sites word some pages their own way; otherwise use the shared translation
                  // so the footer follows the display language.
                  const regionalLabel = tenantCode === "UK" || !link.page ? undefined : regionalFooterLabel(link.page, tenantCode, i18n.language);
                  const label = regionalLabel ?? t(`footer.columns.${col.columnKey}.links.${link.key}`);
                  return (
                    <Tooltip key={link.key}>
                      <TooltipTrigger asChild>
                        <Link
                          href={standalone && link.href.startsWith("#") ? `/${link.href}` : link.href}
                          aria-current={link.href === currentPage ? "page" : undefined}
                          lang={regionalLabel ? i18n.language : undefined}
                          className={`rounded-sm text-white/80 hover:text-white transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white${tenantCode === "KR" ? " break-keep [overflow-wrap:anywhere]" : ""}`}
                        >
                          {label}
                        </Link>
                      </TooltipTrigger>
                      <TooltipContent lang={regionalLabel ? i18n.language : undefined}>{label}</TooltipContent>
                    </Tooltip>
                  );
                })}
                {col.columnKey === "company" && (
                  <CookieSettingsButton className="self-start rounded-sm text-left text-white/80 hover:text-white transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                    {t("footer.columns.company.links.cookieSettings")}
                  </CookieSettingsButton>
                )}
              </div>
            ))}
          </div>

          <FooterContact />

          <div className="pt-5 border-t border-white/[0.16] flex items-center justify-between gap-6 flex-wrap text-[13px] text-white/70">
            <div className="flex gap-2.5">
              {languages.length > 1 && languages.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguage(lang)}
                  aria-pressed={language === lang}
                  className={`rounded-full border px-3 py-1.5 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
                    language === lang
                      ? "border-white/70 text-white"
                      : "border-white/30 hover:border-white/60 hover:text-white"
                  }`}
                >
                  {LANGUAGE_LABELS[lang]}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-5">
              <ul role="list" className="flex items-center gap-1">
                {SOCIAL_LINKS.map(({ name, href, icon }) => (
                  <li key={name}>
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={name}
                      title={name}
                      className="inline-flex size-10 items-center justify-center rounded-full text-white/70 transition-colors duration-200 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[18px] fill-current">
                        <path d={icon} />
                      </svg>
                    </a>
                  </li>
                ))}
              </ul>
              <span>&copy; ilovelawyer</span>
            </div>
          </div>
        </div>
      </footer>
    </FooterWrapper>
  );
}
