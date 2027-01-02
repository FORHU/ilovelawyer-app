import type { CaseChangeSummary } from "./change-summary"

export const PANEL_IDS = [
  "command",
  "evidence",
  "law",
  "dates",
  "chat",
  "mindMap",
  "redTeam",
  "procedure",
  "legalIssues",
  "weaknesses",
  "strengths",
  "attackStrategy",
  "defenseStrategy",
  "witnesses",
  "damages",
  "caseReconstruction",
  "audioOverview",
  "decisions",
  "theories",
  "trace",
] as const

export type PanelId = (typeof PANEL_IDS)[number]

/** Panes that belong together sit next to each other. Mirrors ilovelawyer-api's PANEL_GROUPS — keep both in sync. */
export const PANEL_GROUPS: readonly (readonly PanelId[])[] = [
  ["command", "evidence", "procedure", "witnesses", "damages"],
  ["law", "legalIssues", "decisions"],
  ["strengths", "weaknesses", "attackStrategy", "defenseStrategy", "redTeam", "theories"],
  ["chat", "mindMap", "caseReconstruction", "audioOverview", "trace"],
]

export const panelGroupOf = (id: PanelId): number => PANEL_GROUPS.findIndex((ids) => ids.includes(id))

/** Default terminal grid when a case has no saved layout (#818): Case Summary, Witnesses and
 * Evidence & Timeline on top, Legal Issues and Case Reconstruction below. Mirrors ilovelawyer-api's
 * DEFAULT_LAYOUT_POSITIONS — keep both in sync. Which panes these are is each PanelCatalogEntry's
 * defaultHidden; this only says where each one sits. */
export const DEFAULT_LAYOUT_POSITIONS: Partial<Record<PanelId, { columnIndex: number; order: number; height: number }>> = {
  command: { columnIndex: 0, order: 0, height: 0.5 },
  legalIssues: { columnIndex: 0, order: 1, height: 0.5 },
  witnesses: { columnIndex: 1, order: 0, height: 0.5 },
  caseReconstruction: { columnIndex: 1, order: 1, height: 0.5 },
  evidence: { columnIndex: 2, order: 0, height: 1 },
}

export type PresetValue = "PANE_1" | "PANE_2" | "PANE_4" | "PANE_6"
export const ARRANGEMENT_VALUES = ["free", "columns", "focus"] as const
export type ArrangementValue = (typeof ARRANGEMENT_VALUES)[number]

export interface PanelLayout {
  id: PanelId
  visible: boolean
  order: number
  width: number
  height: number
  x?: number
  y?: number
  /** Columns mode only: which column (0-based) this pane is stacked in. */
  columnIndex?: number
  /** Protects this pane's own slot: no move/resize in Free, no reassignment/replace in
   * Columns. Never disables a divider shared with a neighboring, unpinned pane — see
   * PaneHeaderActions' pin handling in legal-terminal.tsx. No-op in Focus mode. */
  pinned?: boolean
  /** Which screen this pane renders in. 0 or absent = primary (today's only behavior, and the
   * only thing Firefox/Safari ever see). 1-5 = a secondary canvas window, numbered left-to-right
   * by physical position and recomputed fresh each session — screens have no durable
   * cross-session identity. See canvas/[screenIndex]/page.tsx. */
  screen?: number
}

export interface WorkspaceLayout {
  preset: PresetValue
  /** Optional — absent on workspaces saved before arrangement modes existed, treated as "free". */
  arrangement?: ArrangementValue
  panels: PanelLayout[]
  /** Set by the API once a saved layout has had its one-time pane regroup. Round-trip it; never set it here. */
  layoutVersion?: number
  /** Columns mode: how many columns (2-4) and their widths as fractions summing to 1. */
  columnCount?: number
  columnWidths?: number[]
  /** Per-secondary-screen arrangement state, keyed by screen index (1-5). The top-level
   * arrangement/columnCount/columnWidths fields above are unchanged and
   * now implicitly mean "screen 0 (primary)'s settings" — zero migration for every workspace
   * saved before multi-screen shipped. Each screen runs its own independent arrangement mode,
   * not one grid stretched across windows. An absent index means "free, nothing assigned yet". */
  screenLayouts?: Record<number, {
    arrangement?: ArrangementValue
    columnCount?: number
    columnWidths?: number[]
  }>
}

export interface PanelCatalogEntry {
  id: PanelId
  label: string
  phase: string
  defaultHidden: boolean
  minSku: "SOLO" | "PROFESSIONAL" | "ENTERPRISE"
  description: string
  available: boolean
}

export interface TerminalCatalog {
  panels: PanelCatalogEntry[]
  presets: PresetValue[]
  defaultPreset: PresetValue
}

/** The Terminal's starting board for a case with no saved layout, or a view-only preview that
 * can't save one at all (#818): whichever catalog panels aren't defaultHidden, arranged by
 * DEFAULT_LAYOUT_POSITIONS. Every other panel is available from the Panel Library but hidden. */
