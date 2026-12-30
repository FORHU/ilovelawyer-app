import { describe, it, expect } from "vitest"
import { computePanelBadges } from "../multi-screen"
import type { CaseSnapshot } from "../types"

const item = (kind: string, done = false) => ({ id: `${kind}-${Math.random()}`, kind, label: kind, done })

const snapshot = {
  documents: [],
  timeline: [],
  law: { citations: [] },
  caseMindMap: null,
  mindMap: { lastGeneratedAt: null },
  redTeamAssessment: null,
  procedure: { items: [item("STRATEGY"), item("STRATEGY"), item("TODO"), item("TODO"), item("TODO", true)], deadlines: [] },
  findings: [],
  witnesses: [],
  damagesSummary: null,
  reconstruction: null,
  decisions: [],
  theories: [],
  risks: [],
  case: { parties: [] },
  outlook: null,
  riskAnalysis: null,
} as unknown as CaseSnapshot

describe("computePanelBadges procedure", () => {
  it("counts open to-dos only, as the panel's own progress line does, not approach points", () => {
    const t = (key: string, opts?: Record<string, unknown>) => `${key}:${opts?.count ?? ""}`
    expect(computePanelBadges(snapshot, t).procedure).toBe("badgeToDos:2")
  })
})
