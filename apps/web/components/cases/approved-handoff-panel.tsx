"use client"

import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"
import { DocumentLink } from "@/components/shared/document-viewer"
import type { ApprovedHandoff, HandoffSource } from "@/lib/cases/approved-handoff"
import { useCanEditCase } from "@/lib/cases/permissions"
import { apiFetch } from "@/lib/fetch"
import { useDateLocale } from "@/lib/i18n/date-locale"
import { caseKeys } from "@/lib/query-keys"
import { activeWorkspaceId, useAuthStore } from "@/lib/store/auth.store"

interface SourceProps {
  source: HandoffSource
  label: string
  onRetry?: (id: string) => void
  retrying: string | null
  failed: string | null
}

function Source({ source, label, onRetry, retrying, failed }: SourceProps) {
  const { t } = useTranslation("terminal")
  const available = source.status === "AVAILABLE" && !!source.documentId
  const recoverable = source.status === "PENDING" || source.status === "COPY_FAILED"
  return (
    <li className="min-w-0 py-1 text-sm break-words">
      {available ? <DocumentLink docId={source.documentId}>{label}</DocumentLink> : label}
      {!available && (
        <span className="block text-muted-foreground">{t(`handoff.status.${source.status}`)}</span>
      )}
      {source.heldBy && <p className="text-muted-foreground">{t("handoff.heldBy", { name: source.heldBy })}</p>}
      {source.note && (
        <p className="mt-1 whitespace-pre-wrap">
          <span className="font-medium">
            {t(source.noteDisposition === "EDITED" ? "handoff.editedNote" : source.noteBy === "AI" ? "handoff.aiNote" : "handoff.clientNote")}{" "}
          </span>
          {source.note}
        </p>
      )}
      {onRetry && recoverable && (
        <button
          type="button"
          className="mt-1 rounded-md border px-3 py-2 text-sm"
          disabled={!!retrying}
          onClick={() => onRetry(source.id)}
        >
          {t(retrying === source.id ? "handoff.retrying" : "handoff.retry", { name: label })}
        </button>
      )}
      {failed === source.id && (
        <p role="alert" className="text-sm text-destructive">
          {t("handoff.retryError")}
        </p>
      )}
    </li>
  )
}

export function ApprovedHandoffPanel({ caseId, className }: { caseId: string; className?: string }) {
  const tenant = useAuthStore((s) => s.organization?.tenantCode)
  const userId = useAuthStore((s) => s.user?.id)
  if (tenant !== "KR" || !userId) return null
  return <KoreanHandoff caseId={caseId} userId={userId} className={className} />
}

function KoreanHandoff({ caseId, userId, className }: { caseId: string; userId: string; className?: string }) {
  const { t } = useTranslation("terminal")
  const locale = useDateLocale()
  const workspace = useAuthStore(activeWorkspaceId)
  const canEdit = useCanEditCase(caseId)
  const cache = useQueryClient()
  const key = [...caseKeys.detail(caseId), "approved-handoff", userId, workspace] as const
  const path = `/api/my-cases/${encodeURIComponent(caseId)}/approved-handoff`
  const handoff = useQuery({ queryKey: key, queryFn: () => apiFetch<ApprovedHandoff | null>(path) })
  const retry = useMutation({
    mutationFn: (sourceId: string) =>
      apiFetch<ApprovedHandoff>(`${path}/retry`, { method: "POST", body: JSON.stringify({ sourceId }) }),
    onSuccess: async (data) => {
      cache.setQueryData(key, data)
      await cache.invalidateQueries({ queryKey: caseKeys.timeline(caseId) })
    },
  })
  const [showOther, setShowOther] = useState(false)
  if (handoff.isError)
    return (
      <p role="alert" className={className}>
        {t("handoff.loadError")}{" "}
        <button type="button" className="underline" onClick={() => void handoff.refetch()}>
          {t("landing.retry")}
        </button>
      </p>
    )
  if (!handoff.data) return null

  const { capturedAt, events, sources } = handoff.data
  const byId = new Map(sources.map((source) => [source.id, source]))
  const count = new Map<string, number>()
  for (const source of sources) count.set(source.label, (count.get(source.label) ?? 0) + 1)
  const labels = new Map(
    sources.map((source, index) => [
      source.id,
      count.get(source.label) === 1 ? source.label : `${source.label} · ${index + 1}`,
    ])
  )
  const linked = new Set(events.flatMap((event) => event.sourceIds))
  const other = sources.filter((source) => !linked.has(source.id))
  const sourceRow = (source: HandoffSource) => (
    <Source
      key={source.id}
      source={source}
      label={labels.get(source.id) || t("handoff.unnamed")}
      onRetry={canEdit ? retry.mutate : undefined}
      retrying={retry.isPending ? retry.variables : null}
      failed={retry.isError ? retry.variables : null}
    />
  )
  return (
    <section
      aria-label={t("handoff.title")}
      className={`min-w-0 space-y-4 rounded-lg border border-border p-4 ${className ?? ""}`}
    >
      <header>
        <h3 className="font-semibold">{t("handoff.title")}</h3>
        <time className="text-sm text-muted-foreground" dateTime={capturedAt}>
          {new Intl.DateTimeFormat(locale, { dateStyle: "long", timeStyle: "short" }).format(
            new Date(capturedAt)
          )}
        </time>
      </header>
      {events.length ? (
        <ol className="space-y-3">
          {events.map((event) => (
            <li key={event.id} className="min-w-0 border-s-2 border-border ps-3 break-words">
              <p className="text-xs text-muted-foreground">
                {[
                  event.datePrecision === "UNKNOWN" || !event.date
                    ? t("handoff.unknownDate")
                    : event.date.slice(0, { YEAR: 4, MONTH: 7, DAY: 10 }[event.datePrecision]),
                  event.approximate && t("handoff.approximate"),
                  event.disputed && t("handoff.disputed"),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <h4 className="text-sm font-semibold">{event.title}</h4>
              {event.explanation && <p className="text-sm whitespace-pre-wrap">{event.explanation}</p>}
              {!!event.people.length && (
                <p className="text-sm">{t("handoff.people", { names: event.people.join(", ") })}</p>
              )}
              {!!event.sourceIds.length && (
                <ul className="mt-1 divide-y divide-border">
                  {event.sourceIds.map((id) => {
                    const source = byId.get(id)
                    return source ? sourceRow(source) : <li key={id}>{t("handoff.status.MISSING")}</li>
                  })}
                </ul>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-muted-foreground">{t("handoff.noEvents")}</p>
      )}
      {!!other.length && (
        <details onToggle={(event) => setShowOther(event.currentTarget.open)}>
          <summary className="cursor-pointer text-sm font-medium">
            {t("handoff.other", { count: other.length })}
          </summary>
          {showOther && <ul className="divide-y divide-border">{other.map(sourceRow)}</ul>}
        </details>
      )}
    </section>
  )
}