export function buildDefaultLayout(catalog: TerminalCatalog): WorkspaceLayout {
  const visibleIds = new Set(catalog.panels.filter((p) => !p.defaultHidden && p.available).map((p) => p.id))
  const columnCount = Math.max(1, ...Array.from(visibleIds, (id) => (DEFAULT_LAYOUT_POSITIONS[id]?.columnIndex ?? 0) + 1))

  const panels: PanelLayout[] = catalog.panels.map((entry, index) => {
    if (!visibleIds.has(entry.id)) return { id: entry.id, visible: false, order: 100 + index, width: 0, height: 1 }
    const pos = DEFAULT_LAYOUT_POSITIONS[entry.id]
    return { id: entry.id, visible: true, order: pos?.order ?? index, width: 1 / columnCount, height: pos?.height ?? 1, columnIndex: pos?.columnIndex }
  })

  return {
    preset: catalog.defaultPreset,
    arrangement: "columns",
    panels,
    columnCount,
    columnWidths: Array.from({ length: columnCount }, () => 1 / columnCount),
  }
}

// A DB-persisted multi-screen preset row — see lib/terminal/screen-presets.ts's ScreenPresetDef,
// which wraps this into the shape the presets modal actually renders. `userId: null` is a system
// preset (seeded, global); otherwise it's the caller's own saved preset.
/** One screen of a multi-screen preset. `columns` (Columns screens only) says which pane goes in which column, left to right,
 * top to bottom, and overrides the default even spread; `panelIds` is always its flattened form (plus any pane folded in
 * later, which just auto-joins the emptiest column). */
export interface ScreenPresetScreen {
  arrangement: ArrangementValue
  panelIds: PanelId[]
  columns?: PanelId[][]
}

export interface ScreenPresetRow {
  id: string
  userId: string | null
  labelKey: string | null
  descriptionKey: string | null
  name: string
  description: string | null
  screenCount: number
  screens: ScreenPresetScreen[]
  createdAt: string
  updatedAt: string
}

export interface TerminalWorkspace {
  id: string
  userId: string
  // Null on any workspace saved before case-scoping existed — those are never returned by the
  // now case-scoped list query, so in practice every row this app ever reads back has one.
  caseId: string | null
  name: string
  preset: PresetValue
  layoutJson: WorkspaceLayout
  isLastUsed: boolean
  createdAt: string
  updatedAt: string
}

export interface SnapshotDocument {
  id: string
  name: string
  ragStatus: string | null
  documentType: string | null
  // Same field the Workspace document browser groups into "folders" from (DocumentFolderBrowser)
  // — null/empty means the document isn't in any folder there.
  category: string | null
  mimeType: string | null
  pageCount: number | null
  extractionMethod: string | null
  language: string | null
  createdAt: string
}

export interface SnapshotTimelineEvent {
  id: string
  title: string
  occurredOn: string | null
  description: string | null
  status: string
  source: "AI" | "LAWYER" | "CALENDAR"
  documentId: string | null
  pageNumber: number | null
}

export type ConfidenceLevel = "LOW" | "MEDIUM" | "HIGH"
export type OutlookBand =
  | "UNFAVORABLE"
  | "LEANS_UNFAVORABLE"
  | "UNCERTAIN"
  | "LEANS_FAVORABLE"
  | "FAVORABLE"

// LLM judgement of how the case is going, as a band + confidence, never a number. Null until the
// case's first refresh after the outlook feature shipped.
export interface CaseOutlook {
  band: OutlookBand
  confidence: ConfidenceLevel
  rationale: string
  drivers: { label: string; direction: "FOR" | "AGAINST"; sourceDocId?: string | null }[]
  createdAt: string
  sharedEvidence?: {
    sourceId: string
    shareId: string
    requestId: string
    filename: string
    contentType: string
    sharedAt: string
  }[]
}

// Weekly buckets, oldest first — matches ilovelawyer-api's WeeklyTrendPoint (swagger.ts) exactly:
// `total` is the running total as of that week, `added` is just that week's new items.
export interface TrendPoint {
  weekStart: string
  added: number
  total: number
}

export interface SnapshotRisk {
  id: string
  title: string
  description: string | null
  severity: "FATAL" | "MAJOR" | "UNVERIFIED" | "MISSING_EVIDENCE" | "DEADLINE"
  status: "OPEN" | "CONFIRMED" | "ACCEPTED"
  pageNumber: number | null
  /** Null for lawyer-added risks; only AI-generated risks carry a confidence. */
  confidence?: ConfidenceLevel | null
}

export interface SnapshotDate {
  id: string
  title: string
  dateTime: string
  type: string | null
  source: string
  status: string | null
}

export interface SnapshotContradiction {
  id: string
  kind: string
  leftExcerpt: string
  rightExcerpt: string
  factKey: string
  leftValue: string
  rightValue: string
  confidence: number
}

export type MissingEvidenceSeverity = "CRITICAL" | "MODERATE" | "MINOR"
export type MissingEvidenceStatus = "OPEN" | "RESOLVED" | "DISMISSED"

/** One thing the case's documents don't establish (ilovelawyer-api's CaseMissingEvidence). Unlike
 * a contradiction, this comes straight off the snapshot — the row carries its own triage status. */
export interface SnapshotMissingEvidence {
  id: string
  label: string
  /** What it would establish and why the case needs it. */
  detail: string | null
  /** The document, record or witness that would close the gap. */
  suggestedSource: string | null
  /** The claim this gap belongs to; null for a case-wide one. `claimLabel` is that claim's title,
   * resolved server-side (the app has no claims endpoint), and null once the claim is deleted. */
  claimId: string | null
  claimLabel: string | null
  severity: MissingEvidenceSeverity
  status: MissingEvidenceStatus
  resolutionNote: string | null
  createdAt: string
}

