import { describe, expect, it } from "vitest"
import { filterSavedPrompts, savedPromptsContext, suggestedPromptTitle, type SavedPrompt } from "../queries"

const prompt = (over: Partial<SavedPrompt>): SavedPrompt => ({
  id: "p1",
  scope: "PERSONAL",
  title: "Demand letter",
  body: "Draft a demand letter for unpaid rent",
  area: null,
  use: "CHAT",
  templateKey: null,
  author: { id: "u1", name: "Ana" },
  canEdit: true,
  archivedAt: null,
  updatedAt: "2026-12-27T00:00:00.000Z",
  ...over,
})

describe("filterSavedPrompts", () => {
  const list = [prompt({ id: "a" }), prompt({ id: "b", title: "Answer outline", body: "Outline an answer to the complaint" })]
  it("returns all for an empty search", () => expect(filterSavedPrompts(list, "  ")).toHaveLength(2))
  it("matches title or text, ignoring case", () => {
    expect(filterSavedPrompts(list, "RENT").map((p) => p.id)).toEqual(["a"])
    expect(filterSavedPrompts(list, "answer").map((p) => p.id)).toEqual(["b"])
    expect(filterSavedPrompts(list, "motion")).toEqual([])
  })
})

describe("suggestedPromptTitle", () => {
  it("uses the first line", () => expect(suggestedPromptTitle("  Summarise the facts\nThen list issues")).toBe("Summarise the facts"))
  it("shortens a long first line", () => {
    const title = suggestedPromptTitle("x".repeat(100))
    expect(title.length).toBeLessThanOrEqual(58)
    expect(title.endsWith("…")).toBe(true)
  })
})

describe("savedPromptsContext", () => {
  const user = { id: "u1" }
  it("lets a firm member share", () =>
    expect(savedPromptsContext({ user, organization: { isPersonal: false }, workspace: "organization" })).toEqual({ enabled: true, canShare: true, userId: "u1" }))
  it("keeps a personal workspace and My work to the lawyer's own", () => {
    expect(savedPromptsContext({ user, organization: { isPersonal: true }, workspace: "organization" }).canShare).toBe(false)
    expect(savedPromptsContext({ user, organization: { isPersonal: false }, workspace: "portfolio" }).canShare).toBe(false)
  })
  it("is off on someone else's shared case and when signed out", () => {
    expect(savedPromptsContext({ user, organization: null, workspace: "shared" }).enabled).toBe(false)
    expect(savedPromptsContext({ user: null, organization: null, workspace: "organization" }).enabled).toBe(false)
  })
})
