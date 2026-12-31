"use client";

import { useEffect, useState, type MouseEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAuthStore } from "@/lib/store/auth.store";
import { useTenantCodeHint } from "@/components/tenant-code-provider";
import { getTenantCodeConfig } from "@/config/tenant-codes";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-provider";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";
import { TooltipText } from "@/components/tooltip-text";
import { FOOTER_HASH, smoothScrollToHash } from "@/lib/landing/smooth-scroll-to";
import { hasSessionHint } from "@/lib/fetch";
import { LandingLanguageToggle } from "@/components/landing/language-toggle";

const NAV_LINKS = [
  { key: "capabilities", href: "#capabilities", tooltip: "See every feature the platform ships" },
  { key: "legalTerminal", href: "#control", tooltip: "Preview the Legal Terminal workspace" },
  { key: "firms", href: "#business", tooltip: "How firms and teams work in ilovelawyer" },
  // The footer is `position: fixed` (see footer-reveal-portal.tsx) — "#footer" scrolls to the
  // page's end, where the footer is fully revealed (see smoothScrollToHash).
  { key: "resources", href: FOOTER_HASH, tooltip: "Help centre, support and legal resources" },
  // A page of its own, not a landing section.
  { key: "contact", href: "/contact", tooltip: "Send the ilovelawyer team a message" },
] as const;

// Fully transparent over the hero while at the top, frosted once scrolled. Hover deliberately
// does not frost it — scrolling back up with the cursor resting on the header left it frosted
// at the top. Pages with no hero underneath (`overHero={false}`, e.g. the neutral jurisdiction
// splash) get the frosted look permanently instead, since white-on-transparent has nothing
// dark behind it to stay legible against.
const OVER_HERO_INK = "text-white [text-shadow:0_1px_4px_rgba(0,0,0,0.5)]";
const OVER_HERO_BORDER = "border-white/75";
const SOLID_INK = "text-[#1a1a1a]";
const SOLID_BORDER = "border-[#1a1a1a]/20";
const FOCUS_RING = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0b0b]";

