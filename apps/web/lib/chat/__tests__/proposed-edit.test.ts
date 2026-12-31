import { describe, it, expect, vi } from "vitest"
import { QueryClient } from "@tanstack/react-query"
import {
  formatEditValue,
  humanize,
  paneFieldKey,
  paneValueKey,
  refreshTerminalForCase,
  withProposedEdit,
  type ProposedEdit,
} from "@/lib/chat/proposed-edit"
import type { ChatMessage } from "@/lib/chat/mutations"

const card = (status: ProposedEdit["status"]): ProposedEdit => ({
  version: 1,
  target: "witness",
  pane: "witnesses",
  kind: "witness",
  action: "edited",
  itemId: "w-1",
  label: "M. Reyes",
  changes: [{ field: "status", from: "OUTSTANDING", to: "ADVERSE" }],
  status,
})
const message = (id: string, proposedEdit?: ProposedEdit): ChatMessage =>
  ({
    id,
    consultationId: "c-1",
    role: "assistant",
    content: "…",
    createdAt: "2026-12-21T00:00:00Z",
    proposedEdit,
  }) as ChatMessage

describe("withProposedEdit", () => {
  it("replaces only that reply's card", () => {
    const list = [message("a", card("proposed")), message("b")]
    const next = withProposedEdit(list, "a", card("applied"))!
    expect(next[0].proposedEdit?.status).toBe("applied")
    expect(next[1]).toBe(list[1])
  })

  it("leaves the list alone when the reply isn't in it", () => {
    const list = [message("a", card("proposed"))]
    expect(withProposedEdit(list, "zzz", card("applied"))).toBe(list)
    expect(withProposedEdit(undefined, "a", card("applied"))).toBeUndefined()
  })
})

describe("refreshTerminalForCase", () => {
  it("refreshes every Terminal query of that case and its graph views, nothing else", () => {
    const client = new QueryClient()
    const keys = [
      ["terminal", "snapshot", "case-1"],
      ["terminal", "timeline", "case-1"],
      ["terminal", "change-summaries", "case-1"],
      ["terminal", "snapshot", "case-2"],
      ["graph-view", "case-1", "witnesses"],
      ["chat", "messages", "c-1"],
    ]
    for (const key of keys) client.setQueryData(key, { ok: true })
    const spy = vi.spyOn(client, "invalidateQueries")
    refreshTerminalForCase(client, "case-1")
    const stale = keys
      .filter((key) => client.getQueryState(key)?.isInvalidated)
      .map((key) => key.join("/"))
    expect(stale).toEqual([
      "terminal/snapshot/case-1",
      "terminal/timeline/case-1",
      "terminal/change-summaries/case-1",
      "graph-view/case-1/witnesses",
    ])
    expect(spy).toHaveBeenCalledTimes(2)
  })
})

describe("how the card reads values", () => {
  it("humanizes enum values and field names", () => {
    expect(humanize("ON_POINT")).toBe("On point")
    expect(humanize("statementDueOn")).toBe("Statement due on")
  })

  it("formats each kind of value", () => {
    expect(formatEditValue("ADVERSE", "Yes", "No")).toBe("Adverse")
    expect(formatEditValue(null, "Yes", "No")).toBe("—")
    expect(formatEditValue("", "Yes", "No")).toBe("—")
    expect(formatEditValue(true, "Yes", "No")).toBe("Yes")
    expect(formatEditValue("2026-04-01", "Yes", "No")).toBe("2026-04-01")
    expect(formatEditValue("x".repeat(200), "Yes", "No")).toHaveLength(140)
  })
})

describe("the card's words for a value", () => {
  it("uses the pane's own word where it differs from the stored value", () => {
    expect(paneValueKey("witness", "status", "OUTSTANDING")).toBe(
      "witnessOutstanding"
    )
    expect(paneValueKey("risk", "severity", "MAJOR")).toBe("tier_HIGH")
    expect(paneValueKey("risk", "severity", "UNVERIFIED")).toBe("tier_MEDIUM")
    expect(paneValueKey("finding.WEAKNESS", "tag", "MINOR")).toBe(
      "weaknessMinor"
    )
    expect(paneValueKey("missingEvidence", "status", "RESOLVED")).toBe(
      "missingEvidenceResolved"
    )
  })

  it("leaves other values to the plain wording", () => {
    expect(paneValueKey("witness", "name", "M. Reyes")).toBe(null)
    expect(paneValueKey("decision", "status", "ACTIVE")).toBe(null)
    expect(paneValueKey("risk", "severity", null)).toBe(null)
  })

  it("calls a key issue's severity its priority", () => {
    expect(paneFieldKey("risk", "severity")).toBe("priority")
    expect(paneFieldKey("witness", "status")).toBe("status")
  })
})
