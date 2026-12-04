"use client"

import { AlertTriangle, X } from "lucide-react"
import { useTranslation } from "react-i18next"
import { formatBytes } from "@/lib/cases/upload-batch"
import { freeBytesOf, useStorageUsageQuery } from "@/lib/storage/queries"

/** Inline warning shown above an upload area when a selection was rejected for not fitting in
 * the lawyer's free storage (see checkUploadSelection) — storage is the only upload limit. Nothing
 * from that selection was uploaded; the banner says how big it was and how much space is left.
 * Renders nothing when `totalBytes` is null. */
export function UploadLimitBanner({
  totalBytes,
  onDismiss,
  className = "",
}: {
  totalBytes: number | null
  onDismiss: () => void
  className?: string
}) {
  const { t } = useTranslation("common")
  const { data: usage } = useStorageUsageQuery()
  if (totalBytes === null) return null

  const total = formatBytes(totalBytes)
  const free = formatBytes(freeBytesOf(usage) ?? 0)
  const limit = usage?.limitBytes != null ? formatBytes(usage.limitBytes) : null
  return (
    <div
      role="alert"
      className={`flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200 ${className}`}
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
      <p className="min-w-0 flex-1 text-[13px] leading-relaxed">
        {limit
          ? t("uploadLimit.notEnoughStorage", {
              defaultValue: `These files total ${total}, but you have ${free} of storage free (${limit} on your plan). Remove some files, or free up space by deleting documents you no longer need.`,
              total,
              free,
              limit,
            })
          : t("uploadLimit.notEnoughStorageUnlimited", {
              defaultValue: `These files total ${total}, but you have ${free} of storage free. Remove some files, or free up space by deleting documents you no longer need.`,
              total,
              free,
            })}
      </p>
      <button
        type="button"
        onClick={onDismiss}
        className="-m-1 shrink-0 rounded p-1 text-amber-700 hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-500/15"
        aria-label={t("uploadLimit.dismiss", { defaultValue: "Dismiss" })}
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  )
}
