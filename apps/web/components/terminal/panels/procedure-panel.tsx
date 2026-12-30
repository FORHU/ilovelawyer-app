import { useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { DocumentLink } from "@/components/shared/document-viewer"
import { FileText, Link2 } from "lucide-react"
import { daysUntil } from "@/lib/terminal/damages-format"
import { resolveStrategySource } from "@/lib/terminal/strategy-source"
import gsap from "gsap"
import { useGSAP } from "@gsap/react"
import { Badge } from "@workspace/ui/components/badge"
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion"
import {
  useConfirmDeadlineMutation,
  useCreateDeadlineMutation,
  useCreateProcedureItemMutation,
  useProcedureRulesQuery,
  useRecomputeDeadlineMutation,
  useRecomputeStaleDeadlinesMutation,
  useUpdateProcedureItemMutation,
  usePaneRegenerate,
} from "@/lib/terminal/mutations"
import { useCanContributeToCase } from "@/lib/cases/permissions"
import type { CaseSnapshot } from "@/lib/terminal/types"
import { useAuthStore } from "@/lib/store/auth.store"
import { getStatus } from "@/config/tenant-codes/capabilities"
import {
  EmptyNote,
  MutationError,
  PanelBody,
  PanelRow,
  PanelRowList,
  SectionLabel,
  fieldClass,
  formatDate,
  primaryBtnClass,
  RegenerateButton,
  PaneLoadingState,
  usePaneLoadingLabel,
} from "@/components/terminal/panel-kit"
import { dateLocale } from "@/lib/i18n/date-locale"

type RiskLevel = "HIGH" | "MEDIUM" | "LOW"

const EMPTY_METER = {
  score: 0,
  level: "LOW" as const,
  drivers: [] as { code: string; count: number }[],
}

const RISK_DRIVER_KEYS: Record<string, string> = {
  fatal: "riskDriverFatal",
  major: "riskDriverMajor",
  missingEvidence: "riskDriverMissingEvidence",
  contradictions: "riskDriverContradictions",
  amountMismatches: "riskDriverAmountMismatches",
  overdueDeadlines: "riskDriverOverdue",
  upcomingDeadlines: "riskDriverUpcoming",
  failedDocuments: "riskDriverFailedDocs",
  invalidCitations: "riskDriverInvalidCitations",
  unverifiedEvidence: "riskDriverUnverifiedEvidence",
  openWeaknesses: "riskDriverOpenWeaknesses",
  openLegalIssues: "riskDriverOpenLegalIssues",
}

function RiskMeter({
  label,
  score,
  level,
  drivers,
}: {
  label: string
  score: number
  level: RiskLevel
  drivers: { code: string; count: number }[]
}) {
  const { t } = useTranslation("terminal")
  const width = Math.max(8, Math.min(100, score))
  const barColor =
    level === "HIGH"
      ? "bg-danger"
      : level === "MEDIUM"
        ? "bg-riskmed"
        : "bg-ok"
  const badgeTone = level === "HIGH" ? "danger" : level === "MEDIUM" ? "warning" : "success"
  const driverText = drivers
    .map((driver) => {
      const key = RISK_DRIVER_KEYS[driver.code]
      return key ? t(key, { n: driver.count }) : ""
    })
    .filter(Boolean)
    .join(" · ")

  const barRef = useRef<HTMLDivElement>(null)
  const reducedMotion = usePrefersReducedMotion()
  const mountedRef = useRef(false)
  // Tweens the bar to its new width on a score change instead of snapping — skipped on first
  // mount (nothing to animate from) and under reduced motion.
  useGSAP(
    () => {
      const bar = barRef.current
      if (!bar) return
      if (!mountedRef.current || reducedMotion) {
        mountedRef.current = true
        bar.style.width = `${width}%`
        return
      }
      gsap.to(bar, { width: `${width}%`, duration: 0.35, ease: "power2.out" })
    },
    { dependencies: [width, reducedMotion] },
  )

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10px] font-semibold tracking-[1.2px] text-muted-foreground uppercase">
          {label}
        </span>
        <Badge tone={badgeTone}>
          {t(`tier_${level}`)} · {score}
        </Badge>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div ref={barRef} className={`h-full rounded-full ${barColor}`} />
      </div>
      {driverText ? (
        <p className="text-[11px] leading-4 text-muted-foreground">
          {driverText}
        </p>
      ) : null}
    </div>
  )
}

