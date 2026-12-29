import { useMemo, useState, type ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { partyDesignationLabelKey } from "@/lib/cases/party-designations"
import { ArrowDown, ArrowUp, Plus } from "lucide-react"
import { Badge } from "@workspace/ui/components/badge"
import { cn } from "@workspace/ui/lib/utils"
import { Select, SelectContent, SelectItem, SelectTrigger } from "@workspace/ui/components/select"
import { useCreateRiskMutation, useUpdateRiskMutation, usePaneRegenerate } from "@/lib/terminal/mutations"
import { useCanContributeToCase } from "@/lib/cases/permissions"
import { useTerminalDisplayStore } from "@/lib/store/terminal-display.store"
import type { CaseSnapshot, SnapshotRisk } from "@/lib/terminal/types"
import {
  CASE_SUMMARY_SAMPLE,
  buildSummaryView,
  isSeriousFinding,
  relativeLabel,
  sampleSummaryView,
  type Kpi,
} from "@/lib/terminal/case-summary-view"
import {
  EmptyNote,
  MutationError,
  PanelBody,
  PanelRow,
  PanelRowList,
  SectionLabel,
  bodyTextClass,
  fieldClass,
  labelTextClass,
  primaryBtnClass,
  secondaryTextClass,
  RegenerateButton,
  PaneLoadingState,
  usePaneLoadingLabel,
} from "@/components/terminal/panel-kit"
import { BAND_BADGE, BAND_TONE, ConfidenceMeter, OutlookGauge, Sparkline } from "@/components/terminal/panels/summary-visuals"
import { dateLocale } from "@/lib/i18n/date-locale"
import { useQueryClient } from "@tanstack/react-query"
import { SharedEvidenceCard } from "@/components/client-requests/engagement-messages"
import { terminalKeys } from "@/lib/terminal/mutations"

const RISK_TIER: Record<SnapshotRisk["severity"], { label: string; tone: "danger" | "warning" | "success" }> = {
  FATAL: { label: "HIGH", tone: "danger" },
  MAJOR: { label: "HIGH", tone: "danger" },
  UNVERIFIED: { label: "MEDIUM", tone: "warning" },
  DEADLINE: { label: "MEDIUM", tone: "warning" },
  MISSING_EVIDENCE: { label: "LOW", tone: "success" },
}

type Tier = "HIGH" | "MEDIUM" | "LOW"
// Same pill as the outlook badge (border included); one fixed-width column so risk and finding
// titles line up whether or not the row has a select chevron.
const TIER_BADGE = "border border-current/40"
const TIER_COL = "flex h-5 w-24 shrink-0 items-center"
const TIER_SEVERITY: Record<Tier, SnapshotRisk["severity"]> = { HIGH: "MAJOR", MEDIUM: "UNVERIFIED", LOW: "MISSING_EVIDENCE" }

/** A risk row whose title (click to edit; Enter/blur saves, Escape cancels) and High/Medium/Low
 * tier (a select) are editable. Picking the tier it's already in keeps its exact severity. */
function RiskRow({
  caseId,
  risk,
  onSampleEdit,
  readOnly,
}: {
  caseId: string
  risk: SnapshotRisk
  onSampleEdit?: (patch: Partial<SnapshotRisk>) => void
  /** A view-only person on a confidential case: the tier and title show, but don't edit. */
  readOnly?: boolean
}) {
  const { t } = useTranslation("terminal")
  const update = useUpdateRiskMutation(caseId)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState("")
  const pending = update.isPending ? update.variables : undefined
  const title = pending?.title ?? risk.title
  const tier = RISK_TIER[pending?.severity ?? risk.severity]

  const save = (patch: { title?: string; severity?: SnapshotRisk["severity"] }) =>
    onSampleEdit ? onSampleEdit(patch) : update.mutate({ riskId: risk.id, ...patch })

  const commit = () => {
    const trimmed = draft.trim()
    setEditing(false)
    if (trimmed && trimmed !== risk.title) save({ title: trimmed })
  }

  if (readOnly) {
    return (
      <PanelRow className="flex-wrap items-start px-0 py-1.5">
        <span className={TIER_COL}>
          <Badge tone={tier.tone} shape="pill" className={TIER_BADGE}>
            {t(`tier_${tier.label}`)}
          </Badge>
        </span>
        <span className="min-w-0 flex-1 text-[13px] leading-5 text-foreground">{title}</span>
        {risk.confidence ? <ConfidenceMeter level={risk.confidence} label={t(`confidence_${risk.confidence}`)} /> : null}
      </PanelRow>
    )
  }

  return (
    <PanelRow className="flex-wrap items-start px-0 py-1.5">
      <Select
        value={tier.label}
        onValueChange={(next) => {
          if (next !== RISK_TIER[risk.severity].label) save({ severity: TIER_SEVERITY[next as Tier] })
        }}
      >
        <SelectTrigger aria-label={t("issueSeverity")} className={cn(TIER_COL, "w-24 justify-start gap-1 rounded-full border-0 bg-transparent p-0 hover:opacity-80 focus-visible:ring-2 focus-visible:ring-brand-gold/40")}>
          <Badge tone={tier.tone} shape="pill" className={TIER_BADGE}>
            {t(`tier_${tier.label}`)}
          </Badge>
        </SelectTrigger>
        <SelectContent className="w-auto min-w-28">
          {(["HIGH", "MEDIUM", "LOW"] as const).map((value) => (
            <SelectItem key={value} value={value}>
              {t(`tier_${value}`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {editing ? (
        <input
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onFocus={(e) => e.currentTarget.select()}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur()
            else if (e.key === "Escape") setEditing(false)
          }}
          aria-label={t("edit")}
          className={`min-w-0 flex-1 ${fieldClass}`}
        />
      ) : (
        <button
          type="button"
          onClick={() => {
            setDraft(risk.title)
            setEditing(true)
          }}
          title={t("edit")}
          className={cn(
            "min-w-0 flex-1 cursor-text rounded text-left text-[13px] leading-5 text-foreground hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-brand-gold/40 focus-visible:outline-none",
            update.isPending && "opacity-60",
          )}
        >
          {title}
        </button>
      )}
      {risk.confidence ? <ConfidenceMeter level={risk.confidence} label={t(`confidence_${risk.confidence}`)} /> : null}
      {update.isError ? (
        <div className="basis-full pl-[6.5rem]">
          <MutationError show />
        </div>
      ) : null}
    </PanelRow>
  )
}

function KpiTile({
  label,
  value,
  unit,
  kpi,
  upIsGood,
  foot,
  footUrgent,
}: {
  label: string
  value: ReactNode
  unit?: string
  kpi?: Kpi | null
  upIsGood?: boolean
  foot?: ReactNode
  footUrgent?: boolean
}) {
  const { t } = useTranslation("terminal")
  const delta = kpi?.delta ?? null
  const good = delta !== null && delta !== 0 && delta > 0 === !!upIsGood
  const trendTone = delta === null || delta === 0 ? "text-muted-foreground" : good ? "text-ok" : "text-danger"
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-2xl border border-border p-3">
      <p className={labelTextClass}>{label}</p>
      <div className="flex flex-wrap items-end justify-between gap-x-2 gap-y-1">
        <p className="flex min-w-0 items-baseline gap-1 text-foreground">
          <span className="text-2xl leading-none font-semibold tabular-nums">{value}</span>
          {unit ? <span className="text-xs text-muted-foreground">{unit}</span> : null}
        </p>
        {kpi ? <Sparkline points={kpi.trend} className={trendTone} /> : null}
      </div>
      {delta !== null ? (
        <p className={cn("inline-flex items-center gap-1 text-[11px]", trendTone)}>
          {delta === 0 ? null : delta > 0 ? <ArrowUp className="size-3" aria-hidden="true" /> : <ArrowDown className="size-3" aria-hidden="true" />}
          <span className="tabular-nums">{delta > 0 ? `+${delta}` : delta}</span> {t("thisWeek")}
        </p>
      ) : foot ? (
        <p className={cn("text-[11px]", footUrgent ? "text-danger" : "text-muted-foreground")}>{foot}</p>
      ) : null}
    </div>
  )
}

export function CommandPanel({
  snapshot,
  caseId,
}: {
  snapshot: CaseSnapshot
  caseId: string
}) {
  const { t, i18n } = useTranslation("terminal")
  const dense = useTerminalDisplayStore((state) => state.highDensity)
  const createRisk = useCreateRiskMutation(caseId)
  // A view-only person on a confidential case reads the key issues but can't add or edit them.
  const viewOnly = !useCanContributeToCase(caseId)
  // The outlook's own Regenerate (the case analysis also rewrites it, after the findings).
  const regen = usePaneRegenerate(caseId, "outlook")
  const loadingLabel = usePaneLoadingLabel(regen)
  const [title, setTitle] = useState("")
  const [adding, setAdding] = useState(false)
  // Sample mode only: risks added in the preview stay local so the fake case never writes to a real one.
  const [localRisks, setLocalRisks] = useState<SnapshotRisk[]>([])
  const view = useMemo(() => (CASE_SUMMARY_SAMPLE ? sampleSummaryView() : buildSummaryView(snapshot)), [snapshot])
  // Sample mode only: edits to the fake risks stay local too.
  const [sampleEdits, setSampleEdits] = useState<Record<string, Partial<SnapshotRisk>>>({})
  const risks = [...view.risks, ...localRisks].map((r) => ({ ...r, ...sampleEdits[r.id] }))
  const { outlook, deadline } = view
  const queryClient = useQueryClient()

  const overdue = deadline ? deadline.days < 0 : false
  const dueLabel = deadline
    ? new Date(deadline.dueISO).toLocaleDateString(dateLocale(), { day: "numeric", month: "short" })
    : null

  return (
    <PanelBody gap="4">
      <div className={cn("@container flex flex-col", dense ? "gap-2.5" : "gap-4")}>
        <div className="flex items-center justify-between gap-2">
          {CASE_SUMMARY_SAMPLE ? <Badge tone="caution">{t("sampleData")}</Badge> : <span />}
          <RegenerateButton regen={regen} />
        </div>
      {loadingLabel ? (
        <PaneLoadingState>{loadingLabel}</PaneLoadingState>
      ) : (
        <>

        <section className="rounded-2xl border border-border p-3 @3xs:p-4">
          {outlook ? (
            <div className="grid items-center gap-x-6 gap-y-3 @md:grid-cols-[auto_1fr]">
              <div className="flex min-w-0 flex-col items-center gap-1">
                <OutlookGauge
                  band={outlook.band}
                  label={`${t(`band_${outlook.band}`)}, ${t(`confidence_${outlook.confidence}`)}`}
                  // Full size beside the history once there's room; shrinks with a narrow pane instead of overflowing it.
                  className="w-full max-w-40 @md:w-40"
                />
                <div className="flex w-full max-w-40 justify-between gap-2 font-mono @md:w-40 text-[9px] tracking-[1px] text-muted-foreground uppercase">
                  <span>{t("band_UNFAVORABLE")}</span>
                  <span>{t("band_FAVORABLE")}</span>
                </div>
                <p className="mt-1 inline-flex items-center gap-2 text-[15px] leading-tight font-semibold text-foreground">
                  <ConfidenceMeter level={outlook.confidence} label={t(`confidence_${outlook.confidence}`)} />
                  {t(`confidence_${outlook.confidence}`)}
                </p>
              </div>
              <div className="flex min-w-0 flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className={labelTextClass}>{t("outlook")}</p>
                  <Badge tone={BAND_BADGE[outlook.band]} shape="pill" className="border border-current/40">
                    {t(`band_${outlook.band}`)}
                  </Badge>
                </div>
                {view.outlookHistory.length > 0 ? (
                  <ul className="divide-y divide-border">
                    {view.outlookHistory.map((h, i) => (
                      <li key={h.createdAt} className="flex items-baseline justify-between gap-3 py-1.5 text-[13px]">
                        <span className="text-muted-foreground">
                          {i === 0 ? t("previousReview") : relativeLabel(h.createdAt, i18n.language)}
                        </span>
                        <span className={cn("font-semibold", BAND_TONE[h.band])}>{t(`band_${h.band}`)}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
              <p className={cn("@md:col-span-2", secondaryTextClass)}>{outlook.rationale}</p>
              {outlook.sharedEvidence?.filter(source => outlook.drivers.some(driver => driver.sourceDocId === source.sourceId)).map(source => (
                <SharedEvidenceCard key={source.sourceId} requestId={source.requestId} locale={dateLocale()}
                  attachment={{
                    ...source, sharedBy: null, availability: "available",
                    actions: /^(application\/pdf|image\/(png|jpeg|webp|gif)|text\/plain)$/i.test(source.contentType)
                      ? ["open", "download"] : ["download"],
                  }}
                  onUnavailable={() => void queryClient.invalidateQueries({ queryKey: terminalKeys.snapshot(caseId) })} />
              ))}
              <p className="text-[11px] text-muted-foreground @md:col-span-2">{t("outlookDisclaimer")}</p>
            </div>
          ) : (
            <div>
              <SectionLabel>{t("outlook")}</SectionLabel>
              <p className={bodyTextClass}>{t("outlookEmpty")}</p>
              <p className={secondaryTextClass}>{t("outlookEmptyHint")}</p>
            </div>
          )}
        </section>

        <div className="grid grid-cols-1 gap-2 @3xs:grid-cols-2 @xl:grid-cols-4">
          {view.health ? (
            <KpiTile label={t("kpiHealth")} value={view.health.value} unit="/100" kpi={view.health} upIsGood />
          ) : null}
          <KpiTile
            label={t("kpiDeadline")}
            value={deadline ? Math.abs(deadline.days) : "-"}
            unit={deadline ? `${t("dayCount", { count: Math.abs(deadline.days) })}${overdue ? ` ${t("overdue")}` : ""}` : undefined}
            foot={
              deadline
                ? `${dueLabel}${deadline.confirmed === null ? "" : ` · ${t(deadline.confirmed ? "confirmed" : "unconfirmed")}`}`
                : t("noDeadline")
            }
            footUrgent={!!deadline && deadline.days <= 3}
          />
          <KpiTile label={t("kpiOpenIssues")} value={view.openIssues.value} unit={t("unitOpen")} kpi={view.openIssues} />
          <KpiTile label={t("kpiEvidence")} value={view.evidence.value} unit={t("unitDocs")} kpi={view.evidence} upIsGood />
        </div>

        {view.parties.length > 0 ? (
          <div className="grid grid-cols-1 gap-2 @md:grid-cols-2">
            {view.parties.map((party) => (
              <div key={party.id} className="rounded-2xl border border-border p-3">
                {party.designation ? (
                  <p className={labelTextClass}>
                    {partyDesignationLabelKey(party.designation)
                      ? t(partyDesignationLabelKey(party.designation) as string, { ns: "create-case" })
                      : party.designation}
                  </p>
                ) : null}
                <p className="mt-1 text-[13px] leading-snug font-semibold text-foreground">{party.name}</p>
                {party.descriptor ? <p className={cn("mt-0.5", secondaryTextClass)}>{party.descriptor}</p> : null}
              </div>
            ))}
          </div>
        ) : null}

        {view.claims || view.posture ? (
          <div className="grid gap-x-6 gap-y-3 @md:grid-cols-2">
            {view.claims ? (
              <div>
                <SectionLabel>{t("claims")}</SectionLabel>
                <p className="text-[13px] leading-snug text-foreground">{view.claims}</p>
              </div>
            ) : null}
            {view.posture ? (
              <div>
                <SectionLabel>{t("posture")}</SectionLabel>
                <p className="text-[13px] leading-snug text-foreground">{view.posture}</p>
              </div>
            ) : null}
          </div>
        ) : null}

        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2">
            <p className={labelTextClass}>
              {t("keyIssues")} · {risks.length + view.findings.length}
            </p>
            {!viewOnly && (
              <button
                type="button"
                onClick={() => setAdding((v) => !v)}
                aria-expanded={adding}
                className="inline-flex items-center gap-1 rounded text-[10px] font-semibold tracking-[1px] text-brand-gold uppercase transition-colors hover:text-brand-gold/80 focus-visible:ring-2 focus-visible:ring-brand-gold/40 focus-visible:outline-none"
              >
                <Plus className="size-3" aria-hidden="true" />
                {t("add")}
              </button>
            )}
          </div>
          <PanelRowList bare empty={<EmptyNote>{t("noKeyIssues")}</EmptyNote>}>
            {risks.map((risk) => (
              <RiskRow
                key={risk.id}
                caseId={caseId}
                risk={risk}
                readOnly={viewOnly}
                onSampleEdit={
                  CASE_SUMMARY_SAMPLE ? (patch) => setSampleEdits((prev) => ({ ...prev, [risk.id]: { ...prev[risk.id], ...patch } })) : undefined
                }
              />
            ))}
            {view.findings.map((finding) => {
              const serious = isSeriousFinding(finding)
              return (
                <PanelRow key={finding.id} className="items-start px-0 py-1.5">
                  <span className={TIER_COL}>
                    <Badge tone={serious ? "danger" : "warning"} shape="pill" className={TIER_BADGE}>
                      {t(serious ? "tier_HIGH" : "tier_MEDIUM")}
                    </Badge>
                  </span>
                  <span className="min-w-0 flex-1 text-[13px] leading-5 text-foreground">{finding.label}</span>
                  <span className="shrink-0 text-[11px] text-muted-foreground">{t(`findingCategory.${finding.category}`)}</span>
                </PanelRow>
              )
            })}
          </PanelRowList>
          {adding && !viewOnly ? (
            <form
              className="mt-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                const value = title.trim()
                if (!value) return
                if (CASE_SUMMARY_SAMPLE) {
                  setLocalRisks((prev) => [
                    ...prev,
                    { id: `local-${prev.length}`, title: value, description: null, severity: "MAJOR", status: "OPEN", pageNumber: null },
                  ])
                } else {
                  createRisk.mutate({ title: value, severity: "MAJOR" })
                }
                setTitle("")
              }}
            >
              <input
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t("addRisk")}
                aria-label={t("addRisk")}
                className={`flex-1 ${fieldClass}`}
              />
              <button type="submit" disabled={createRisk.isPending} className={primaryBtnClass}>
                {t("add")}
              </button>
            </form>
          ) : null}
          <MutationError show={createRisk.isError} />
        </div>
        </>
      )}
      </div>
    </PanelBody>
  )
}
