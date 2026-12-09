"use client"

import Link from "next/link"
import { Clock } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import { PageHeading } from "@workspace/ui/components/page-heading"
import { PageShell } from "@/components/page-shell"
import { useTenantCodeHint } from "@/components/tenant-code-provider"
import { isFeatureEnabled, type TenantCapabilities } from "@/config/tenant-codes/capabilities"
import { CONTENT_WIDTH_MD } from "@/lib/layout-constants"
import { useAuthStore } from "@/lib/store/auth.store"

/** Whether `feature` is switched on for the signed-in lawyer's tenant. The organization's own tenant
 * wins; before it has loaded (or for a solo lawyer's first paint) the host's tenant stands in, so a
 * UK or KR lawyer never sees a "coming soon" flash from PH's defaults. */
export function useCapabilityEnabled(feature: keyof TenantCapabilities): boolean {
  const orgTenantCode = useAuthStore((s) => s.organization?.tenantCode)
  const hostTenantCode = useTenantCodeHint()
  return isFeatureEnabled(orgTenantCode ?? hostTenantCode, feature)
}

/** The page a switched-off feature shows at its own URL: same shell as the real page, under the app
 * header, with a way back home. */
export function ComingSoon() {
  const { t } = useTranslation("common")
  return (
    <PageShell>
      <main className={`mx-auto w-full ${CONTENT_WIDTH_MD} flex flex-1 flex-col items-start gap-8 px-6 pb-16 pt-24 md:px-16`}>
        <Clock className="size-8 text-muted-foreground" aria-hidden="true" />
        <PageHeading title={t("comingSoon.title")} subtitle={t("comingSoon.body")} />
        <Button asChild variant="outline">
          <Link href="/homepage">{t("comingSoon.backHome")}</Link>
        </Button>
      </main>
    </PageShell>
  )
}

/** Wraps a page whose tenant capability may be "coming-soon" (config/tenant-codes). Enabled: renders
 * the page untouched. Off: the Coming soon screen instead — unless `allow` is true (a way in that a flow
 * still needs, like accepting an invite). */
export function CapabilityGate({
  feature,
  allow = false,
  children,
}: {
  feature: keyof TenantCapabilities
  allow?: boolean
  children: React.ReactNode
}) {
  const enabled = useCapabilityEnabled(feature)
  if (enabled || allow) return children
  return <ComingSoon />
}