export type PrivilegeStatus = "NONE" | "ATTORNEY_CLIENT" | "WORK_PRODUCT"
export type HearsayCategory =
  | "DIRECT_EVIDENCE"
  | "BUSINESS_RECORD"
  | "PRESENT_SENSE_IMPRESSION"
  | "EXCITED_UTTERANCE"
  | "OTHER_EXCEPTION"
  | "NOT_APPLICABLE"

export interface SnapshotCustodyEvent {
  id: string
  custodianName: string
  action: string
  occurredAt: string
  notes: string | null
  createdAt: string
}

export interface SnapshotEvidenceMatrixItem {
  id: string
  caseId: string
  documentId: string
  authenticity: string
  admissibility: string
  probative: string
  originalFile: boolean
  needsVerify: boolean
  notes: string | null
  privilegeStatus: PrivilegeStatus
  hearsayCategory: HearsayCategory
  sponsoringWitnessId: string | null
  custodyEvents: SnapshotCustodyEvent[]
  createdAt: string
  updatedAt: string
}

export interface SnapshotCitation {
  id: string
  quotedText: string
  citedReference: string | null
  /** The source text the quote was checked against — prefilled when editing a citation. */
  officialText?: string | null
  /** Where officialText came from: pasted by the lawyer, or fetched from the cited authority and
   * narrowed to the passage the quote is about (ilovelawyer-api #364). Null on older citations. */
  officialTextSource?: "LAWYER" | "PH_LAW" | "UK_LEGISLATION" | "UK_JUDGMENT" | null
  /** Where in that authority: "s. 13", "para_37". */
  officialTextRef?: string | null
  /** What's wrong with relying on the cited UK Act section here (ilovelawyer-api #365) — advisory,
   * separate from `status`, which is only about whether the quote matches. */
  sourceWarnings?: ("NOT_IN_FORCE" | "OUTSIDE_EXTENT")[]
  status: "VALID" | "INVALID" | "UNVERIFIED" | "ADVERSE"
  notes: string | null
  /** Separate from `status` (does the quote match the source): does the cited authority itself
   * exist? Null means either no citedReference was given, or it didn't resolve — same engine
   * Citation Map uses (LawSvc.search for PH, the UK Legal MCP for UK). */
  resolvedAuthority: { lawId: string; title: string; jurisUrl: string } | null
  /** Page/paragraph reference, e.g. "p. 15" or "para. 4". Lawyer-entered, or auto-detected for a
   * resolved UK judgment by searching its actual text for the quote (never a guess). */
  pinpoint: string | null
  /** How quotedText relates to officialText. Null when there's no officialText to classify
   * against, or classification failed. */
  propositionType: "QUOTED" | "PARAPHRASED" | "INFERRED" | null
}

export type AuthorityKind = "STATUTE" | "CASE"
/** How the authority bears on the case. Not the same as SnapshotCitation.status, whose ADVERSE
 * means a quote contradicts its source; here ADVERSE means the authority hurts our side. */
export type AuthorityStance = "STATUTE" | "ON_POINT" | "ADVERSE"

export interface SnapshotAuthority {
  id: string
  kind: AuthorityKind
  stance: AuthorityStance
  title: string
  subtitle: string | null
  citation: string | null
  rationale: string | null
  /** The ground: a LEGAL_ISSUE finding on this case. */
  findingId: string | null
  source: "MANUAL" | "AI"
  /** Jev's second opinion on `stance` (0–1 confidence). Null when Jev was off or failed. Never
   * overwrites `stance`; the panel only offers it when it disagrees. */
  jevStance: AuthorityStance | null
  jevConfidence: number | null
  resolvedAuthority: { lawId: string; title: string; jurisUrl: string } | null
}

export interface SnapshotAuthoritySummary {
  statute: number
  onPoint: number
  adverse: number
  total: number
  groundsTotal: number
  /** Grounds with at least one statute or on-point authority. */
  groundsSupported: number
  /** Grounds with at least one adverse authority — may also be supported. */
  groundsContested: number
  /** Authorities not tied to any current ground; they support nothing in the coverage figure. */
  unlinked: number
  /** groundsSupported ÷ groundsTotal (0–1); null when the case has no grounds. */
  coverage: number | null
}

export interface SnapshotDeadlineConfirmation {
  id: string
  userId: string
  confirmed: boolean
  note: string | null
}

export interface SnapshotDeadline {
  id: string
  label: string
  ruleCode: string
  triggerDate: string
  computedDueDate: string
  ruleSource: string
  calculationNotes: string
  confirmations?: SnapshotDeadlineConfirmation[]
}

export interface SnapshotProcedureItem {
  id: string
  kind: string
  label: string
  done: boolean
  notes: string | null
  /** Which source document an AI-generated item is grounded in. Null for lawyer-entered items
   * and for AI items the model didn't attribute to a specific document. */
  sourceLabel: string | null
  /** Jev's verdict on a recommended-approach item against the case data. Absent/null for to-dos,
   * lawyer-entered items, and while USE_JEV_CASE_STRATEGY is off server-side. */
  check?: {
    verdict: "SUPPORTED" | "UNSUPPORTED" | "CONTRADICTED"
    confidence: number
    checkedAt: string
  } | null
  /** The item a to-do was sent over from ("To checklist"), so it can tick itself once that item
   * is fixed — see ilovelawyer-api utils/procedure-link.ts. Null on every other to-do; absent on
   * an API that predates it. */
  sourceKind?: ProcedureSourceKind | null
  sourceId?: string | null
  /** A witness need's key, for WITNESS_NEED only. */
  sourceKey?: string | null
  /** Set when the source ticked it, with why. */
  autoClosedAt?: string | null
  autoClosedReason?: ProcedureAutoCloseReason | null
  /** A to-do sent from a Damages & Remedies entry carries that entry's due date. */
  dueDate?: string | null
}

