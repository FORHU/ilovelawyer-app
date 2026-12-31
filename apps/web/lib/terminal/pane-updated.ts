import type { PanelId } from "./types"

/** Which panes each case-analysis step writes — mirrors the steps of ilovelawyer-api's
 * case-refresh.service.ts. The API reports when each step last succeeded (the caseRefresh job's
 * `stepRanAt`); a step skipped as unchanged keeps its earlier time, so a pane's time is when its
 * content was last made, not when the last refresh looked at it. */
export const REFRESH_STEP_PANES: Record<string, readonly PanelId[]> = {
  contradictions: ["evidence"],
  strategy: ["procedure"],
  findings: ["legalIssues", "strengths", "weaknesses", "attackStrategy", "defenseStrategy"],
  witnessExtraction: ["witnesses"],
  witnessScoring: ["witnesses"],
  damagesExtraction: ["damages"],
  damagesRating: ["damages"],
  reconstruction: ["caseReconstruction"],
  reconstructionScenes: ["caseReconstruction"],
  reconstructionEvents: ["evidence"],
  missingEvidence: ["evidence"],
  outlook: ["command"],
  theory: ["theories"],
  mindMap: ["mindMap"],
  lawPrecedent: ["law"],
  redTeam: ["redTeam"],
  audioOverview: ["audioOverview"],
}

const later = (a: string | undefined, b: string | null | undefined) => {
  if (!b || Number.isNaN(Date.parse(b))) return a
  return !a || Date.parse(b) > Date.parse(a) ? b : a
}

/**
 * When each pane's content was last made: the later of the case analysis's last run of the steps
 * that write it and the pane's own Regenerate (`paneRuns`, the finish time of each finished pane
 * run). Panes with neither are left out, and show no time.
 */
export function paneUpdatedAt(
  stepRanAt: Record<string, string> | null | undefined,
  paneRuns: ReadonlyArray<{ panes: readonly PanelId[]; finishedAt: string | null | undefined }>,
): Partial<Record<PanelId, string>> {
  const out: Partial<Record<PanelId, string>> = {}
  for (const [step, at] of Object.entries(stepRanAt ?? {})) {
    for (const pane of REFRESH_STEP_PANES[step] ?? []) out[pane] = later(out[pane], at)
  }
  for (const run of paneRuns) {
    for (const pane of run.panes) out[pane] = later(out[pane], run.finishedAt)
  }
  for (const pane of Object.keys(out) as PanelId[]) if (!out[pane]) delete out[pane]
  return out
}

/** A short "2 hr. ago" in the lawyer's language, for a pane header. */
export function shortAgo(iso: string, lang: string, now = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - Date.parse(iso)) / 1000))
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: "auto", style: "narrow" })
  if (seconds < 60) return rtf.format(0, "second")
  if (seconds < 3600) return rtf.format(-Math.round(seconds / 60), "minute")
  if (seconds < 86400) return rtf.format(-Math.round(seconds / 3600), "hour")
  if (seconds < 30 * 86400) return rtf.format(-Math.round(seconds / 86400), "day")
  return rtf.format(-Math.round(seconds / (30 * 86400)), "month")
}
