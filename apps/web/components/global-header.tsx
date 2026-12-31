// apps/web/components/global-header.tsx
"use client";
import React, { useEffect, useRef, useState } from "react";
import Link, { useLinkStatus } from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, Briefcase, Building2, CalendarDays, CreditCard, FileText, Inbox, LogOut, Menu, MessageCircle, MessageSquareText, Sparkles, UserCircle, X, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLogoutMutation } from "@/lib/auth/mutations";
import { useTrial } from "@/lib/trial";
import { useClientRequestInboxCountQuery } from "@/lib/client-requests/inbox";
import { isFeatureEnabled, type TenantCapabilities } from "@/config/tenant-codes/capabilities";
import { getTenantCodeConfig } from "@/config/tenant-codes";
import { formatPrice } from "@/lib/money";
import { useAuthStore } from "@/lib/store/auth.store";
import { UserAvatar } from "@/components/user-avatar";
import { useTenantCodeHint } from "@/components/tenant-code-provider";
import { useFreeCredit } from "@/lib/free-credit";
import { useAccountAiAllowanceQuery } from "@/lib/account/ai-allowance";
import { useMobileNavStore } from "@/lib/store/mobile-nav.store";
import { useTourStore } from "@/lib/store/tour.store";
import { useFeedbackStore } from "@/lib/store/feedback.store";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/logo";
import { MobileDrawer } from "@/components/mobile-drawer";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { PortfolioPill } from "@/components/portfolio-pill";
import { SharedWorkspacePill } from "@/components/shared-workspace";
import { NotificationBellTrigger } from "@/components/notifications/notification-bell-trigger";
import { useNotificationBellState } from "@/components/notifications/use-notification-bell-state";
import { ThemeToggle } from "@/components/theme-provider";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";
import { TooltipText } from "@/components/tooltip-text";

export const ACTIVE_TABS = [
  "consultation",
  "create-case",
  "library",
  "case-portfolio",
  "client-request",
  "terminal",
  "calendar",
  "term",
  "profile",
  "organization",
  "notifications",
  // Secondary destinations — not part of the primary nav
  "constitution",
  "civil-code",
  "scra-archive",
  "revised-penal-code",
  "labor-code",
  "family-code",
  "persuasive-rulings",
  "presidential-issuances",
  "administrative-issuances",
  "judicial-issuances",
] as const;

export type ActiveTab = (typeof ACTIVE_TABS)[number];

interface GlobalHeaderProps {
  /** Undefined highlights nothing (e.g. a redirect-only route). */
  activeTab?: ActiveTab;
}

// Renders inside a <Link>'s children — useLinkStatus only reports the pending
// state of its nearest ancestor Link, so this can't live at GlobalHeader's own
// level. Gives instant feedback on click rather than leaving the tab visually
// inert until the target route's JS + data finish loading, which is what
// invited spam-clicking on slow connections. Two simultaneous signals (a
// visible pill behind the tab, and the label itself dimming) rather than one
// subtle one — an 8%-opacity background tint alone turned out to be too
// faint to register as "something happened" in practice.
function TabLinkContent({ children }: { children: React.ReactNode }) {
  const { pending } = useLinkStatus();
  return (
    <>
      {pending && (
        <span aria-hidden="true" className="absolute -inset-x-2 -inset-y-1.5 rounded-full bg-foreground/15 animate-pulse" />
      )}
      <span className={`transition-opacity duration-150 ${pending ? "opacity-50" : ""}`}>{children}</span>
    </>
  );
}


interface UserMenuItem {
  labelKey: string;
  href: string;
  icon: LucideIcon;
  tooltip: string;
  /** Tenant capability (config/tenant-codes) that switches this item off: "coming-soon" greys it out. */
  capability?: keyof TenantCapabilities;
}

/** Visible without hovering, which matters on touch (the mobile drawer has no tooltip). */
function ComingSoonBadge({ label }: { label: string }) {
  return (
    <span className="ml-auto shrink-0 rounded-full border border-current px-1.5 py-px text-[8px] leading-tight tracking-[0.5px]">
      {label}
    </span>
  );
}