/** SCENE: raised by scene generation from a scene's unresolved gap — never sent from a panel. */
export type ProcedureSourceKind = "FINDING" | "DAMAGE" | "WITNESS_NEED" | "SCENE"
export type ProcedureAutoCloseReason =
  | "ISSUE_RESOLVED"
  | "WEAKNESS_CLOSED"
  | "ATTACK_READY"
  | "DEFENSE_ANSWERED"
  | "DAMAGE_DONE"
  // On to-dos closed before Damages & Remedies lost its certification status.
  | "DAMAGE_CERTIFIED"
  | "DAMAGE_EVIDENCE_IN"
  | "WITNESS_NEED_DONE"

export interface SnapshotAuditEvent {
  id: string
  action: string
  createdAt: string
  actorId?: string | null
}

export interface SnapshotStaleness {
  nodeType: "TIMELINE_EVENT" | "PROCEDURAL_DEADLINE"
  refId: string
  staleReason: string
  staleAt: string
}

/** The Case Strategy panel's own freshness: when its plan/to-dos/dates were last generated, and
 * how many case changes (documents, findings, evidence…) landed since. Absent on an API that
 * predates it. */
export interface SnapshotStrategyPanelStatus {
  lastGeneratedAt: string | null
  isStale: boolean
  changedSince: number
}

export interface SnapshotMindMapStatus {
  lastGeneratedAt: string | null
  isStale: boolean
}

/** The case's document-built map (ilovelawyer-api's CaseMindMapSvc). Stale = the READY document
 * set changed since it was built. */
export interface SnapshotCaseMindMapStatus {
  version: number
  generatedAt: string
  documentCount: number
  isStale: boolean
  /** Every document it was built from is gone — the app hides it. */
  retired?: boolean
  /** Since it was built (0 for a map built before these were tracked, even when stale). */
  documentsAdded?: number
  documentsRemoved?: number
}

export interface CaseSnapshot {
  case: {
    id: string
    caseName: string
    actionType?: string | null
    jurisdiction?: string | null
    parties: { id: string; name: string; designation: string; descriptor?: string | null }[]
    lastRefreshedAt: string | null
  }
  documents: SnapshotDocument[]
  timeline: SnapshotTimelineEvent[]
  risks: SnapshotRisk[]
  dates: SnapshotDate[]
  nextDate: SnapshotDate | SnapshotTimelineEvent | null
  fatalRisks: SnapshotRisk[]
  evidence: {
    matrix: SnapshotEvidenceMatrixItem[]
    contradictions: SnapshotContradiction[]
  }
  law: {
    citations: SnapshotCitation[]
    authorities: SnapshotAuthority[]
    summary: SnapshotAuthoritySummary
  }
  procedure: {
    deadlines: SnapshotDeadline[]
    items: SnapshotProcedureItem[]
    requiredConfirmations: number
  }
  teamAudit: { accesses: unknown[]; audit: SnapshotAuditEvent[] }
  findings: CaseFinding[]
  witnesses: Witness[]
  damages: DamageClaim[]
  // Computed server-side from `damages` (api utils/damages-compute.ts): the total and counts.
  // Don't re-derive these on the client.
  damagesSummary: DamagesSummary
  reconstruction: CaseReconstruction | null
  // The dated event chain (Events tab) — separate from `reconstruction`, which only exists once a
  // narrative has been generated. Named apart from `dates`/`nextDate` above, which are the calendar.
  reconstructionEvents: ReconstructionEvents | null
  redTeamAssessment: RedTeamAssessment | null
  /** What the documents don't establish, one row per gap. Absent on an API that predates it. */
  missingEvidence?: SnapshotMissingEvidence[]
  decisions: DecisionRecord[]
  theories: CaseTheory[]
  annotations: Annotation[]
  staleness: SnapshotStaleness[]
  strategyPanel?: SnapshotStrategyPanelStatus
  mindMap: SnapshotMindMapStatus
  /** Null until the case's first build; absent on an API that predates it. */
  caseMindMap?: SnapshotCaseMindMapStatus | null
  /** `outlookHistory` is newest first and includes the current one. */
  outlook?: CaseOutlook | null
  outlookHistory?: { band: OutlookBand; confidence: ConfidenceLevel; createdAt: string }[]
  hasSharedOutlooks?: boolean
  /** KR only, absent when every line is in the app's language: some AI-written lines are still being
   * translated into it (PENDING, ask again) or couldn't be this time (FAILED, shown as written). */
  translation?: "PENDING" | "FAILED"
  /** What the last analysis refresh changed, pane by pane (lib/terminal/change-summary.ts). Null
   * until the case's first refresh after it shipped; absent on an API that predates it. */
  latestChangeSummary?: CaseChangeSummary | null
  trends?: { health?: TrendPoint[]; openIssues?: TrendPoint[]; evidence?: TrendPoint[] }
  riskAnalysis?: {
    overall: {
      score: number
      level: "HIGH" | "MEDIUM" | "LOW"
      drivers: { code: string; count: number }[]
    }
    liability: {
      score: number
      level: "HIGH" | "MEDIUM" | "LOW"
      drivers: { code: string; count: number }[]
    }
  }
  lastRefreshedAt: string | null
}

