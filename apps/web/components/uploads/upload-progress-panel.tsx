"use client"

import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { AlertCircle, CheckCircle2, ChevronDown, ChevronUp, FileText, Folder, Loader2, RotateCcw, X } from "lucide-react"
import { formatBytes } from "@/lib/cases/upload-batch"
import { useTourStore } from "@/lib/store/tour.store"
import { batchTotals, useUploadsStore, type UploadBatch } from "@/lib/store/uploads.store"

/** Seconds left at the speed so far, or null too early to say. */
function secondsLeft(batch: UploadBatch, size: number, loaded: number): number | null {
  const elapsed = (Date.now() - batch.startedAt) / 1000
  if (elapsed < 2 || loaded <= 0) return null
  return ((size - loaded) / loaded) * elapsed
}

function formatEta(seconds: number, t: (key: string, opts: Record<string, unknown>) => string): string {
  if (seconds < 60) return t("uploads.secondsLeft", { defaultValue: "{{count}} sec left", count: Math.max(1, Math.round(seconds)) })
  if (seconds < 3600) return t("uploads.minutesLeft", { defaultValue: "{{count}} min left", count: Math.round(seconds / 60) })
  return t("uploads.hoursLeft", { defaultValue: "{{count}} hr left", count: Math.round(seconds / 3600) })
}

