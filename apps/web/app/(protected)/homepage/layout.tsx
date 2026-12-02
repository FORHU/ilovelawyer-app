"use client"

import { useSelectedLayoutSegments } from "next/navigation"
import GlobalHeader, { ACTIVE_TABS, type ActiveTab } from "@/components/global-header"
import { PageTransition } from "@/components/page-transition"
import { TrialBanner } from "@/components/trial/trial-banner"
import { PrivacyNoticeBanner } from "@/components/account/privacy-notice-banner"
import { TrialLocked } from "@/components/trial/trial-locked"
import { useTrial } from "@/lib/trial"
import { usePreview } from "@/lib/preview"

// Routes whose first segment doesn't match their nav tab by name.
const TAB_ALIASES: Record<string, ActiveTab> = {
  "sample-case": "case-portfolio",
  // Terminal has no nav item of its own; it's reached by drilling into a case.
  terminal: "case-portfolio",
  // The real inbox route is plural; the nav tab id stayed singular.
  "client-requests": "client-request",
}

function toActiveTab(segment: string | undefined): ActiveTab | undefined {
  if (!segment) return "consultation"
  if (segment in TAB_ALIASES) return TAB_ALIASES[segment]
  return (ACTIVE_TABS as readonly string[]).includes(segment) ? (segment as ActiveTab) : undefined
}

// Layouts stay mounted across navigations within their segment, and a child loading.tsx only
// replaces what's below them — so the header lives here, once, rather than inside every page,
// where each nav click unmounted it and loading.tsx's skeleton briefly showed no header at all.
// Only the page content below it animates in (PageTransition), not the header.
export default function HomepageLayout({ children }: { children: React.ReactNode }) {
  const segments = useSelectedLayoutSegments()
  const trial = useTrial()
  const { isPreview } = usePreview()

  // The Terminal's pop-out window for a secondary screen and its Document Viewer tab are
  // deliberately chrome-less — see terminal/[caseId]/canvas/[screenIndex]/page.tsx and
  // terminal/[caseId]/document/page.tsx.
  if (segments[0] === "terminal" && (segments[2] === "canvas" || segments[2] === "document")) return children

  // A trial guest gets the consultation and a way to sign up; every other page shows the lock.
  // A guest who chose the sample case also gets the shared sample case, read-only (it opens as a
  // case shared to view): its case page and its Terminal. Plus the read-only sample-case tour
  // (Guide links). Profile and organization are greyed out in the header.
  //
  // An invited-lawyer-preview guest is also a trial guest underneath (startPreview sets
  // trialExpiresAt, same as TrialSvc.start — see createPreviewGuest's own comment), so it hits
  // this same lock; it also gets the research library (invited-lawyer-preview, T13) — Studio,
  // Library and Terminal are the whole point of what they were invited to see, not just the one
  // case page.
  const allowed = isPreview ? ["case-portfolio", "terminal", "sample-case", "library"] : ["case-portfolio", "terminal", "sample-case"]
  const locked = !!trial && !!segments[0] && !allowed.includes(segments[0])

  return (
    <>
      <GlobalHeader activeTab={toActiveTab(segments[0])} />
      <PrivacyNoticeBanner />
      <PageTransition>{locked ? <TrialLocked /> : children}</PageTransition>
      <TrialBanner />
    </>
  )
}
