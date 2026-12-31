"use client"

import * as React from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { ReactQueryDevtools } from "@tanstack/react-query-devtools"
import { ThemeProvider } from "@/components/theme-provider"
import { I18nProvider } from "@/components/i18n-provider"
import { TenantCodeProvider } from "@/components/tenant-code-provider"
import { GoogleOAuthProvider } from "@react-oauth/google"
import { googleOAuthClientId } from "@/config/google-oauth"
import { TooltipProvider } from "@workspace/ui/components/tooltip"
import { Toaster } from "@workspace/ui/components/sonner"
import { UiLabelsProvider } from "@workspace/ui/components/ui-labels"
import { useTranslation } from "react-i18next"
import type { TenantCode } from "@/lib/tenant-code/resolve-host"
import { useNotificationSocket } from "@/lib/notifications/queries"
import { useTourStore } from "@/lib/store/tour.store"

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 1000 * 60 * 5,
        retry: 1,
      },
      mutations: {
        throwOnError: false,
      },
    },
  })
}

let browserQueryClient: QueryClient | undefined

function getQueryClient() {
  if (typeof window === "undefined") return makeQueryClient()
  if (!browserQueryClient) browserQueryClient = makeQueryClient()
  return browserQueryClient
}

// Mounted once here (rather than in GlobalHeader, which renders its notification bell twice —
// once for desktop, once inside the always-mounted mobile drawer) so the notification socket
// gets exactly one connection and one set of listeners for the whole app, logged in or not
// (the hook itself no-ops without an access token).
function NotificationSocketBridge() {
  useNotificationSocket()
  return null
}

// Toasts wait while a tour is on screen — they'd land on top of its spotlight or step card (sonner's
// z-index is far above the tour's) — and show once it ends, the tour's own "done" toast included.
// The shared UI package has no translations of its own: hand it the display language's words for
// what it says to screen readers ("(required)", the X button of a dialog).
function TranslatedUiLabels({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation("common")
  return <UiLabelsProvider labels={{ required: t("uiLabels.required"), close: t("uiLabels.close") }}>{children}</UiLabelsProvider>
}

function TourAwareToaster() {
  const tourActive = useTourStore((s) => s.tourActive)
  return <Toaster hold={tourActive} />
}

export function Providers({
  children,
  tenantCodeHint,
}: {
  children: React.ReactNode
  tenantCodeHint: TenantCode | null
}) {
  const queryClient = getQueryClient()

  const providers = (
    <>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <I18nProvider tenantCodeHint={tenantCodeHint}>
            <TenantCodeProvider tenantCode={tenantCodeHint}>
              <TranslatedUiLabels>
                <TooltipProvider>{children}</TooltipProvider>
              </TranslatedUiLabels>
            </TenantCodeProvider>
          </I18nProvider>
        </ThemeProvider>
        <NotificationSocketBridge />
        <ReactQueryDevtools initialIsOpen={false} />
      </QueryClientProvider>
      <TourAwareToaster />
    </>
  )

  return googleOAuthClientId ? (
    <GoogleOAuthProvider clientId={googleOAuthClientId}>{providers}</GoogleOAuthProvider>
  ) : providers
}