function BatchRow({ batch }: { batch: UploadBatch }) {
  const { t } = useTranslation("common")
  const dismiss = useUploadsStore((s) => s.dismiss)
  const [showFailures, setShowFailures] = useState(false)
  const totals = batchTotals(batch)
  const pct = totals.size ? Math.min(100, (totals.loaded / totals.size) * 100) : totals.active ? 0 : 100
  const failures = [...batch.rows.values()].filter((r) => r.status === "failed")
  const eta = totals.active ? secondsLeft(batch, totals.size, totals.loaded) : null
  const Icon = batch.isFolder ? Folder : FileText

  // A folder reads like Drive's: "2 of 4", then "4 of 4" when done.
  const folderOf = t("uploads.folderOf", { defaultValue: "{{done}} of {{count}}", done: totals.done, count: totals.count })
  let status: string
  if (totals.active) {
    const sent = batch.isFolder ? folderOf : `${formatBytes(totals.loaded)} / ${formatBytes(totals.size)}`
    status = `${sent}${eta !== null ? ` · ${formatEta(eta, t)}` : ""}`
  } else if (batch.isFolder && !totals.failed && !(totals.cancelled && !totals.done)) {
    status = `${folderOf} · ${formatBytes(totals.size)}`
  } else if (totals.failed) {
    status = t("uploads.someFailed", { defaultValue: "{{done}} uploaded, {{failed}} failed", done: totals.done, failed: totals.failed })
  } else if (totals.cancelled && !totals.done) {
    status = t("uploads.cancelled", { defaultValue: "Cancelled" })
  } else {
    status = t("uploads.done", { defaultValue: "{{count}} uploaded · {{size}}", count: totals.done, size: formatBytes(totals.size) })
  }

  return (
    <li className="flex flex-col gap-1.5 px-4 py-2.5">
      <div className="flex items-center gap-2.5">
        <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] text-foreground">{batch.label}</p>
          <p className={`truncate text-[11px] tabular-nums ${totals.failed && !totals.active ? "text-destructive" : "text-muted-foreground"}`}>{status}</p>
        </div>
        {totals.active ? (
          <>
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-brand-gold" aria-hidden="true" />
            <button
              type="button"
              onClick={batch.cancel}
              className="shrink-0 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label={t("uploads.cancel", { defaultValue: "Cancel upload" })}
              title={t("uploads.cancel", { defaultValue: "Cancel upload" })}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </>
        ) : (
          <>
            {totals.failed ? (
              <AlertCircle className="h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
            ) : totals.done ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600 dark:text-green-400" aria-hidden="true" />
            ) : null}
            {batch.retry && (
              <button
                type="button"
                onClick={() => {
                  batch.retry?.()
                  dismiss(batch.id)
                }}
                className="shrink-0 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label={t("uploads.retry", { defaultValue: "Retry failed files" })}
                title={t("uploads.retry", { defaultValue: "Retry failed files" })}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => dismiss(batch.id)}
              className="shrink-0 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label={t("uploads.dismiss", { defaultValue: "Dismiss" })}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </>
        )}
      </div>
      {totals.active && (
        <div
          role="progressbar"
          aria-label={batch.label}
          aria-valuenow={Math.round(pct)}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-1 w-full overflow-hidden rounded-full bg-muted"
        >
          <div className="h-full rounded-full bg-brand-gold transition-[width] duration-300" style={{ width: `${pct}%` }} />
        </div>
      )}
      {failures.length > 0 && !totals.active && (
        <div>
          <button type="button" onClick={() => setShowFailures((v) => !v)} className="text-[11px] text-destructive underline underline-offset-2">
            {showFailures ? t("uploads.hideFailures", { defaultValue: "Hide failed files" }) : t("uploads.showFailures", { defaultValue: "Show failed files" })}
          </button>
          {showFailures && (
            <ul className="mt-1 max-h-32 space-y-0.5 overflow-y-auto text-[11px] text-muted-foreground">
              {failures.map((row, i) => (
                <li key={`${row.name}-${i}`} className="break-words">
                  <span className="font-semibold text-foreground">{row.name}</span> — {row.error}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  )
}

/** Drive's bottom-right upload panel: one row per folder or set of files being uploaded, with
 * progress, time left, Cancel, and Retry for failed files. Mounted once in the protected layout,
 * so an upload keeps showing while the person moves around the app; warns before the tab closes
 * while anything is still uploading. */
export function UploadProgressPanel() {
  const { t } = useTranslation("common")
  const batches = useUploadsStore((s) => s.batches)
  const clearFinished = useUploadsStore((s) => s.clearFinished)
  const tourActive = useTourStore((s) => s.tourActive)
  const [collapsed, setCollapsed] = useState(false)
  const active = batches.filter((b) => b.cancel)
  // Re-render every second while uploading, so time left keeps moving between progress events.
  const [, setTick] = useState(0)
  useEffect(() => {
    if (!active.length) return
    const timer = setInterval(() => setTick((n) => n + 1), 1000)
    return () => clearInterval(timer)
  }, [active.length])

  useEffect(() => {
    if (!active.length) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ""
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [active.length])

  // A tour on screen has the page to itself: the panel steps aside, and comes back with the same
  // uploads once it ends. Still mounted, so the progress ticks, the warning before the tab closes
  // and the open/collapsed state carry on underneath.
  if (!batches.length || tourActive) return null

  const fileCount = active.reduce((n, b) => n + batchTotals(b).count, 0)
  const title = active.length
    ? t("uploads.uploadingCount", { defaultValue: "Uploading {{count}} items", count: fileCount })
    : t("uploads.complete", { defaultValue: "Uploads complete" })

  return (
    <section
      aria-label={t("uploads.panel", { defaultValue: "Uploads" })}
      className="fixed right-4 bottom-4 z-50 w-[22rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-border bg-card shadow-2xl"
    >
      <header className="flex items-center gap-2 bg-muted/60 px-4 py-2.5">
        <p className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{title}</p>
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label={collapsed ? t("uploads.expand", { defaultValue: "Show uploads" }) : t("uploads.collapse", { defaultValue: "Hide uploads" })}
        >
          {collapsed ? <ChevronUp className="h-4 w-4" aria-hidden="true" /> : <ChevronDown className="h-4 w-4" aria-hidden="true" />}
        </button>
        {!active.length && (
          <button
            type="button"
            onClick={clearFinished}
            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label={t("uploads.close", { defaultValue: "Close" })}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </header>
      {!collapsed && (
        <ul className="max-h-80 divide-y divide-border overflow-y-auto">
          {[...batches].reverse().map((batch) => (
            <BatchRow key={batch.id} batch={batch} />
          ))}
        </ul>
      )}
    </section>
  )
}
