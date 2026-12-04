"use client"

import { useTranslation } from "react-i18next"
import { formatBytes } from "@/lib/cases/upload-batch"
import { useStorageUsageQuery } from "@/lib/storage/queries"

/** Fill colour by how full storage is: the brand colour, amber from 80%, red from 95%. */
function fillClass(pct: number): string {
  if (pct >= 95) return "bg-destructive"
  if (pct >= 80) return "bg-amber-500"
  return "bg-brand-gold"
}

/** Drive-style "6.66 GB of 15 GB used" with a thin bar: the lawyer's own storage (per lawyer,
 * every document they uploaded), the only limit on their uploads. With an unlimited plan it reads
 * "6.66 GB used" with no bar. Renders nothing until usage loads. */
export function StorageUsageBar({ className = "" }: { className?: string }) {
  const { t } = useTranslation("common")
  const { data: usage } = useStorageUsageQuery()
  if (!usage) return null

  const used = formatBytes(usage.usedBytes)
  const limited = usage.limitBytes !== null && usage.limitBytes > 0
  const pct = limited ? Math.min(100, (usage.usedBytes / usage.limitBytes!) * 100) : 0
  const full = limited && usage.usedBytes + usage.reservedBytes >= usage.limitBytes!

  return (
    <div className={className}>
      <p className="text-[10px] uppercase tracking-[1px] text-muted-foreground">{t("storage.title", { defaultValue: "Storage" })}</p>
      {limited && (
        <div
          role="progressbar"
          aria-label={t("storage.title", { defaultValue: "Storage" })}
          aria-valuenow={Math.round(pct)}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-muted"
        >
          <div className={`h-full rounded-full transition-[width] duration-300 ${fillClass(pct)}`} style={{ width: `${pct}%` }} />
        </div>
      )}
      <p className={`mt-1 text-[11px] tabular-nums ${full ? "text-destructive" : "text-foreground"}`}>
        {full
          ? t("storage.full", { defaultValue: "Storage full" })
          : limited
            ? t("storage.usedOfLimit", {
                defaultValue: `${used} of ${formatBytes(usage.limitBytes!)} used`,
                used,
                limit: formatBytes(usage.limitBytes!),
              })
            : t("storage.used", { defaultValue: `${used} used`, used })}
      </p>
    </div>
  )
}
