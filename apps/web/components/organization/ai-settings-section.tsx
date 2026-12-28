"use client"

import { useTranslation } from "react-i18next"
import { toast } from "sonner"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { useDelayedLoading } from "@workspace/ui/hooks/use-delayed-loading"
import { ErrorState } from "@/components/error-state"
import { useOrganizationAiSettingsQuery, useUpdateOrganizationAiSettings } from "@/lib/organizations/ai-settings"

/** The firm's AI settings: for now, whether PH ID numbers are hidden before a case's text goes to an
 * AI model (on by default). PH firms only. Every member sees the setting; Owners and Admins change
 * it, same as the API's requireOrgRole(ADMIN) on PUT. */
export function AiSettingsSection({ organizationId, canManage }: { organizationId: string; canManage: boolean }) {
  const { t } = useTranslation("organization")
  const query = useOrganizationAiSettingsQuery(organizationId)
  const update = useUpdateOrganizationAiSettings(organizationId)
  const showSkeleton = useDelayedLoading(query.isLoading)
  const on = query.data?.maskPhIds ?? true

  function toggle() {
    update.mutate(
      { maskPhIds: !on },
      {
        onSuccess: (data) => toast.success(t(data.maskPhIds ? "aiSettings.maskPhIds.turnedOn" : "aiSettings.maskPhIds.turnedOff")),
        onError: () => toast.error(t("aiSettings.saveError")),
      }
    )
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xl ring-1 shadow-black/20 ring-black/5 dark:ring-white/[0.06]">
      <div className="border-b border-border px-6 py-5 md:px-8">
        <h2 className="font-['Libre_Caslon_Text',serif] text-[22px] text-foreground">{t("aiSettings.heading")}</h2>
        <p className="mt-0.5 text-[13px] text-muted-foreground">{t("aiSettings.subheading")}</p>
      </div>
      <div className="px-6 py-5 md:px-8">
        {showSkeleton ? (
          <Skeleton className="h-9 w-64" />
        ) : query.isError ? (
          <ErrorState message={t("aiSettings.loadError")} retryLabel={t("aiSettings.retry")} onRetry={() => query.refetch()} />
        ) : (
          <div className="flex items-start justify-between gap-6">
            <div>
              <p id="mask-ph-ids-label" className="text-[14px] font-semibold text-foreground">
                {t("aiSettings.maskPhIds.title")}
              </p>
              <p className="mt-1 max-w-xl text-[13px] text-muted-foreground">{t("aiSettings.maskPhIds.description")}</p>
              {!canManage && <p className="mt-2 text-[12px] text-muted-foreground">{t("aiSettings.adminsOnly")}</p>}
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={on}
              aria-labelledby="mask-ph-ids-label"
              disabled={!canManage || update.isPending || !query.data}
              onClick={toggle}
              className={`relative h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-brand-navy-900/40 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${on ? "bg-brand-gold" : "bg-muted-foreground/30"}`}
            >
              <span
                className={`absolute top-0.5 left-0 h-5 w-5 rounded-full bg-background shadow transition-transform dark:bg-foreground ${on ? "translate-x-[22px]" : "translate-x-0.5"}`}
              />
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