export type FindingCategory =
  | "LEGAL_ISSUE"
  | "WEAKNESS"
  | "STRENGTH"
  | "ATTACK_STRATEGY"
  | "DEFENSE_STRATEGY"

/** The pill on a Legal Issues / Weaknesses / Strengths / Attack Strategy / Defense Strategy row —
 * mirrors the API's FindingTag, and FINDING_TAGS_BY_CATEGORY there decides which ones a category
 * may use. */
export type FindingTag =
  | "CONTESTED"
  | "BRIEFING"
  | "OPEN"
  | "RESOLVED"
  | "MATERIAL"
  | "MINOR"
  | "CLOSED"
  | "STRONG"
  | "MODERATE"
  | "READY"
  | "DRAFTING"
  | "BLOCKED"
  | "ANSWERED"
  | "PARTIAL"
  | "UNANSWERED"

/** Jev's check of an attack strategy (USE_JEV_ATTACK_STRATEGY) — stored in CaseFinding.jev. */
export interface AttackStrategyJevCheck {
  readiness: "READY" | "DRAFTING" | "BLOCKED"
  readinessConfidence: number
  uncertain: boolean
}

/** Jev's check of a defense strategy (USE_JEV_DEFENSE_STRATEGY) — stored in CaseFinding.jev. */
export interface DefenseStrategyJevCheck {
  defenseStatus: "ANSWERED" | "PARTIAL" | "UNANSWERED"
  defenseStatusConfidence: number
  uncertain: boolean
}

/** Jev's check of a strength (USE_JEV_STRENGTHS) — stored in CaseFinding.jev. */
export interface StrengthJevCheck {
  support: "SUPPORTED" | "UNSUPPORTED" | "CONTRADICTED"
  supportConfidence: number
  /** False when no text of the cited document was found — support was judged on the case data. */
  sourceRead: boolean
  /** 0..1 — how much of the case it carries. */
  weight: number
  weightConfidence: number
  rebuttal: "UNREBUTTED" | "REBUTTABLE" | "ALREADY_REBUTTED"
  rebuttalConfidence: number
  flags: "NOT_BORNE_OUT"[]
  uncertain: boolean
}

/** Jev's check of a weakness (USE_JEV_WEAKNESSES) — stored in CaseFinding.jev. */
export interface WeaknessJevCheck {
  support: "SUPPORTED" | "UNSUPPORTED" | "CONTRADICTED"
  supportConfidence: number
  /** 0..1 — how much of the case it costs. */
  severity: number
  severityConfidence: number
  /** 0..1, where 1 is "usable against you straight away". */
  surfacing: number
  surfacingConfidence: number
  curable: "BY_EVIDENCE" | "BY_ARGUMENT" | "NOT_CURABLE"
  curableConfidence: number
  flags: "NOT_BORNE_OUT"[]
  uncertain: boolean
}

/** Jev's check of a legal issue (USE_JEV_LEGAL_ISSUES) — stored in CaseFinding.jev. */
export interface LegalIssueJevCheck {
  raised: "RAISED" | "NOT_RAISED"
  raisedConfidence: number
  contested: "CONTESTED" | "UNCONTESTED" | "UNCLEAR"
  contestedConfidence: number
  burden: BurdenParty
  burdenConfidence: number
  /** The drafting model's own burden call; null on lawyer-entered issues. */
  modelBurden: BurdenParty | null
  flags: ("NOT_RAISED" | "BURDEN_DISPUTED")[]
  uncertain: boolean
}

export type BurdenParty = "CLAIMANT" | "RESPONDENT" | "SHARED" | "UNCLEAR"

export interface CaseFinding {
  id: string
  caseId: string
  category: FindingCategory
  label: string
  notes: string | null
  /** Which source document an AI-generated finding is grounded in. Null for lawyer-entered
   * findings and for AI findings the model didn't attribute to a specific document. */
  sourceLabel: string | null
  /** Sub-line: who bears the burden, the work that would close it, or the document reference. */
  detail: string | null
  tag: FindingTag | null
  /** -10..10, the same scale as Red Team's argument impact. */
  impact: number | null
  position: number | null
  /** Jev's check (per-category shape). Null when Jev wasn't run or its call failed. */
  jev: Record<string, unknown> | null
  /** The drafting model's own tag/impact, kept once Jev has replaced them. */
  modelTag: FindingTag | null
  modelImpact: number | null
  jevCheckedAt: string | null
  /** When a lawyer last changed an AI row's headline, sub-line or pill. A regeneration keeps
   * such a row as the lawyer left it. Null for untouched rows. */
  lawyerEditedAt?: string | null
  createdAt: string
  updatedAt: string
}

export type WitnessStatus = "READY" | "ADVERSE" | "OUTSTANDING"

/** One "what's needed" item: a link to where the app settles it, or instructions only. */
export interface WitnessNeed {
  key: string
  text: string
  link: "STATEMENT" | "EVIDENCE" | "FACTOR" | null
  factor?: string
  /** For a FACTOR item: the question and the options a lawyer can pick. */
  question?: string
  options?: { value: string; label: string }[]
}

/** One row of the "Why?" table: a factor's answer, who gave it, and the evidence for it. */
export interface WitnessFactorView {
  factor: string
  label: string
  answerLabel: string | null
  by: "JEV" | "AI" | "NONE"
  confidence: number | null
  lowConfidence: boolean
  quote: string | null
  quoteVerified: boolean
  documentName: string | null
  otherReading?: string
  override?: { answerLabel: string; note: string }
}

