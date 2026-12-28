import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import type { SavedPrompt } from "@/lib/saved-prompts/queries"

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string, opts?: Record<string, unknown>) => (opts?.name ? `${key}:${opts.name}` : key) }),
}))
vi.mock("@/lib/saved-prompts/queries", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/saved-prompts/queries")>()),
  useUpdateSavedPrompt: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useArchiveSavedPrompt: () => ({ isPending: false, mutateAsync: vi.fn() }),
}))

const { SavedPromptList } = await import("../saved-prompt-list")
const { SavedPromptRows } = await import("../saved-prompts-manager")

const prompt = (over: Partial<SavedPrompt>): SavedPrompt => ({
  id: "p1",
  scope: "PERSONAL",
  title: "Demand letter",
  body: "Draft a demand letter",
  area: null,
  use: "CHAT",
  templateKey: null,
  author: { id: "me", name: "Ana" },
  canEdit: true,
  archivedAt: null,
  updatedAt: "2026-12-27T00:00:00.000Z",
  ...over,
})

describe("SavedPromptList", () => {
  const render = (props: Partial<Parameters<typeof SavedPromptList>[0]>) =>
    renderToStaticMarkup(createElement(SavedPromptList, { prompts: [], loading: false, error: false, query: "", onPick: () => {}, ...props }))

  it("says how to add one when a lawyer has none (a firm starts empty)", () => expect(render({})).toContain("savedPrompts.empty"))
  it("says nothing matched a search", () => expect(render({ query: "rent" })).toContain("savedPrompts.noMatch"))
  it("shows a load error", () => expect(render({ error: true })).toContain("savedPrompts.loadError"))
  it("lists title and text, marking firm prompts", () => {
    const html = render({ prompts: [prompt({}), prompt({ id: "p2", scope: "FIRM", title: "Answer outline" })] })
    expect(html).toContain("Demand letter")
    expect(html).toContain("Answer outline")
    expect(html).toContain('aria-label="savedPrompts.firm"')
    expect(html).toContain('aria-label="savedPrompts.personal"')
  })
})

describe("SavedPromptRows", () => {
  const render = (prompts: SavedPrompt[], canShare = true) =>
    renderToStaticMarkup(createElement(SavedPromptRows, { prompts, canShare, currentUserId: "me", onEdit: () => {} }))

  it("lets the author share their own prompt with the firm", () => {
    const html = render([prompt({})])
    expect(html).toContain("savedPrompts.share")
    expect(html).toContain("savedPrompts.archive")
  })

  it("offers no sharing where there is no firm", () => expect(render([prompt({})], false)).not.toContain("savedPrompts.share<"))

  it("lets an owner or admin remove another member's firm prompt", () => {
    const html = render([prompt({ scope: "FIRM", author: { id: "other", name: "Ben" } })])
    expect(html).toContain("savedPrompts.removeFromFirm")
    expect(html).toContain("savedPrompts.sharedBy:Ben")
  })

  it("shows a firm prompt the caller can't change without any actions", () => {
    const html = render([prompt({ scope: "FIRM", canEdit: false, author: { id: "other", name: "Ben" } })])
    expect(html).not.toContain("savedPrompts.edit")
    expect(html).not.toContain("savedPrompts.archive")
  })
})