const USER_MENU_ITEMS: readonly UserMenuItem[] = [
  { labelKey: "userMenu.profile", href: "/homepage/profile", icon: UserCircle, tooltip: "View and edit your profile" },
  { labelKey: "userMenu.organization", href: "/homepage/organization", icon: Building2, tooltip: "Manage your organization and team members", capability: "organization" },
  { labelKey: "userMenu.plans", href: "/homepage/plans", icon: CreditCard, tooltip: "See the plans and subscribe", capability: "plans" },
  { labelKey: "userMenu.terms", href: "/homepage/term", icon: FileText, tooltip: "Read the terms and conditions" },
];

// Flat list for the mobile drawer, mirroring the flattened desktop nav — Cases now
// links straight to the portfolio (Create Case lives inside that page), and Legal
// Terminal is reached by drilling into a case rather than from top-level nav.
const MOBILE_NAV_ITEMS = [
  { tab: "consultation", labelKey: "nav.consultation", href: "/homepage", tooltip: "AI-powered legal consultation chat", icon: MessageCircle },
  { tab: "case-portfolio", labelKey: "nav.casePortfolio", href: "/homepage/case-portfolio", tooltip: "View and manage your case portfolio", icon: Briefcase, tourId: "nav-case-portfolio" },
  { tab: "client-request", labelKey: "nav.clientRequest", href: "/homepage/client-requests", tooltip: "Review and manage client requests", icon: Inbox, tourId: "nav-client-request" },
  { tab: "library", labelKey: "nav.library", href: "/homepage/library", tooltip: "Browse the legal research library", icon: BookOpen, tourId: "nav-library" },
  { tab: "calendar", labelKey: "nav.calendar", href: "/homepage/calendar", tooltip: "View and schedule appointments", icon: CalendarDays, tourId: "nav-calendar" },
] as const;