/** Rubric audit written by the scorer. Only the parts the panel reads are typed. */
export interface WitnessAiFactors {
  band: "HIGH" | "MODERATE" | "LOW" | "WEAK" | null
  /** Points that could be assessed, out of 100. */
  assessable: number
  insufficientReason: string | null
  needs?: WitnessNeed[]
  /** How many counted answers Jev was unsure about. */
  reviewCount?: number
  /** The lawyer's own factor answers, in plain words. */
  overrideList?: { factor: string; label: string; answerLabel: string; note: string; at: string }[]
  /** The factor table shown under "Why?". */
  factorView?: WitnessFactorView[]
}

/** A ticked-off need. The proof is a document or photo from the case's Documents. `match` is what
 * the server made of the fit between that document and the requirement. */
export interface WitnessNeedDone {
  key: string
  documentId: string
  note?: string
  by: string
  at: string
  match?: { verdict: "SATISFIES" | "PARTLY" | "CANNOT_TELL"; confidence: number }
}

export interface Witness {
  id: string
  caseId: string
  name: string
  role: string | null
  summary: string | null
  /** AI = found automatically in `sourceDocument`; `sourceQuote` is the verbatim line it came from. */
  source: "MANUAL" | "AI"
  sourceDocumentId: string | null
  sourceQuote: string | null
  sourceDocument: { id: string; name: string } | null
  status: WitnessStatus
  credibility: number
  /** AI-proposed — the displayed score is credibilityOverride ?? aiCredibility ?? credibility. */
  aiCredibility: number | null
  aiRationale: { text: string; source: string | null }[] | null
  aiSuggestedStatus: WitnessStatus | null
  aiFactors: WitnessAiFactors | null
  /** Keys of "what's needed" items the lawyer has ticked off. */
  needsDone: (WitnessNeedDone | string)[] | null
  credibilityOverride: number | null
  scoredAt: string | null
  statementDueOn: string | null
  statementReceived: boolean
  contact: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
}

/** Money the client is owed (DAMAGE) or another order the case asks for, such as reinstatement (REMEDY). */
export type DamageKind = "DAMAGE" | "REMEDY"
export type DamageSource = "MANUAL" | "AI"

/** One Damages & Remedies entry. */
export interface DamageClaim {
  id: string
  caseId: string
  kind: DamageKind
  title: string
  description: string | null
  /** None for most remedies. */
  amount: number | null
  /** Where an AI entry's amount came from: a quoted figure, rate × period from quoted lines, or an
   * AI estimate for the lawyer to review. Null once a lawyer sets the amount. Missing on a snapshot
   * cached before the field existed. */
  amountBasis?: "STATED" | "CALCULATED" | "ESTIMATE" | null
  /** The working: the calculation, or how the estimate was reached. */
  amountNote?: string | null
  /** Awarded by the tribunal or received by the client. */
  done: boolean
  dueDate: string | null
  source: DamageSource
  sourceDocumentId: string | null
  sourceQuote: string | null
  /** An AI proposal stays a suggestion, outside the total, until a lawyer accepts it. */
  accepted: boolean
  createdAt: string
  updatedAt: string
}

/** Computed server-side (API utils/damages-compute.ts) from the accepted entries. */
export interface DamagesSummary {
  /** KRW once the API's damages-compute.ts maps the KR tenant (today it sends PHP for any non-UK). */
  currency: "PHP" | "GBP" | "KRW"
  total: number
  /** The part of `total` already awarded or received. */
  awarded: number
  headCount: number
  damageCount: number
  remedyCount: number
  doneCount: number
  /** AI suggestions waiting for a lawyer, and the sum of their amounts — never in `total`.
   * Missing on a snapshot cached before the field existed. */
  suggestedCount?: number
  suggestedTotal?: number
}

/** Fields the damages create/update endpoints accept. */
export interface DamageClaimBody {
  kind?: DamageKind
  title?: string
  description?: string | null
  amount?: number | null
  done?: boolean
  /** YYYY-MM-DD, or null to clear it. */
  dueDate?: string | null
}

export interface CaseReconstruction {
  id: string
  caseId: string
  narrative: string
  narrativeCourt: string | null
  narrativeOpposing: string | null
  gaps: string[]
  /** Per-sentence source attribution for `narrative` only (not narrativeCourt/narrativeOpposing),
   * matched onto it at render time — see components/shared/attributed-text.tsx. Null when the
   * reconstruction predates this field, its [CLAIMS] block didn't parse, or narrative was
   * hand-edited since generation (a stale claim is cleared rather than risking a wrong match). */
  claims: AttributedClaim[] | null
  /** When a lawyer last edited any register. While set, the analysis refresh doesn't regenerate
   * the narrative; Regenerate clears it. Absent on an API that predates the field. */
  narrativeEditedAt?: string | null
  // Grounded Reconstruction Rungs 1-2 (differentiation program, Phase 3) — see SceneDetail
  // below. `scenes` is null until CaseReconstructionSvc.generateScenes has run once.
  scenes: SceneDetail[] | null
  createdAt: string
  updatedAt: string
}

// Event Chain (Grounded Reconstruction) — the case's dated events, each a Proposition resting on
// one Source Quote, marked Verified/Disputed/Unverified — see CONTEXT.md and docs/adr/0002-0003
// in ilovelawyer-api. Its own table on the backend (CaseReconstructionEvents), independent of
// `reconstruction` above: it needs only the case's documents, not a generated narrative.
export type ReconstructionEventStatus = "VERIFIED" | "DISPUTED" | "UNVERIFIED"