export function ProcedurePanel({
  snapshot,
  caseId,
}: {
  snapshot: CaseSnapshot
  caseId: string
}) {
  const { t } = useTranslation("terminal")
  const tenantCode = useAuthStore((s) => s.organization?.tenantCode)
  const deadlinesProvisional =
    getStatus(tenantCode, "deadlines") === "available-provisional"
  // No deadline engine for this site yet (KR): the API has no rules to offer, so the calculator
  // would only be an empty dropdown. Say it's coming instead.
  const deadlinesComingSoon = getStatus(tenantCode, "deadlines") === "coming-soon"
  const rules = useProcedureRulesQuery()
  const createDeadline = useCreateDeadlineMutation(caseId)
  const confirmDeadline = useConfirmDeadlineMutation(caseId)
  const recomputeDeadline = useRecomputeDeadlineMutation(caseId)
  const createItem = useCreateProcedureItemMutation(caseId)
  const updateItem = useUpdateProcedureItemMutation(caseId)
  const recomputeStale = useRecomputeStaleDeadlinesMutation(caseId)
  // A view-only person on a confidential case reads the plan, to-dos and deadlines but can't change them.
  const viewOnly = !useCanContributeToCase(caseId)
  // The case analysis rewrites the plan, to-dos and key dates whenever the documents change; the
  // pane's own Regenerate redoes the same pass on demand (and so updates the timeline too).
  const regen = usePaneRegenerate(caseId, "strategy")
  const loadingLabel = usePaneLoadingLabel(regen)
  const [showCompleted, setShowCompleted] = useState(false)
  const [ruleCode, setRuleCode] = useState("")
  const [triggerDate, setTriggerDate] = useState("")
  const [sourceTimelineEventId, setSourceTimelineEventId] = useState("")
  const [todoLabel, setTodoLabel] = useState("")

  const timelineEventOptions = snapshot.timeline.filter(
    (event) => event.occurredOn
  )

  const items = snapshot.procedure.items
  const approachItems = items.filter(
    (item) => item.kind.toUpperCase() === "STRATEGY"
  )
  const todoItems = items.filter(
    (item) => item.kind.toUpperCase() !== "STRATEGY"
  )
  // A real case has as many to-dos as its documents call for, so the list is never truncated:
  // open ones stay up top and ticked ones fold away rather than crowding out what's left to do.
  const openTodos = todoItems.filter((item) => !item.done)
  const doneTodos = todoItems.filter((item) => item.done)
  const staleDeadlineIds = snapshot.staleness
    .filter((s) => s.nodeType === "PROCEDURAL_DEADLINE")
    .map((s) => s.refId)
    .filter((id) => snapshot.procedure.deadlines.some((d) => d.id === id))
  const recomputeFailures = recomputeStale.data?.failed.length ?? 0

  // Like a timeline row's source: the item's source resolves to a case document by id, and the
  // "Source:" line opens it in the document viewer (a scene gap at the scene's page and quote).
  const sourceLine = (item: (typeof items)[number]) => {
    if (!item.sourceLabel) return null
    const doc = resolveStrategySource(item, snapshot.documents, snapshot.reconstruction?.scenes)
    // A scene gap's sourceLabel is the scene's time or place; other linked kinds name a pane entry.
    const text =
      item.sourceKind === "SCENE"
        ? t("sceneGapSource", { scene: item.sourceLabel })
        : t("groundedIn", { doc: !item.sourceKind && doc ? doc.name : item.sourceLabel })
    return (
      <span className="mt-0.5 flex items-center gap-1 text-[10px] text-muted-foreground">
        {item.sourceKind ? (
          <Link2 className="h-3 w-3 shrink-0" aria-hidden="true" />
        ) : (
          <FileText className="h-3 w-3 shrink-0" aria-hidden="true" />
        )}
        <span className="truncate" title={doc && item.sourceKind === "SCENE" ? `${text} · ${doc.name}` : text}>
          {doc ? (
            <DocumentLink docId={doc.docId} name={doc.name} page={doc.page} quote={doc.quote}>
              {text}
            </DocumentLink>
          ) : (
            text
          )}
        </span>
      </span>
    )
  }

  // Only the checkbox and the to-do's own text toggle it: the source line below is a link to the
  // document, and a click on it (or on its plain text, when nothing matched) must never tick it.
  const renderTodo = (item: (typeof todoItems)[number]) => (
    <li key={item.id} className="flex items-start gap-2.5">
      <input
        id={`todo-${item.id}`}
        type="checkbox"
        checked={item.done}
        onChange={() => updateItem.mutate({ id: item.id, done: !item.done })}
        disabled={viewOnly}
        title={viewOnly ? t("viewOnlyConfidential") : undefined}
        className={`mt-0.5 h-3.5 w-3.5 rounded border-border bg-muted accent-brand-gold ${viewOnly ? "cursor-default" : "cursor-pointer"}`}
      />
      <span className="min-w-0 flex-1">
        <label
          htmlFor={`todo-${item.id}`}
          className={`block text-[13px] leading-5 ${viewOnly ? "cursor-default" : "cursor-pointer"} ${item.done ? "text-muted-foreground line-through" : "text-foreground"}`}
        >
          {item.label}
        </label>
        {sourceLine(item)}
        {/* A to-do sent from a Damages & Remedies entry carries its deadline. */}
        {item.dueDate && (
          <span
            className={`mt-0.5 block text-[10px] tabular-nums ${!item.done && daysUntil(item.dueDate) < 0 ? "text-danger" : "text-muted-foreground"}`}
          >
            {t(!item.done && daysUntil(item.dueDate) < 0 ? "todoOverdue" : "todoDue", {
              date: new Date(item.dueDate).toLocaleDateString(dateLocale(), { timeZone: "UTC" }),
            })}
          </span>
        )}
        {/* Ticked by its source (a weakness closed, an entry awarded…), not by a person. */}
        {item.done && item.autoClosedReason && (
          <span className="mt-0.5 block text-[10px] text-ok">
            {t("todoAutoClosed", { reason: t(`todoAutoClosedReason.${item.autoClosedReason}`) })}
          </span>
        )}
      </span>
    </li>
  )
  const fallbackApproach = snapshot.risks.slice(0, 3).map((risk) => risk.title)
  const overall = snapshot.riskAnalysis?.overall ?? EMPTY_METER
  const liability = snapshot.riskAnalysis?.liability ?? EMPTY_METER

  return (
    <PanelBody gap="4">
      {/* While a run writes this pane, the centered loading state replaces its content. */}
      {loadingLabel ? (
        <div>
        <div className="flex items-start justify-between gap-3">
          <SectionLabel>{t("recommendedApproach")}</SectionLabel>
          <RegenerateButton regen={regen} hint={t("regenerateStrategyHint")} />
        </div>
          <PaneLoadingState>{loadingLabel}</PaneLoadingState>
        </div>
      ) : (
        <>
      <div>
        <div className="flex items-start justify-between gap-3">
          <SectionLabel>{t("recommendedApproach")}</SectionLabel>
          <RegenerateButton regen={regen} hint={t("regenerateStrategyHint")} />
        </div>
        {approachItems.length > 0 ? (
          <ul className="list-disc space-y-1.5 pl-4 text-[13px] leading-5 text-foreground">
            {approachItems.map((item) => (
              <li key={item.id}>
                {item.label}
                {(item.check?.verdict === "UNSUPPORTED" ||
                  item.check?.verdict === "CONTRADICTED") && (
                  <Badge
                    tone={item.check.verdict === "CONTRADICTED" ? "danger" : "caution"}
                    shape="pill"
                    className="ml-2 align-middle"
                  >
                    {item.check.verdict === "CONTRADICTED"
                      ? t("approachContradicted")
                      : t("approachUnsupported")}
                  </Badge>
                )}
                {sourceLine(item)}
              </li>
            ))}
          </ul>
        ) : fallbackApproach.length > 0 ? (
          <ul className="list-disc space-y-1.5 pl-4 text-[13px] leading-5 text-foreground">
            {fallbackApproach.map((title) => (
              <li key={title}>{t("focusOn", { issue: title })}</li>
            ))}
          </ul>
        ) : (
          <EmptyNote>{t("noApproach")}</EmptyNote>
        )}
      </div>

      <div>
        <div className="flex items-baseline justify-between gap-2">
          <SectionLabel>{t("criticalTodos")}</SectionLabel>
          {todoItems.length > 0 && (
            <span className="text-[10px] text-muted-foreground">
              {t("todosProgress", { done: doneTodos.length, total: todoItems.length })}
            </span>
          )}
        </div>
        {todoItems.length === 0 ? (
          <EmptyNote>{t("noTodos")}</EmptyNote>
        ) : (
          <>
            <ul className="space-y-2">{openTodos.map(renderTodo)}</ul>
            {doneTodos.length > 0 && (
              <div className="mt-2">
                <button
                  type="button"
                  onClick={() => setShowCompleted((v) => !v)}
                  aria-expanded={showCompleted}
                  className="text-[10px] font-semibold tracking-[1px] text-muted-foreground uppercase hover:underline"
                >
                  {showCompleted
                    ? t("hideCompleted")
                    : t("showCompleted", { count: doneTodos.length })}
                </button>
                {showCompleted && (
                  <ul className="mt-2 space-y-2">{doneTodos.map(renderTodo)}</ul>
                )}
              </div>
            )}
          </>
        )}
        {!viewOnly && (
          <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              const value = todoLabel.trim()
              if (!value) return
              createItem.mutate({ kind: "TODO", label: value })
              setTodoLabel("")
            }}
          >
            <input
              value={todoLabel}
              onChange={(e) => setTodoLabel(e.target.value)}
              placeholder={t("addTodo")}
              aria-label={t("addTodo")}
              className={`flex-1 ${fieldClass}`}
            />
            <button
              type="submit"
              disabled={createItem.isPending}
              className={primaryBtnClass}
            >
              {t("add")}
            </button>
          </form>
        )}
        <MutationError show={createItem.isError || updateItem.isError} />
      </div>

      <div>
        <SectionLabel>{t("riskAnalysis")}</SectionLabel>
        <div className="space-y-3">
          <RiskMeter
            label={t("overallRisk")}
            score={overall.score}
            level={overall.level}
            drivers={overall.drivers}
          />
          <RiskMeter
            label={t("liabilityRisk")}
            score={liability.score}
            level={liability.level}
            drivers={liability.drivers}
          />
        </div>
      </div>

      <div>
        <div className="flex flex-wrap items-center gap-x-2">
          <SectionLabel>{t("deadlines")}</SectionLabel>
          {deadlinesProvisional && (
            <Badge tone="caution" shape="pill">
              {t("deadlinesProvisional")}
            </Badge>
          )}
        </div>
        {staleDeadlineIds.length > 1 && !viewOnly && (
          <button
            type="button"
            onClick={() => recomputeStale.mutate()}
            disabled={recomputeStale.isPending}
            className="mb-2 text-[10px] font-semibold tracking-[1px] text-brand-gold uppercase hover:underline disabled:opacity-50"
          >
            {t("recomputeAllStale", { count: staleDeadlineIds.length })}
          </button>
        )}
        {recomputeFailures > 0 && (
          <p className="mb-2 text-[11px] text-muted-foreground">
            {t("recomputeSome", { count: recomputeFailures })}
          </p>
        )}
        <PanelRowList empty={<EmptyNote>{deadlinesComingSoon ? t("deadlinesComingSoon") : t("computeDeadline")}</EmptyNote>}>
          {snapshot.procedure.deadlines.map((deadline) => {
              const confirms = (deadline.confirmations ?? []).filter(
                (c) => c.confirmed
              ).length
              const stale = snapshot.staleness.find(
                (s) =>
                  s.nodeType === "PROCEDURAL_DEADLINE" &&
                  s.refId === deadline.id
              )
              return (
                <PanelRow key={deadline.id} className="flex-col items-start gap-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[13px] font-medium">{deadline.label}</p>
                    {stale && (
                      <Badge tone="caution" shape="pill" title={stale.staleReason}>
                        {t("staleBadge")}
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    <span className="font-mono">
                      {formatDate(deadline.computedDueDate)}
                    </span>{" "}
                    · {confirms}/{snapshot.procedure.requiredConfirmations}{" "}
                    {t("confirmed")}
                  </p>
                  {!viewOnly && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <button
                        type="button"
                        onClick={() => confirmDeadline.mutate(deadline.id)}
                        disabled={confirmDeadline.isPending}
                        className="text-[10px] font-semibold tracking-[1px] text-brand-gold uppercase hover:underline disabled:opacity-50"
                      >
                        {t("confirmDeadline")}
                      </button>
                      {stale && (
                        <button
                          type="button"
                          onClick={() => recomputeDeadline.mutate(deadline.id)}
                          disabled={recomputeDeadline.isPending}
                          className="text-[10px] font-semibold tracking-[1px] text-brand-gold uppercase hover:underline disabled:opacity-50"
                        >
                          {t("recomputeDeadline")}
                        </button>
                      )}
                    </div>
                  )}
                </PanelRow>
              )
          })}
        </PanelRowList>
        {!viewOnly && !deadlinesComingSoon && (
          <form
            className="mt-3 flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (!ruleCode || !triggerDate) return
              createDeadline.mutate({
                ruleCode,
                triggerDate,
                sourceTimelineEventId: sourceTimelineEventId || undefined,
              })
            }}
          >
            <select
              value={ruleCode}
              onChange={(e) => setRuleCode(e.target.value)}
              aria-label={t("computeDeadline")}
              className={fieldClass}
            >
              <option value="">{t("computeDeadline")}</option>
              {(rules.data ?? []).map((rule) => (
                <option key={rule.code} value={rule.code}>
                  {rule.label}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={triggerDate}
              onChange={(e) => setTriggerDate(e.target.value)}
              aria-label={t("triggerDate")}
              className={fieldClass}
            />
            <select
              value={sourceTimelineEventId}
              onChange={(e) => setSourceTimelineEventId(e.target.value)}
              aria-label={t("linkToTimelineEvent")}
              className={fieldClass}
            >
              <option value="">{t("noTimelineLink")}</option>
              {timelineEventOptions.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.title}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-muted-foreground">
              {t("linkToTimelineEvent")}
            </p>
            <button
              type="submit"
              disabled={createDeadline.isPending}
              className={`${primaryBtnClass} self-start`}
            >
              {t("computeDeadline")}
            </button>
          </form>
        )}
        <MutationError show={confirmDeadline.isError || recomputeDeadline.isError || recomputeStale.isError || createDeadline.isError} />
      </div>
        </>
      )}
    </PanelBody>
  )
}
