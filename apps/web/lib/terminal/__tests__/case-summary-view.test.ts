import { describe, it, expect } from "vitest"
import { buildSummaryView, openFindings } from "../case-summary-view"
import type { CaseFinding, CaseSnapshot } from "../types"

const finding = (category: CaseFinding["category"], tag: CaseFinding["tag"]) => ({ category, tag }) as CaseFinding

describe("openFindings", () => {
  it("counts legal issues not RESOLVED and weaknesses not CLOSED", () => {
    const findings = [
      finding("LEGAL_ISSUE", "OPEN"),
      finding("LEGAL_ISSUE", "CONTESTED"),
      finding("LEGAL_ISSUE", "RESOLVED"),
      finding("WEAKNESS", "MATERIAL"),
      finding("WEAKNESS", null),
      finding("WEAKNESS", "CLOSED"),
      finding("STRENGTH", "STRONG"),
    ]
    expect(openFindings({ findings })).toHaveLength(4)
  })
})

describe("buildSummaryView key issues", () => {
  const snapshot = (findings: CaseFinding[]) =>
    ({
      findings,
      risks: [],
      documents: [],
      procedure: { deadlines: [] },
      nextDate: null,
      riskAnalysis: null,
      case: { parties: [], actionType: null, jurisdiction: null },
    }) as unknown as CaseSnapshot

  it("lists every open finding counted by the Open issues tile, serious ones first", () => {
    const findings = [
      { ...finding("WEAKNESS", null), id: "w-open" },
      { ...finding("LEGAL_ISSUE", "RESOLVED"), id: "l-resolved" },
      { ...finding("LEGAL_ISSUE", "CONTESTED"), id: "l-contested" },
      { ...finding("LEGAL_ISSUE", "OPEN"), id: "l-open" },
      { ...finding("WEAKNESS", "MATERIAL"), id: "w-material" },
    ] as CaseFinding[]
    const view = buildSummaryView(snapshot(findings))
    expect(view.findings.map((f) => f.id)).toEqual(["l-contested", "w-material", "w-open", "l-open"])
    expect(view.openIssues.value).toBe(view.findings.length)
  })
})

describe("buildSummaryView next deadline", () => {
  const now = new Date("2026-12-29T09:00:00Z")
  const snapshot = (nextDate: unknown) =>
    ({
      findings: [],
      risks: [],
      documents: [],
      procedure: { deadlines: [] },
      nextDate,
      riskAnalysis: null,
      case: { parties: [], actionType: null, jurisdiction: null },
    }) as unknown as CaseSnapshot

  it("doesn't show a past timeline event, like the date a lease was signed, as an overdue deadline", () => {
    expect(buildSummaryView(snapshot({ id: "t1", title: "임대차계약 체결", occurredOn: "2024-01-25T00:00:00Z" }), now).deadline).toBeNull()
  })

  it("still shows an upcoming date", () => {
    const view = buildSummaryView(snapshot({ id: "e1", title: "변론기일", dateTime: "2027-01-08T01:00:00Z" }), now)
    expect(view.deadline?.days).toBe(10)
  })
})