export interface ReconstructionEventSourceRef {
  docId: string
  page: number | null
  quote: string
}

export interface ReconstructionEvent {
  index: number
  /** YYYY-MM-DD, or null when the documents gave no usable date. */
  date: string | null
  /** The event as a factual proposition, never as a report of an allegation. */
  proposition: string
  /** Who says so, as the source presents it; null when the document just records it. */
  assertedBy: string | null
  /** Null when no quote could be verified against the named document — such an event can never
   * be Verified. */
  sourceRef: ReconstructionEventSourceRef | null
  /** Absent only when the chain predates status assessment entirely; otherwise always set —
   * with USE_JEV_RECONSTRUCTION off every event is still UNVERIFIED, never left unset. */
  status?: ReconstructionEventStatus
  statusConfidence?: number
  /** Plain-language note: why this badge — a contradiction found, who alone asserts an
   * unconfirmed claim, or that the check couldn't run. */
  statusNote?: string
  /** Other documents that independently show the event (settles a party's or witness's account). */
  corroboratedBy?: string[]
  /** Other documents that say the opposite — what makes the event Disputed when its own source
   * alone wouldn't. */
  contradictedBy?: string[]
}

export interface ReconstructionEvents {
  events: ReconstructionEvent[]
  updatedAt: string
}

// The event chain's 422 (mirrors ilovelawyer-api's EventBlocker) — what's missing before it can
// be built, each with what to do about it. Read off a failed generate mutation's `error.body`
// (see lib/fetch.ts's throwIfNotOk) rather than parsing `message` back apart.
export interface ReconstructionEventBlocker {
  code: "NO_DOCUMENTS" | "DOCUMENTS_PROCESSING" | "DOCUMENTS_FAILED"
  problem: string
  action: string
  documents?: string[]
}

// One beat of the reconstructed episode — time, place, who's there, what happens, any recorded
// dialogue, and where each element comes from. Every `sourceRefs` entry was already verified
// server-side (docId resolves to a real case document; a given quote actually appears in that
// document's sampled text — see case-reconstruction-scenes-parse.ts) before this ever reaches
// the app, so `verified` here is read-only, same contract as DecisionRecordPayload. A scene
// with no verified sources isn't dropped — it shows up in `unresolved` instead, and that same
// text is promoted server-side into a Weakness finding so the gap becomes investigation work.
export interface SceneDialogueLine {
  actor: string
  line: string
}

export interface SceneSourceRef {
  docId: string
  page: number | null
  quote: string | null
  verified: boolean
}

export interface SceneDetail {
  index: number
  time: string
  location: string
  actors: string[]
  action: string
  dialogue: SceneDialogueLine[]
  sourceRefs: SceneSourceRef[]
  confidence: "high" | "medium" | "low"
  unresolved: string[]
}

export interface AttributedClaim {
  text: string
  category: "GROUNDED" | "INFERENCE" | "UNSUPPORTED"
  sourceLabel: string | null
}

export type RedTeamArgumentStrength = "STRONG" | "MODERATE" | "WEAK"

export type RedTeamSourceKind =
  | "LEGAL_ISSUE"
  | "WEAKNESS"
  | "CONTRADICTION"
  | "TIMELINE"
  | "DOCUMENT"
  | "WITNESS"
  | "DAMAGE"
  | "PARTY"

export interface RedTeamArgument {
  title: string
  gist: string | null
  strength: RedTeamArgumentStrength
  /** -10..10; positive = moves the case toward the opponent. */
  impact: number
  reasoning: string | null
  source: { kind: RedTeamSourceKind; label: string }
  /** Jev's check of this argument against the case data (USE_JEV_REDTEAM). When present,
   * strength/impact are computed from it and the author model's own are in model*. Absent on
   * assessments made with the flag off; null when Jev's call failed for this argument. */
  jev?: RedTeamJevRating | null
  modelStrength?: RedTeamArgumentStrength
  modelImpact?: number
}

export interface RedTeamJevRating {
  support: "SUPPORTED" | "UNSUPPORTED" | "CONTRADICTED"
  supportConfidence: number
  /** 0..1 */
  likelihood: number
  likelihoodConfidence: number
  /** 0..1 */
  severity: number
  severityConfidence: number
  uncertain: boolean
}

export interface RedTeamArguments {
  opponent: string | null
  riskOfLoss: number | null
  /** Highest impact first. */
  arguments: RedTeamArgument[]
}

export interface RedTeamAssessment {
  id: string
  caseId: string
  content: string
  /** Per-sentence source attribution, matched onto `content` at render time — see
   * components/shared/attributed-text.tsx. Null/empty on assessments generated before this
   * existed, or if the model's [CLAIMS] block didn't parse. */
  claims: AttributedClaim[] | null
  /** Ranked opposing arguments, each resolved to the case item it rests on. Null on assessments
   * generated before this existed, or if the model's [ARGUMENTS] block didn't parse. */
  arguments: RedTeamArguments | null
  createdAt: string
  updatedAt: string
}

// Decision Records (differentiation program, Phase 1) — the "Why?" behind one conclusion in a
// legal answer, already verified by chat-wonder-v2-api before it reaches this app: every
// `rule[].url` was checked against the sources actually retrieved that turn, every
// `evidence*[].docId` against the case's attached exhibits. This app never re-derives
// `verified` — see docs/plans/differentiation-program.md Workstream A.
export type DecisionStatus = "ACTIVE" | "DISPUTED" | "SUPERSEDED"