// `sectionLinks={false}` for pages without the tenant landing sections (the neutral jurisdiction
// splash) — every NAV_LINKS entry scrolls to one of them, so there they'd silently do nothing.
export function LandingNavbar({
  overHero = true,
  sectionLinks = true,
  compact = false,
  compactSignInLabel,
  sticky = false,
}: {
  overHero?: boolean;
  sectionLinks?: boolean;
  compact?: boolean;
  compactSignInLabel?: string;
  /** In the page flow, pinned on scroll, instead of fixed over it — for pages with no hero that
   * would otherwise need their own space reserved under the bar (the footer's pages). */
  sticky?: boolean;
}) {
  const { t } = useTranslation("landing");
  // Sites with a trial (tenant config `trial`) let visitors try the product first (see app/trial);
  // the rest go straight to sign-up.
  const tenantHint = useTenantCodeHint();
  const isUk = tenantHint === "UK";
  const hasTrial = getTenantCodeConfig(tenantHint).trial;
  // The KR site is bilingual (Korean and English) and says so up front; the other tenants only offer the footer switch.
  // The footer's pages (sticky) drop the section links but keep the switch.
  const showLanguageToggle = tenantHint === "KR" && (sectionLinks || sticky);
  const ctaHref = isUk || hasTrial ? "/trial" : "/signup";
  const ctaLabel = isUk ? "Pilot access" : hasTrial ? t("navbar.startTrial") : t("navbar.getStarted");
  const ctaTooltip = isUk ? "See how to access the UK lawyer pilot" : hasTrial ? "Try a consultation without an account" : "Create your free ilovelawyer account";
  const [mobileOpen, setMobileOpen] = useState(false);
  const hasAccessToken = useAuthStore((s) => !!s.accessToken);
  // The public page never runs a silent refresh, so a signed-in visitor arriving fresh has no
  // access token here. The hasSession cookie says a session exists without spending the
  // single-use refresh token; /homepage redeems it. Read after mount so SSR and the first
  // client render agree.
  const [hasSession, setHasSession] = useState(false);
  useEffect(() => setHasSession(hasSessionHint()), []);
  const isAuthenticated = hasAccessToken || hasSession;
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    // Capture-phase on document (not a bubbling window listener) — html is the scroller here
    // (`overflow-y: auto`, globals.css). Only native positions are read: ScrollSmoother's
    // `scrollTop()` trails the native scroll by its `smooth` duration, so on the last scroll
    // event at the top it still reads > 0 and (under Math.max) pinned the header frosted.
    const onScroll = () => {
      const y = Math.max(window.scrollY, document.documentElement.scrollTop, document.body.scrollTop);
      setScrolled(y > 0);
    };
    onScroll();
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => document.removeEventListener("scroll", onScroll, { capture: true });
  }, []);

  // Once the page is scrolled the hero is no longer guaranteed to sit behind the header, so it
  // switches to the frosted look.
  const transparent = overHero && !scrolled;
  // Pages with no hero (the trial, the neutral splash) never sit over the dark video, so their bar
  // follows the app theme; the landing's frosted-over-hero look keeps its fixed light surface.
  const themed = !overHero;
  const ink = themed ? "text-foreground" : transparent ? OVER_HERO_INK : SOLID_INK;
  const LINK_INK = `transition-colors duration-300 ${ink}`;
  const BORDER_INK = `transition-colors duration-300 ${themed ? "border-border" : transparent ? OVER_HERO_BORDER : SOLID_BORDER}`;
  const focusRing = themed
    ? "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    : FOCUS_RING;
  const surface = themed
    ? "bg-background/80 backdrop-blur-lg border-border"
    : transparent
      ? "bg-transparent border-transparent"
      : "bg-white/75 backdrop-blur-lg border-b-white/25";
  // The trial's own button is the call to action there; a second one to the same page is noise.
  const pathname = usePathname();
  const onTrialPage = pathname === "/trial";
  // Off the landing page its sections aren't here: section links go back to them (the landing
  // scrolls to the hash on load, see scroll-smoother-provider.tsx). A target this page does have
  // (the footer, for "Resources") still scrolls in place.
  const onLanding = pathname === "/";
  const sectionHref = (href: string) => (!href.startsWith("#") || onLanding ? href : `/${href}`);
  const onSectionClick = (event: MouseEvent<HTMLAnchorElement>, hash: string) => {
    // Route links (Contact) navigate normally.
    if (!hash.startsWith("#") || !document.querySelector(hash)) return;
    event.preventDefault();
    smoothScrollToHash(hash);
  };

  if (compact) {
    const compactFocus = "rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-gold";
    return (
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex min-h-15 w-[calc(100%-2.5rem)] max-w-280 flex-wrap items-center justify-between gap-x-4 text-sm md:min-h-18 md:w-[calc(100%-4rem)]">
          <Link href="/" aria-label="ilovelawyer" className={`inline-flex min-h-11 items-center ${compactFocus}`}>
            <Logo forBackground="current" size={40} />
          </Link>
          <Link
            href={isAuthenticated && !compactSignInLabel ? "/homepage" : "/login"}
            className={`inline-flex min-h-11 items-center underline underline-offset-4 ${compactFocus}`}
          >
            {compactSignInLabel ?? (isAuthenticated ? t("navbar.goToDashboard") : "Sign in")}
          </Link>
        </div>
      </header>
    );
  }

  // `bg-clip-padding` keeps the frosted white fill out from under the bottom border — otherwise
  // the translucent white border sits on white and never shows against the page below.
  return (
    <header
      className={`${sticky ? "sticky" : "fixed inset-x-0"} top-0 z-(--z-header-drawer) w-full flex flex-wrap items-center justify-between gap-3 px-8 py-3.5 backdrop-blur-0 border-b bg-clip-padding transition-[background-color,backdrop-filter,border-color] duration-300 ${surface}`}
    >
      {/* Only with section links: it is the flex-1 that centres the logo against the right side.
          Without links the logo sits at the left instead of floating alone in the middle. */}
      {sectionLinks && (
      <nav className={`hidden lg:flex flex-1 items-center gap-1 text-[15px] tracking-[-0.018em] ${LINK_INK}`}>
        {NAV_LINKS.map((link) => (
          <Tooltip key={link.key}>
            <TooltipTrigger asChild>
              <Link
                href={sectionHref(link.href)}
                onClick={(e: MouseEvent<HTMLAnchorElement>) => onSectionClick(e, link.href)}
                className="px-2 py-1 opacity-100 hover:opacity-62 transition-opacity duration-200 rounded-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current/60"
              >
                {t(`navbar.links.${link.key}`)}
              </Link>
            </TooltipTrigger>
            <TooltipContent>{link.tooltip}</TooltipContent>
          </Tooltip>
        ))}
      </nav>
      )}
      {/* The footer's pages have no section links, but keep the landing's centred logo. */}
      {!sectionLinks && sticky && <div aria-hidden className="hidden lg:block flex-1" />}

      {/* `forBackground="current"` (not the dashboard header's `"auto"`) — this logo needs to
          transition with `LINK_INK` (transparent-over-hero white → solid-ink-on-hover), which a
          fixed `dark`/`light` pair can't do; `currentColor` inherits that transition directly. */}
      <Link
        href="/"
        className={`shrink-0 rounded-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current/60 ${LINK_INK}`}
        aria-label="ilovelawyer"
      >
        <Logo forBackground="current" size={40} />
      </Link>

      {/* flex-1 (not shrink-to-content) even though this side is lighter now the search box is
          gone — it balances against the left nav's own flex-1 so the logo in between stays
          centered rather than drifting toward whichever side is narrower. */}
      <div className={`hidden lg:flex flex-1 items-center justify-end gap-4 shrink-0 ${LINK_INK}`}>
        {showLanguageToggle && <LandingLanguageToggle />}
        <ThemeToggle />
        {isAuthenticated ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Link
                href="/homepage"
                className={`bg-brand-gold text-brand-gold-foreground text-xs tracking-[1.2px] uppercase font-semibold px-6 py-2.5 rounded-full hover:bg-brand-gold/85 transition-colors duration-200 ${focusRing}`}
              >
                {t("navbar.goToDashboard")}
              </Link>
            </TooltipTrigger>
            <TooltipContent><TooltipText id="homeDashboard" /></TooltipContent>
          </Tooltip>
        ) : (
          <>
            <Tooltip>
              <TooltipTrigger asChild>
                <Link
                  href="/login"
                  className={`text-xs tracking-[1.2px] uppercase border rounded-full px-5 py-2.5 hover:opacity-62 transition-opacity duration-200 ${BORDER_INK} ${focusRing}`}
                >
                  {t("navbar.signIn")}
                </Link>
              </TooltipTrigger>
              <TooltipContent><TooltipText id="loginExisting" /></TooltipContent>
            </Tooltip>
            {!onTrialPage && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Link
                    href={ctaHref}
                    className={`text-xs tracking-[1.2px] uppercase font-semibold rounded-full px-5 py-2.5 [text-shadow:none] hover:opacity-62 transition-opacity duration-200 ${themed ? "bg-foreground text-background" : "bg-black text-white"} ${focusRing}`}
                  >
                    {ctaLabel}
                  </Link>
                </TooltipTrigger>
                <TooltipContent>{ctaTooltip}</TooltipContent>
              </Tooltip>
            )}
          </>
        )}
      </div>

      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            className={`lg:hidden p-2 -mr-2 cursor-pointer bg-transparent border-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current/60 ${LINK_INK}`}
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? t("navbar.closeMenu") : t("navbar.openMenu")}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </TooltipTrigger>
        <TooltipContent>{mobileOpen ? t("navbar.closeMenu") : t("navbar.openMenu")}</TooltipContent>
      </Tooltip>

      {mobileOpen && (
        <div className="lg:hidden w-full border-t border-white/10 bg-brand-navy-950 px-6 py-6 flex flex-col gap-5">
          {sectionLinks && (
            <nav className="flex flex-col gap-4">
              {NAV_LINKS.map((link) => (
              <Link
                key={link.key}
                href={sectionHref(link.href)}
                onClick={(e: MouseEvent<HTMLAnchorElement>) => {
                  setMobileOpen(false);
                  onSectionClick(e, link.href);
                }}
                className={`text-xs tracking-[1px] uppercase text-white/70 hover:text-white transition-colors duration-200 rounded-xs ${FOCUS_RING}`}
              >
                {t(`navbar.links.${link.key}`)}
              </Link>
              ))}
            </nav>
          )}
          <div className="flex items-center gap-4 text-white">
            {showLanguageToggle && <LandingLanguageToggle />}
            <ThemeToggle />
          </div>
          <div className="flex gap-3">
            {isAuthenticated ? (
              <Link
                href="/homepage"
                onClick={() => setMobileOpen(false)}
                className={`flex-1 bg-brand-gold text-brand-gold-foreground text-xs font-semibold px-4 py-3 text-center rounded-full hover:bg-brand-gold/85 transition-colors duration-200 ${FOCUS_RING}`}
              >
                {t("navbar.goToDashboard")}
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className={`flex-1 border border-white/40 text-white text-xs px-4 py-3 text-center rounded-full hover:border-white transition-colors duration-200 ${FOCUS_RING}`}
                >
                  {t("navbar.signIn")}
                </Link>
                {!onTrialPage && (
                  <Link
                    href={ctaHref}
                    onClick={() => setMobileOpen(false)}
                    className={`flex-1 bg-brand-gold text-brand-gold-foreground text-xs font-semibold px-4 py-3 text-center rounded-full hover:bg-brand-gold/85 transition-colors duration-200 ${FOCUS_RING}`}
                  >
                    {ctaLabel}
                  </Link>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
