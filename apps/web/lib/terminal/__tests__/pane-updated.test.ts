import { describe, expect, it } from "vitest"
import { paneUpdatedAt, shortAgo } from "@/lib/terminal/pane-updated"

describe("paneUpdatedAt", () => {
  it("gives each pane the latest time of the analysis steps that write it", () => {
    const out = paneUpdatedAt({ contradictions: "2026-12-30T08:00:00.000Z", reconstructionEvents: "2026-12-30T10:00:00.000Z", findings: "2026-12-29T00:00:00.000Z" }, [])
    expect(out.evidence).toBe("2026-12-30T10:00:00.000Z")
    expect(out.strengths).toBe("2026-12-29T00:00:00.000Z")
    expect(out.legalIssues).toBe("2026-12-29T00:00:00.000Z")
    expect(out.command).toBeUndefined()
  })

  it("takes a pane's own Regenerate when it is newer than the analysis", () => {
    const out = paneUpdatedAt({ findings: "2026-12-29T00:00:00.000Z" }, [
      { panes: ["strengths"], finishedAt: "2026-12-30T09:00:00.000Z" },
      { panes: ["weaknesses"], finishedAt: "2026-12-28T09:00:00.000Z" },
      { panes: ["redTeam"], finishedAt: null },
    ])
    expect(out.strengths).toBe("2026-12-30T09:00:00.000Z")
    expect(out.weaknesses).toBe("2026-12-29T00:00:00.000Z")
    expect(out.redTeam).toBeUndefined()
  })

  it("ignores unknown steps and bad times", () => {
    expect(paneUpdatedAt({ somethingNew: "2026-12-30T00:00:00.000Z", outlook: "not a date" }, [])).toEqual({})
    expect(paneUpdatedAt(undefined, [])).toEqual({})
  })
})

describe("shortAgo", () => {
  const now = Date.parse("2026-12-31T12:00:00.000Z")
  it("says how long ago, in the lawyer's language", () => {
    expect(shortAgo("2026-12-31T11:59:30.000Z", "en", now)).toBe("now")
    expect(shortAgo("2026-12-31T11:55:00.000Z", "en", now)).toBe("5m ago")
    expect(shortAgo("2026-12-31T10:00:00.000Z", "en", now)).toBe("2h ago")
    expect(shortAgo("2026-12-29T12:00:00.000Z", "en", now)).toBe("2d ago")
    expect(shortAgo("2026-12-31T10:00:00.000Z", "ko", now)).toContain("2")
  })
})