export interface DecisionRule {
  title: string
  url: string | null
  verified: boolean
}

export interface DecisionEvidence {
  doc: string
  docId: string | null
  pinpoint: string
  quote: string | null
  verified: boolean
}

export interface DecisionAlternative {
  position: string
  whyRejected: string
  evidenceRef: string | null
}

/** The audited record itself, exactly as chat-wonder produced it — stored verbatim in
 * DecisionRecord.payload and duplicated onto the row's `anchor` column for indexing/display. */
export interface DecisionRecordPayload {
  anchor: string
  conclusion: string
  rule: DecisionRule[]
  evidenceFor: DecisionEvidence[]
  evidenceAgainst: DecisionEvidence[]
  alternatives: DecisionAlternative[]
  weighting: string
  confidence: "high" | "medium" | "low"
  wouldChangeIf: string[]
}

/** The user turn that produced a decision, resolved server-side from sourceMessageId (the
 * assistant reply) back to its parent user message — see CaseSnapshotSvc.get. Null when the
 * source message was deleted or the record predates this lookup. */
export interface DecisionSourcePrompt {
  messageId: string
  consultationId: string
  content: string
  createdAt: string
}

export interface DecisionRecord {
  id: string
  caseId: string
  sourceMessageId: string | null
  anchor: string
  payload: DecisionRecordPayload
  status: DecisionStatus
  authorUserId: string | null
  disputeNote: string | null
  createdAt: string
  updatedAt: string
  sourcePrompt: DecisionSourcePrompt | null
}

// Case Theories & Annotations (differentiation program, Phase 2) — several lawyers can hold
// different theories of the same case side by side; the system never merges them. An
// `authorUserId` of null marks an AI-proposed starting point (CaseTheorySvc.propose) — adopted
// by forking it into your own copy, never by editing it in place. See
// docs/plans/differentiation-program.md Workstream B.
export type TheoryStatus = "DRAFT" | "ACTIVE" | "RETIRED"
export type TheoryStance = "ASSERTS" | "DENIES"

export interface TheoryClaim {
  id: string
  theoryId: string
  statement: string
  stance: TheoryStance
  graphNodeId: string | null
  createdAt: string
}

export interface TheoryAssumption {
  id: string
  theoryId: string
  statement: string
  createdAt: string
}

export interface TheoryOpenQuestion {
  id: string
  theoryId: string
  question: string
  createdAt: string
}

export interface CaseTheory {
  id: string
  caseId: string
  authorUserId: string | null
  title: string
  thesis: string
  status: TheoryStatus
  forkedFromId: string | null
  claims: TheoryClaim[]
  assumptions: TheoryAssumption[]
  openQuestions: TheoryOpenQuestion[]
  createdAt: string
  updatedAt: string
}

export interface TheoryDiffDivergence {
  claimA: string
  claimB: string
  decidingEvidence: string
  missing: string
}

export interface TheoryDiffResult {
  sharedClaims: string[]
  divergentClaims: TheoryDiffDivergence[]
}

export interface TheoryDiff {
  id: string
  caseId: string
  theoryAId: string
  theoryBId: string
  result: TheoryDiffResult
  createdAt: string
  updatedAt: string
}

export type AnnotationTargetType = "NODE" | "EDGE" | "DECISION" | "CHUNK"
export type AnnotationKind = "NOTE" | "DISPUTE" | "ALTERNATIVE_READING"

export interface Annotation {
  id: string
  caseId: string
  authorUserId: string | null
  targetType: AnnotationTargetType
  targetId: string
  kind: AnnotationKind
  body: string
  resolvedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface DeadlineRule {
  code: string
  label: string
  days: number
  ruleSource: string
}

// ── AI Reasoning trace (the "trace" pane) ────────────────────────────────────────────────────
// What the AI did to answer each turn, recorded by ilovelawyer-api as the answer is written (see
// TraceCollectorSvc there) and read back per case. A turn is one question and the reply it got;
// on a shared case each turn is attributed to the member who asked.
export interface TraceTurn {
  turnId: string
  /** What produced the run: "chat" for a question, otherwise the pane's generation ("witnessScoring",
   * "caseReconstruction", ...). Named and filtered by in the pane. */
  source: string
  /** 1-based position among the case's runs of the same source, oldest first — "Question 3",
   * "Witness scoring 2". Counted over every run of that source, so a filter never renumbers it. */
  number: number
  /** What was asked, flattened to one line — a chat question only. Null for a pane's generation. */
  title: string | null
  userId: string | null
  /** Null once the member has been removed; shown as "Former member". */
  userName: string | null
  startedAt: string
  eventCount: number
}

/** "explanation" is the closing "why this answer" of a run, written by ilovelawyer-api from the same
 * explanation the chat shows as "How I got this"; the rest are the steps chat-wonder reported. */
export type TraceEventType = "request" | "cognition" | "action" | "retrieval" | "control" | "memory" | "explanation"

export interface TraceEvent {
  seq: number
  type: TraceEventType | (string & {})
  /** Plain-language explanation, already written for the customer — never raw model output. */
  summary: string
  createdAt: string
}

export interface TraceTurnEvents {
  events: TraceEvent[]
  /** KR only: PENDING while steps are being put into the app's language, FAILED when that didn't
   * work this time. Steps with no translation come as they were saved. */
  translation?: "PENDING" | "FAILED"
}