export default function GlobalHeader({ activeTab }: GlobalHeaderProps) {
  const { t, i18n } = useTranslation("common");
  const tenantCode = useAuthStore((s) => s.organization?.tenantCode);
  const openRequestCount = useClientRequestInboxCountQuery(isFeatureEnabled(tenantCode, "lawyerApplication"));
  // A trial guest has no profile or organization of their own to manage: greyed out, not hidden,
  // so the shape of the product still shows. Terms stay open.
  const trial = useTrial();
  const trialLocked = (href: string) => !!trial && href !== "/homepage/term";
  // Organization and Plans can be switched off per tenant (config/tenant-codes "coming-soon"): greyed
  // out like a trial lock, but saying "Coming soon" instead.
  const hostTenantCode = useTenantCodeHint();
  const menuTenantCode = tenantCode ?? hostTenantCode;
  const comingSoon = (item: UserMenuItem) => !!item.capability && !isFeatureEnabled(menuTenantCode, item.capability);
  const menuItemLocked = (item: UserMenuItem) => comingSoon(item) || trialLocked(item.href);
  const lockedReason = (item: UserMenuItem) => (comingSoon(item) ? t("userMenu.comingSoon") : t("trial.notIncluded"));
  const { t: tTour } = useTranslation("tour");
  const router = useRouter();
  const openGuide = useTourStore((s) => s.setGuideOpen);
  const setFeedbackOpen = useFeedbackStore((s) => s.setOpen);
  const guideOpen = useTourStore((s) => s.guideOpen);
  const feedbackOpen = useFeedbackStore((s) => s.open);
  // The uppercase + 1px tracking chrome style is for Latin capitals; Hangul has no case, and the
  // letter-spacing pulls its syllables apart, so Korean gets plain, slightly larger text instead.
  const isKorean = (i18n.resolvedLanguage ?? i18n.language ?? "").startsWith("ko");
  const latinLabel = isKorean ? "text-[11px] normal-case tracking-normal" : "text-[10px] uppercase tracking-[1px]";
  // Never wraps: below 2xl (1536px) the label hides and the pill becomes a round icon button (the
  // tooltip and aria-label still name it), from 2xl it shows icon + label on one line. With every
  // label out (English, trial pill on) the header needs ~1480px, so 2xl is the first width it fits.
  const pillClass = (active: boolean) =>
    `inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full border 2xl:w-auto 2xl:px-3.5 ${latinLabel} text-foreground transition-colors hover:border-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${active ? "border-foreground bg-muted" : "border-border"}`;
  // Both are right-hand drawers, so opening one closes the other.
  const openFeedback = () => {
    openGuide(false);
    setFeedbackOpen(true);
  };
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  // Lifted into a store (not local state) so a page can render its own trigger — see
  // mobileHeaderMerged's comment below — that opens this exact same drawer.
  const isMobileMenuOpen = useMobileNavStore((s) => s.isOpen);
  const toggleMobileMenu = useMobileNavStore((s) => s.toggle);
  const closeMobileMenu = useMobileNavStore((s) => s.close);
  // When true, this header stops managing its own mobile masthead below lg: no bottom border,
  // and its hamburger trigger is hidden (the page renders its own, inline with page-specific
  // content, and opens the exact same drawer via useMobileNavStore) — set by the case detail
  // page through PageShell's mobileHeaderMerged, whose own title row takes over that role
  // instead of stacking a second masthead row underneath a redundant one. Desktop is
  // completely unaffected either way.
  const mobileHeaderMerged = useMobileNavStore((s) => s.headerMerged);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const isCaseTabActive = activeTab === "create-case" || activeTab === "case-portfolio";
  // Mobile only: tapping the bell (moved up into the profile row) sends the user straight to
  // the full notifications page instead of expanding an inline list — the drawer is narrow
  // enough that an in-place list left barely any of it visible at once. The hook is still
  // used (with the list query left off, `open: false`) purely for the unread badge/reconnect
  // dot on the trigger button itself.
  const mobileNotificationState = useNotificationBellState(false, () => {});

  const user = useAuthStore((s) => s.user);
  const logout = useLogoutMutation();
  // An account on its free AI credit is a trial account until subscription tiers exist: the header
  // says so and shows what is left of the credit.
  const freeCredit = useFreeCredit();
  // The free credit is shown in the site's currency (won on KR), grouped the site's way.
  const siteLocale = getTenantCodeConfig(tenantCode).locale;
  const freeCreditAmount = freeCredit ? formatPrice(freeCredit.display.left, { locale: siteLocale, cents: true }) : "";
  const freeCreditText = freeCredit ? (freeCredit.spent ? t("userMenu.creditSpent") : t("userMenu.creditLeft", { amount: freeCreditAmount })) : undefined;
  // Account-wide AI allowance (cases aren't billed individually) — shown so a lawyer can see a
  // top-up applied and isn't "being cheated"; { limited: false } for a non-LAWYER account.
  const { data: accountAllowance } = useAccountAiAllowanceQuery();

  const initials = (user?.name ?? user?.username ?? "?")
    .split(/[.\s_-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");

  // Close the dropdown on outside click, since it isn't a native <select>.
  useEffect(() => {
    if (!isUserMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isUserMenuOpen]);

  // Close the mobile drawer if the viewport grows past the lg breakpoint
  // (e.g. rotating a tablet, or resizing a browser window past 1024px).
  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const handleResize = () => {
      if (window.innerWidth >= 1024) closeMobileMenu();
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [isMobileMenuOpen, closeMobileMenu]);


  // Helper to dynamically toggle active states for the sub-tier workspace links.
  // Active items render bold + a small gold dot beneath the label (added inline where
  // this class is used) instead of just a brightness change, per the redesign. The dot is
  // absolutely positioned (not a flex-col sibling of the label) specifically so it never
  // affects this item's height/centering — a flex-col layout made the label itself shift
  // up whenever a dot appeared, so it no longer sat inline with the other labels.
  const getSubTabClass = (tabName: string) => {
    const baseClasses =
      `relative inline-flex shrink-0 items-center whitespace-nowrap ${latinLabel} transition-all duration-200 rounded-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`;

    if (activeTab === tabName) {
      return `${baseClasses} text-foreground font-bold opacity-100`;
    }

    return `${baseClasses} opacity-60 text-foreground hover:opacity-100`;
  };

  const getMobileTabClass = (tabName: string) => {
    // Same uppercase-tracked "chrome" label style the desktop nav uses (see DESIGN.md — this
    // app doesn't have a second nav label style), just scaled up for a real touch target: a
    // full-width row instead of an inline label, bigger text, and a 48px-plus tap height.
    // rounded-r-lg, not rounded-lg: rounding all four corners on a row that also carries a
    // left accent border makes that border trace the rounded top/bottom-left corners into a
    // curved bracket instead of sitting as a flat bar — rounding only the trailing edge keeps
    // the left border a clean straight line.
    const baseClasses =
      "relative flex items-center gap-3 rounded-r-lg border-l-2 px-3 py-3.5 text-[13px] tracking-[1px] uppercase transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset";
    if (activeTab === tabName) {
      return `${baseClasses} border-foreground bg-accent font-bold text-foreground`;
    }
    return `${baseClasses} border-transparent text-muted-foreground hover:bg-accent/60 hover:text-foreground`;
  };

  return (
    <header
      // `fixed`, not `absolute`: this sits inside PageShell's normal-flow wrapper, and most
      // pages (anything without PageShell's own h-screen/overflow-hidden override, e.g.
      // Calendar) scroll the whole document rather than an inner panel — `absolute` scrolls
      // away with that document instead of staying pinned to the viewport.
      className={`fixed top-0 left-0 w-full bg-background z-(--z-modal) print:hidden ${
        mobileHeaderMerged ? "lg:border-b lg:border-border" : "border-b border-border"
      }`}
    >
      {/* Full-width, not capped to a max-w container, so the logo and the icon group sit at
       * the viewport's own edges. On lg+ it's a 1fr/auto/1fr grid rather than flex: the two
       * equal outer columns keep the nav at the true horizontal center of the screen, which a
       * flex-1 nav only manages when the logo and the icon group happen to be the same width. */}
      <div
        className={`w-full h-16 items-center justify-between gap-4 px-6 md:px-10 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:gap-6 lg:px-6 xl:gap-12 xl:px-10 2xl:gap-16 ${
          mobileHeaderMerged ? "hidden lg:grid" : "flex"
        }`}
      >
        <Link
          href="/"
          className="shrink-0 justify-self-start rounded-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={t("appName")}
        >
          <Logo forBackground="auto" size={40} />
        </Link>

        <nav className={`hidden lg:flex items-center justify-center gap-4 xl:gap-6 2xl:gap-7 ${latinLabel}`}>
          <Tooltip>
            <TooltipTrigger asChild>
              <Link href="/homepage" className={getSubTabClass("consultation")}>
                <TabLinkContent>{t("nav.consultation").toUpperCase()}</TabLinkContent>
                {activeTab === "consultation" && <span aria-hidden="true" className="absolute left-1/2 -bottom-2.5 -translate-x-1/2 h-1 w-1 rounded-full bg-brand-gold" />}
              </Link>
            </TooltipTrigger>
            <TooltipContent><TooltipText id="aiConsultationChat" /></TooltipContent>
          </Tooltip>

          {/* Flattened per the redesign — Create Case now lives inside the Cases page
              itself, and Legal Terminal is reached by drilling into a case rather than
              from a top-level nav item. */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Link href="/homepage/case-portfolio" data-tour-id="nav-case-portfolio" className={getSubTabClass("case-portfolio")}>
                <TabLinkContent>{t("nav.cases", { defaultValue: "Cases" }).toUpperCase()}</TabLinkContent>
                {isCaseTabActive && <span aria-hidden="true" className="absolute left-1/2 -bottom-2.5 -translate-x-1/2 h-1 w-1 rounded-full bg-brand-gold" />}
              </Link>
            </TooltipTrigger>
            <TooltipContent><TooltipText id="casePortfolio" /></TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Link href="/homepage/client-requests" data-tour-id="nav-client-request" className={getSubTabClass("client-request")}>
                <TabLinkContent>
                  {t("nav.clientRequest").toUpperCase()}
                  {openRequestCount > 0 && (
                    <span className="ml-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-foreground px-1 text-[9px] font-semibold text-background">
                      {openRequestCount}
                    </span>
                  )}
                </TabLinkContent>
                {activeTab === "client-request" && <span aria-hidden="true" className="absolute left-1/2 -bottom-2.5 -translate-x-1/2 h-1 w-1 rounded-full bg-brand-gold" />}
              </Link>
            </TooltipTrigger>
            <TooltipContent><TooltipText id="clientRequests" /></TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Link href="/homepage/library" data-tour-id="nav-library" className={getSubTabClass("library")}>
                <TabLinkContent>{t("nav.library").toUpperCase()}</TabLinkContent>
                {activeTab === "library" && <span aria-hidden="true" className="absolute left-1/2 -bottom-2.5 -translate-x-1/2 h-1 w-1 rounded-full bg-brand-gold" />}
              </Link>
            </TooltipTrigger>
            <TooltipContent><TooltipText id="browseLibrary" /></TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Link href="/homepage/calendar" data-tour-id="nav-calendar" className={getSubTabClass("calendar")}>
                <TabLinkContent>{t("nav.calendar").toUpperCase()}</TabLinkContent>
                {activeTab === "calendar" && <span aria-hidden="true" className="absolute left-1/2 -bottom-2.5 -translate-x-1/2 h-1 w-1 rounded-full bg-brand-gold" />}
              </Link>
            </TooltipTrigger>
            <TooltipContent><TooltipText id="appointments" /></TooltipContent>
          </Tooltip>

        </nav>

        {/* Icons are now inside the main flex row */}
        <div className="hidden lg:flex justify-self-end items-center gap-3 xl:gap-4 text-foreground">
          <span data-tour-id="header-lang" className="inline-flex">
            <LanguageSwitcher collapseLabel />
          </span>

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={openFeedback}
                data-tour-id="header-feedback"
                aria-label={t("feedback.open", { defaultValue: "Send feedback" })}
                aria-pressed={feedbackOpen}
                className={pillClass(feedbackOpen)}
              >
                <MessageSquareText className="size-3.5 shrink-0 2xl:size-3" aria-hidden="true" />
                <span className="hidden 2xl:inline">{t("feedback.button", { defaultValue: "Feedback" })}</span>
              </button>
            </TooltipTrigger>
            <TooltipContent>{t("feedback.open", { defaultValue: "Send feedback" })}</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                data-tour-id="header-guide"
                onClick={() => openGuide(true)}
                aria-label={tTour("guide.open")}
                aria-pressed={guideOpen}
                className={pillClass(guideOpen)}
              >
                <Sparkles className="size-3.5 shrink-0 2xl:size-3" aria-hidden="true" />
                <span className="hidden 2xl:inline">{tTour("guide.button")}</span>
              </button>
            </TooltipTrigger>
            <TooltipContent>{tTour("guide.open")}</TooltipContent>
          </Tooltip>

          <PortfolioPill />
          <SharedWorkspacePill />

          <span data-tour-id="header-theme" className="inline-flex">
            <ThemeToggle />
          </span>

          <span data-tour-id="header-bell" className="inline-flex">
            <NotificationBell />
          </span>

          {freeCredit && (
            <span
              // Narrower screens show less, never a wrap: the badge alone below xl, badge + amount below
              // 2xl, the full sentence from 2xl. The full sentence is always the hover title.
              title={freeCreditText}
              className={`hidden sm:inline-flex h-8 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-1.5 font-semibold tabular-nums xl:px-3 ${isKorean ? "text-[11px]" : "text-[10px] tracking-[0.5px]"} ${
                freeCredit.spent ? "border-destructive/40 text-destructive" : "border-brand-gold/50 text-foreground"
              }`}
            >
              <span className={`shrink-0 rounded-full bg-brand-gold px-2 py-0.5 text-brand-gold-foreground ${isKorean ? "text-[10px]" : "text-[9px] uppercase tracking-[1px]"}`}>
                {t("userMenu.trialBadge")}
              </span>
              <span className="hidden xl:inline 2xl:hidden">{freeCreditAmount}</span>
              <span className="hidden 2xl:inline">{freeCreditText}</span>
            </span>
          )}

          <div className="relative" ref={userMenuRef}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => setIsUserMenuOpen((prev) => !prev)}
                  className={`flex h-8 w-8 items-center justify-center rounded-full border border-border text-[10px] font-semibold tracking-[0.5px] cursor-pointer transition-colors hover:border-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${isUserMenuOpen ? "border-foreground" : ""}`}
                  aria-haspopup="menu"
                  aria-expanded={isUserMenuOpen}
                  aria-label={t("userMenu.accountMenu")}
                  data-tour-id="header-account"
                >
                  <UserAvatar avatarUrl={user?.avatarUrl} initials={initials} className="h-full w-full" />
                </button>
              </TooltipTrigger>
              <TooltipContent>{t("userMenu.accountMenu")}</TooltipContent>
            </Tooltip>

            {isUserMenuOpen && (
              <div
                role="menu"
                className="absolute top-full right-0 mt-3 w-52 bg-card border border-border rounded-xl shadow-xl py-1 overflow-hidden"
              >
                {user && (
                  <div className="px-4 py-2.5 border-b border-border">
                    <p className="truncate text-xs font-bold text-foreground">{user.name ?? user.username}</p>
                    {user.name && <p className="truncate text-[10px] text-muted-foreground">@{user.username}</p>}
                    <p className="truncate text-[10px] text-muted-foreground">{user.email}</p>
                  </div>
                )}
                {freeCredit && (
                  <div className="px-4 py-2.5 border-b border-border">
                    <span className="inline-block rounded-full bg-brand-gold px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[1px] text-brand-gold-foreground">
                      {t("userMenu.trialAccount")}
                    </span>
                    <p className={`mt-1.5 text-[11px] tabular-nums ${freeCredit.spent ? "text-destructive" : "text-foreground"}`}>
                      {freeCredit.spent
                        ? t("userMenu.creditSpent")
                        : t("userMenu.creditLeftOf", {
                            amount: formatPrice(freeCredit.display.left, { locale: siteLocale, cents: true }),
                            total: formatPrice(freeCredit.display.credit, { locale: siteLocale, cents: true }),
                          })}
                    </p>
                    {freeCredit.spent && <p className="mt-1 text-[10px] text-muted-foreground">{t("userMenu.creditSpentHint")}</p>}
                  </div>
                )}
                {accountAllowance?.unlimitedUntil && (
                  // An admin's invitation: no AI limit until its trial ends, so no meter, just the date.
                  <div className="px-4 py-2.5 border-b border-border">
                    <p className="text-[10px] uppercase tracking-[1px] text-muted-foreground">{t("userMenu.aiBalanceLabel")}</p>
                    <p className="mt-1 text-[11px] text-foreground">
                      {t("userMenu.aiUnlimitedUntil", {
                        date: new Date(accountAllowance.unlimitedUntil).toLocaleDateString(i18n.language, { year: "numeric", month: "long", day: "numeric" }),
                      })}
                    </p>
                  </div>
                )}
                {accountAllowance?.limited && (
                  <div className="px-4 py-2.5 border-b border-border">
                    <p className="text-[10px] uppercase tracking-[1px] text-muted-foreground">{t("userMenu.aiBalanceLabel")}</p>
                    <p className={`mt-1 text-[11px] tabular-nums ${accountAllowance.locked ? "text-destructive" : "text-foreground"}`}>
                      {accountAllowance.trialEnded
                        ? t(isFeatureEnabled(menuTenantCode, "plans") ? "userMenu.trialEnded" : "case-portfolio:aiAllowance.trialEndedReadOnly")
                        : accountAllowance.locked
                        ? t("userMenu.aiBalanceSpent")
                        : t("userMenu.aiBalanceLeft", { pct: accountAllowance.consumedPct ?? 0 })}
                    </p>
                    <div
                      role="progressbar"
                      aria-label={t("userMenu.aiBalanceLabel")}
                      aria-valuenow={Math.min(100, Math.max(0, accountAllowance.consumedPct ?? 0))}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-muted"
                    >
                      <div
                        className={`h-full rounded-full transition-[width] duration-300 ${accountAllowance.locked ? "bg-destructive" : "bg-brand-gold"}`}
                        style={{ width: `${Math.min(100, Math.max(0, accountAllowance.consumedPct ?? 0))}%` }}
                      />
                    </div>
                  </div>
                )}

                {USER_MENU_ITEMS.map((item) =>
                  menuItemLocked(item) ? (
                    <Tooltip key={item.href}>
                      <TooltipTrigger asChild>
                        <span
                          role="menuitem"
                          aria-disabled="true"
                          className="flex cursor-default items-center gap-2 px-4 py-2.5 text-[10px] tracking-[1px] uppercase text-muted-foreground opacity-50"
                        >
                          <item.icon className="w-3.5 h-3.5" aria-hidden="true" />
                          {t(item.labelKey)}
                          {comingSoon(item) && <ComingSoonBadge label={t("userMenu.comingSoon")} />}
                        </span>
                      </TooltipTrigger>
                      <TooltipContent side="left">{lockedReason(item)}</TooltipContent>
                    </Tooltip>
                  ) : (
                    <Tooltip key={item.href}>
                      <TooltipTrigger asChild>
                        <Link
                          href={item.href}
                          role="menuitem"
                          onClick={() => setIsUserMenuOpen(false)}
                          className="flex items-center gap-2 px-4 py-2.5 text-[10px] tracking-[1px] uppercase text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/30"
                        >
                          <item.icon className="w-3.5 h-3.5" aria-hidden="true" />
                          {t(item.labelKey)}
                        </Link>
                      </TooltipTrigger>
                      <TooltipContent side="left">{item.tooltip}</TooltipContent>
                    </Tooltip>
                  ),
                )}

                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      role="menuitem"
                      disabled={logout.isPending}
                      onClick={() => {
                        setIsUserMenuOpen(false);
                        logout.mutate();
                      }}
                      className="flex w-full cursor-pointer items-center gap-2 border-t border-border px-4 py-2.5 text-[10px] tracking-[1px] uppercase text-red-600 dark:text-red-400 transition-colors hover:bg-red-50 dark:hover:bg-red-500/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-red-500/40 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                      {logout.isPending ? t("userMenu.loggingOut") : t("userMenu.logout")}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="left"><TooltipText id="signOutAccount" /></TooltipContent>
                </Tooltip>
              </div>
            )}
          </div>
        </div>

        {/* Mobile hamburger — replaces the inline nav + account icon below lg. Hidden when a
         * page owns its own trigger instead (mobileHeaderMerged) — see its comment above. */}
        {!mobileHeaderMerged && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={toggleMobileMenu}
                data-tour-id="header-menu"
                className="lg:hidden p-2 -mr-2 cursor-pointer bg-transparent border-0 text-foreground rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={isMobileMenuOpen ? t("mobileMenu.close") : t("mobileMenu.open")}
                aria-expanded={isMobileMenuOpen}
              >
                {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </TooltipTrigger>
            <TooltipContent>{isMobileMenuOpen ? t("mobileMenu.close") : t("mobileMenu.open")}</TooltipContent>
          </Tooltip>
        )}
      </div>

      {/* Mobile menu — a roomy sheet (not the old 300px-capped sliver that read as a shrunk
       * desktop dropdown), structured like a native mobile nav: identity up top, primary
       * destinations as a real icon+label list with full touch targets, utilities and account
       * links grouped underneath, sign-out pinned to the bottom regardless of content height. */}
      <MobileDrawer
        open={isMobileMenuOpen}
        onClose={closeMobileMenu}
        closeLabel={t("mobileMenu.close")}
        side="right"
        panelClassName="flex w-[88%] max-w-[380px] flex-col overflow-y-auto border-l border-border bg-background shadow-2xl"
      >
        {user && (
          <div className="flex items-center gap-3 border-b border-border px-5 py-5">
            <UserAvatar
              avatarUrl={user.avatarUrl}
              initials={initials}
              className="h-11 w-11 border border-border text-xs font-semibold tracking-[0.5px] text-foreground"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-foreground">{user.name ?? user.username}</p>
              <p className="truncate text-xs text-muted-foreground">{user.email}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <ThemeToggle />

              <Tooltip>
                <TooltipTrigger asChild>
                  <NotificationBellTrigger
                    open={false}
                    hasUnread={mobileNotificationState.hasUnread}
                    unreadCount={mobileNotificationState.unreadCount}
                    isReconnecting={mobileNotificationState.isReconnecting}
                    onClick={() => {
                      closeMobileMenu();
                      router.push("/homepage/notifications");
                    }}
                  />
                </TooltipTrigger>
                <TooltipContent side="left">
                  {mobileNotificationState.isReconnecting ? t("notifications.reconnecting") : t("notifications.label")}
                </TooltipContent>
              </Tooltip>
            </div>
          </div>
        )}

        <nav className="flex flex-col gap-1 px-3 py-3">
          {MOBILE_NAV_ITEMS.map((item) => (
            <Tooltip key={item.tab}>
              <TooltipTrigger asChild>
                <Link
                  href={item.href}
                  onClick={closeMobileMenu}
                  data-tour-id={"tourId" in item ? item.tourId : undefined}
                  className={getMobileTabClass(item.tab)}
                >
                  <item.icon className="size-4.5 shrink-0" aria-hidden="true" />
                  <TabLinkContent>{t(item.labelKey)}</TabLinkContent>
                </Link>
              </TooltipTrigger>
              <TooltipContent side="left">{item.tooltip}</TooltipContent>
            </Tooltip>
          ))}
        </nav>

        <div className="border-t border-border px-5 py-3.5">
          <LanguageSwitcher variant="inline" />
        </div>

        <div className="flex flex-col gap-1 border-t border-border px-3 py-3">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => {
                  closeMobileMenu();
                  openGuide(true);
                }}
                className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-3 text-left text-[13px] tracking-[1px] uppercase text-foreground transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <Sparkles className="size-4 shrink-0" aria-hidden="true" />
                {tTour("guide.open")}
              </button>
            </TooltipTrigger>
            <TooltipContent side="left">{tTour("guide.open")}</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => {
                  closeMobileMenu();
                  openFeedback();
                }}
                className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-3 text-left text-[13px] tracking-[1px] uppercase text-foreground transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <MessageSquareText className="size-4 shrink-0" aria-hidden="true" />
                {t("feedback.open", { defaultValue: "Send feedback" })}
              </button>
            </TooltipTrigger>
            <TooltipContent side="left">{t("feedback.open", { defaultValue: "Send feedback" })}</TooltipContent>
          </Tooltip>
          {USER_MENU_ITEMS.map((item) =>
            menuItemLocked(item) ? (
              <span
                key={item.href}
                aria-disabled="true"
                title={lockedReason(item)}
                className="flex cursor-default items-center gap-3 rounded-lg px-3 py-3 text-[13px] tracking-[1px] uppercase text-muted-foreground opacity-50"
              >
                <item.icon className="size-4 shrink-0" aria-hidden="true" />
                {t(item.labelKey)}
                {comingSoon(item) && <ComingSoonBadge label={t("userMenu.comingSoon")} />}
              </span>
            ) : (
              <Tooltip key={item.href}>
                <TooltipTrigger asChild>
                  <Link
                    href={item.href}
                    onClick={closeMobileMenu}
                    className="flex items-center gap-3 rounded-lg px-3 py-3 text-[13px] tracking-[1px] uppercase text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  >
                    <item.icon className="size-4 shrink-0" aria-hidden="true" />
                    {t(item.labelKey)}
                  </Link>
                </TooltipTrigger>
                <TooltipContent side="left">{item.tooltip}</TooltipContent>
              </Tooltip>
            ),
          )}
        </div>

        {/* mt-auto pins sign-out to the bottom of the sheet regardless of how much content is
         * above it — the one destructive action gets its own fixed spot, not just "last in a
         * scrolling list." */}
        <div className="mt-auto border-t border-border px-3 py-3">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                disabled={logout.isPending}
                onClick={() => {
                  closeMobileMenu();
                  logout.mutate();
                }}
                className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-3 text-[13px] tracking-[1px] uppercase text-danger transition-colors hover:bg-danger/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-danger/40 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <LogOut className="size-4 shrink-0" aria-hidden="true" />
                {logout.isPending ? t("userMenu.loggingOut") : t("userMenu.logout")}
              </button>
            </TooltipTrigger>
            <TooltipContent side="left"><TooltipText id="signOutAccount" /></TooltipContent>
          </Tooltip>
        </div>
      </MobileDrawer>
    </header>
  );
}
