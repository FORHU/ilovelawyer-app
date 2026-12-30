"use client"

import { useTranslation } from "react-i18next"
import dynamic from "next/dynamic"
import { AlertTriangle, Loader2 } from "lucide-react"
// PANEL_TITLES lives on legal-terminal.tsx, which imports TerminalPanelBody from this file —
// a real circular import, but a safe one: PANEL_TITLES is only read inside ChatPanel's render
// (never at module-eval time), by which point both modules have finished initializing. The
// same cycle already exists today via terminal-settings-sidebar.tsx importing PANEL_TITLES.
import { PANEL_TITLES } from "@/components/terminal/legal-terminal"
import { panelTitle } from "@/lib/terminal/panel-titles"
import type { CaseSnapshot, PanelId, SnapshotRisk } from "@/lib/terminal/types"

// Each pane loads its code only when it is first shown (Legal Terminal plan, change 13): a lawyer
// opens about 10 of the 19 panes, and the mind map, the chat and the reconstruction pull in large
// libraries (reactflow, framer-motion, react-markdown) that the other panes never need.
function PaneLoading() {
  const { t } = useTranslation("terminal")
  return (
    <div role="status" className="flex items-center gap-2 p-4 text-xs text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      {t("paneLoading")}
    </div>
  )
}

const loading = () => <PaneLoading />
const ConsultationChat = dynamic(() => import("@/components/chat/consultation-chat"), { loading })
const TheoriesPanel = dynamic(() => import("@/components/terminal/theories-panel").then((m) => m.TheoriesPanel), { loading })
const CommandPanel = dynamic(() => import("@/components/terminal/panels/command-panel").then((m) => m.CommandPanel), { loading })
const EvidencePanel = dynamic(() => import("@/components/terminal/panels/evidence-panel").then((m) => m.EvidencePanel), { loading })
const LawPanel = dynamic(() => import("@/components/terminal/panels/law-panel").then((m) => m.LawPanel), { loading })
const RedTeamPanel = dynamic(() => import("@/components/terminal/panels/red-team-panel").then((m) => m.RedTeamPanel), { loading })
const ProcedurePanel = dynamic(() => import("@/components/terminal/panels/procedure-panel").then((m) => m.ProcedurePanel), { loading })
const LegalIssuesPanel = dynamic(() => import("@/components/terminal/panels/legal-issues-panel").then((m) => m.LegalIssuesPanel), { loading })
const WeaknessesPanel = dynamic(() => import("@/components/terminal/panels/weaknesses-panel").then((m) => m.WeaknessesPanel), { loading })
const StrengthsPanel = dynamic(() => import("@/components/terminal/panels/strengths-panel").then((m) => m.StrengthsPanel), { loading })
const AttackStrategyPanel = dynamic(() => import("@/components/terminal/panels/attack-strategy-panel").then((m) => m.AttackStrategyPanel), { loading })
const DefenseStrategyPanel = dynamic(() => import("@/components/terminal/panels/defense-strategy-panel").then((m) => m.DefenseStrategyPanel), { loading })
const WitnessPanel = dynamic(() => import("@/components/terminal/panels/witness-panel").then((m) => m.WitnessPanel), { loading })
const DamagePanel = dynamic(() => import("@/components/terminal/panels/damage-panel").then((m) => m.DamagePanel), { loading })
const CaseReconstructionPanel = dynamic(() => import("@/components/terminal/panels/case-reconstruction-panel").then((m) => m.CaseReconstructionPanel), { loading })
const AudioOverviewPanel = dynamic(() => import("@/components/terminal/panels/audio-overview-panel").then((m) => m.AudioOverviewPanel), { loading })
const DecisionsPanel = dynamic(() => import("@/components/terminal/panels/decisions-panel").then((m) => m.DecisionsPanel), { loading })
const TracePanel = dynamic(() => import("@/components/terminal/panels/trace-panel").then((m) => m.TracePanel), { loading })
const CaseMindMapPanel = dynamic(() => import("@/components/terminal/panels/case-mind-map-panel").then((m) => m.CaseMindMapPanel), { loading })

