import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { DraftDocumentPanel } from "../draft-document-panel"

const templates = [
  { key: "ph-demand-letter", area: "lettersAndAffidavits", kind: "FORM", fields: [{ name: "sender_name", required: true, caseField: "plaintiffs" }] },
  { key: "ph-affidavit-of-loss", area: "lettersAndAffidavits", kind: "FORM", fields: [] },
  { key: "ph-complaint", area: "civilPleadings", kind: "PLEADING", fields: [] },
]
const mocks = vi.hoisted(() => ({
  templatesQuery: vi.fn(),
}))
vi.mock("@/lib/drafting/queries", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/drafting/queries")>()),
  useDraftingTemplatesQuery: mocks.templatesQuery,
  useRequestDraftMutation: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
}))
vi.mock("@/lib/cases/mutations", () => ({ useCaseDocumentsQuery: () => ({ data: [] }) }))
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key, i18n: { language: "en" } }) }))

describe("DraftDocumentPanel", () => {
  beforeEach(() => {
    mocks.templatesQuery.mockReturnValue({ data: { templates, caseValues: { plaintiffs: "Juan" } }, isLoading: false, isError: false, refetch: vi.fn() })
  })

  it("shows areas as tabs and the first area's templates", () => {
    const html = renderToStaticMarkup(createElement(DraftDocumentPanel, { caseId: "case-1", onDrafted: () => {} }))
    expect(html).toContain('role="tablist"')
    expect(html).toContain("drafting.areas.lettersAndAffidavits")
    expect(html).toContain("drafting.areas.civilPleadings")
    expect(html).not.toContain("drafting.areas.criminal")
    expect(html).toContain("drafting.templates.ph-demand-letter")
    expect(html).toContain("drafting.templates.ph-affidavit-of-loss")
    expect(html).not.toContain("drafting.templates.ph-complaint")
    expect(mocks.templatesQuery).toHaveBeenCalledWith("case-1")
  })

  it("says so when the site has no templates", () => {
    mocks.templatesQuery.mockReturnValue({ data: { templates: [], caseValues: {} }, isLoading: false, isError: false, refetch: vi.fn() })
    expect(renderToStaticMarkup(createElement(DraftDocumentPanel, { caseId: "case-1", onDrafted: () => {} }))).toContain("drafting.none")
  })
})
