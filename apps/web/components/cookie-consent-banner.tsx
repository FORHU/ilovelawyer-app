"use client"

import { useSyncExternalStore, type ReactNode } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import { LandingLocaleProvider } from "@/components/landing/landing-locale-provider"
import { useTenantCodeHint } from "@/components/tenant-code-provider"
import { gtmIdFor } from "@/lib/google-tag"
import { useCookieConsentStore } from "@/lib/store/cookie-consent.store"

const noSubscribe = () => () => {}

// Only pages that could load Google's tag ask about it: the public pages of the listed hosts.
// False on the server and the first client render, so the markup matches.
function useAnalyticsPage(): boolean {
  const pathname = usePathname()
  return useSyncExternalStore(noSubscribe, () => gtmIdFor(window.location.hostname, pathname) !== undefined, () => false)
}

export function CookieConsentBanner() {
  const consent = useCookieConsentStore((s) => s.consent)
  const settingsOpen = useCookieConsentStore((s) => s.settingsOpen)
  const tenant = useTenantCodeHint()
  const analyticsPage = useAnalyticsPage()
  if (!analyticsPage || !tenant || !(consent === null || settingsOpen)) return null

  // The landing pages translate through their own instance (tenant language); follow it.
  return (
    <LandingLocaleProvider tenantCode={tenant} className="contents">
      <CookieConsentPanel />
    </LandingLocaleProvider>
  )
}

function CookieConsentPanel() {
  const { t } = useTranslation("term")
  const consent = useCookieConsentStore((s) => s.consent)
  const choose = useCookieConsentStore((s) => s.choose)

  // Reject and Accept look the same and neither is preselected: refusing is as easy as agreeing.
  return (
    <aside
      aria-label={t("cookieConsent.details")}
      className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-xl flex-wrap items-center gap-3 rounded-xl border bg-card px-4 py-3 text-sm text-card-foreground shadow-lg print:hidden"
    >
      <p className="min-w-0 flex-1 basis-64">
        {t("cookieConsent.message")}{" "}
        <Link href="/privacy#cookies" className="underline">
          {t("cookieConsent.details")}
        </Link>
      </p>
      <div className="flex gap-2">
        <Button type="button" variant="outline" size="sm" aria-pressed={consent === "denied"} onClick={() => choose("denied")}>
          {t("cookieConsent.reject")}
        </Button>
        <Button type="button" variant="outline" size="sm" aria-pressed={consent === "granted"} onClick={() => choose("granted")}>
          {t("cookieConsent.accept")}
        </Button>
      </div>
    </aside>
  )
}

/** Reopens the banner to change a choice already made. Rendered only where the banner can appear. */
export function CookieSettingsButton({ className, children }: { className?: string; children: ReactNode }) {
  const openSettings = useCookieConsentStore((s) => s.openSettings)
  const analyticsPage = useAnalyticsPage()
  if (!analyticsPage) return null
  return (
    <button type="button" className={className} onClick={openSettings}>
      {children}
    </button>
  )
}