export function FatalRiskBanner({ risks }: { risks: SnapshotRisk[] }) {
  const { t } = useTranslation("terminal")
  if (risks.length === 0) return null
  return (
    <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs text-destructive">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <p>
        <span className="font-semibold">{t("fatalBanner")}</span>{" "}
        {risks.map((r) => r.title).join(" · ")}
      </p>
    </div>
  )
}

export function TerminalPanelBody({
  panelId,
  caseId,
  snapshot,
  onJumpToPanel,
}: {
  panelId: PanelId
  caseId: string
  snapshot: CaseSnapshot
  onJumpToPanel?: (id: PanelId) => void
}) {
  switch (panelId) {
    case "command":
      return <CommandPanel snapshot={snapshot} caseId={caseId} />
    case "evidence":
      return <EvidencePanel snapshot={snapshot} caseId={caseId} />
    case "law":
      return <LawPanel snapshot={snapshot} caseId={caseId} />
    case "dates":
      return null
    case "chat":
      return <ChatPanel caseId={caseId} caseName={snapshot.case.caseName} onJumpToPanel={onJumpToPanel} />
    case "mindMap":
      return <CaseMindMapPanel caseId={caseId} snapshot={snapshot} />
    case "redTeam":
      return <RedTeamPanel snapshot={snapshot} caseId={caseId} />
    case "procedure":
      return <ProcedurePanel snapshot={snapshot} caseId={caseId} />
    case "legalIssues":
      return <LegalIssuesPanel caseId={caseId} />
    case "weaknesses":
      return <WeaknessesPanel snapshot={snapshot} caseId={caseId} />
    case "strengths":
      return <StrengthsPanel snapshot={snapshot} caseId={caseId} />
    case "attackStrategy":
      return <AttackStrategyPanel snapshot={snapshot} caseId={caseId} />
    case "defenseStrategy":
      return <DefenseStrategyPanel snapshot={snapshot} caseId={caseId} />
    case "witnesses":
      return <WitnessPanel caseId={caseId} onJumpToPanel={onJumpToPanel} />
    case "damages":
      return <DamagePanel snapshot={snapshot} caseId={caseId} onJumpToPanel={onJumpToPanel} />
    case "caseReconstruction":
      return <CaseReconstructionPanel snapshot={snapshot} caseId={caseId} />
    case "audioOverview":
      return <AudioOverviewPanel caseId={caseId} />
    case "decisions":
      return <DecisionsPanel snapshot={snapshot} caseId={caseId} />
    case "theories":
      return <TheoriesPanel snapshot={snapshot} caseId={caseId} />
    case "trace":
      return <TracePanel caseId={caseId} />
    default:
      return null
  }
}

function ChatPanel({
  caseId,
  caseName,
  onJumpToPanel,
}: {
  caseId: string
  caseName: string
  onJumpToPanel?: (id: PanelId) => void
}) {
  const { t } = useTranslation("terminal")
  return (
    <ConsultationChat
      embedded
      isolateConsultation
      basePath={`/homepage/terminal/${caseId}`}
      caseId={caseId}
      emptyStateHeading={t("chatEmptyHeading", { caseName })}
      emptyStateSubheading={t("chatEmptySubheading")}
      inputPlaceholder={t("askQuestion")}
      showSuggestedPrompts
      showRelatedCases
      showTopicNavigator
      // enableFileChips deliberately stays off (see its own doc comment) — Case Documents
      // has its own dedicated surface; this links out to it instead of duplicating chip UI.
      filesLinkHref={`/homepage/case-portfolio/${caseId}`}
      // "Jump to panel" — only meaningful inside the Terminal's own pane grid, so both props are
      // Terminal-only and ConsultationChat only renders the link when it has a real, exact match
      // (see PANEL_TITLES) between a reply's topic title and a real panel name.
      panelTitles={PANEL_TITLES}
      panelLabels={Object.fromEntries(Object.keys(PANEL_TITLES).map((id) => [id, panelTitle(t, id)]))}
      onJumpToPanel={onJumpToPanel ? (id: string) => onJumpToPanel(id as PanelId) : undefined}
    />
  )
}
