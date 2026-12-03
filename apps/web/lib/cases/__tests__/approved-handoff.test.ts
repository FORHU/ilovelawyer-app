import { createElement, type ReactNode } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { ApprovedHandoffPanel } from "@/components/cases/approved-handoff-panel"
import type { ApprovedHandoff, HandoffEvent, HandoffSource } from "../approved-handoff"

const session = { user: { id: "lawyer" }, organization: { tenantCode: "KR" } }
const fixture = { data: null as ApprovedHandoff | null, canEdit: true }
vi.mock("@/lib/store/auth.store", () => ({
  useAuthStore: (select: (state: typeof session) => unknown) => select(session),
  activeWorkspaceId: () => "own",
}))
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock("@/lib/i18n/date-locale", () => ({ useDateLocale: () => "en-GB" }))
vi.mock("@/lib/cases/permissions", () => ({ useCanEditCase: () => fixture.canEdit }))
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => fixture,
  useMutation: () => ({ mutate: vi.fn() }),
  useQueryClient: () => ({}),
}))
vi.mock("@/components/shared/document-viewer", () => ({
  useDocumentViewer: () => ({ has: ({ id }: { id: string }) => id === "lawyer-copy" }),
  DocumentLink: ({ docId, children }: { docId: string; children: ReactNode }) =>
    createElement("button", { "data-document": docId }, children),
}))
const source: HandoffSource = {
  id: "receipt",
  kind: "DOCUMENT",
  label: "scan.pdf",
  heldBy: null,
  note: "Payment received",
  noteBy: "CLIENT",
  noteDisposition: "EDITED",
  status: "AVAILABLE",
  documentId: "lawyer-copy",
}
const event: HandoffEvent = {
  id: "transfer",
  title: "Transfer",
  date: "2026-03-01",
  datePrecision: "MONTH",
  approximate: true,
  disputed: true,
  explanation: null,
  people: [],
  sourceIds: ["receipt", "pending"],
}
const snapshot = {
  capturedAt: "2026-03-17T13:45:00Z",
  events: [event, { ...event, id: "followup", title: "Follow-up", sourceIds: ["receipt"] }],
  sources: [source, { ...source, id: "pending", status: "COPY_FAILED" as const, documentId: null, note: null }],
}
function render(data: ApprovedHandoff | null, tenant = "KR", canEdit = true) {
  fixture.data = data
  fixture.canEdit = canEdit
  session.organization.tenantCode = tenant
  return renderToStaticMarkup(createElement(ApprovedHandoffPanel, { caseId: "case" }))
}

describe("approved evidence in the lawyer case", () => {
  it("opens only the destination ID from both events and preserves date precision and attribution", () => {
    const html = render(snapshot)
    expect(html.match(/data-document="lawyer-copy"/g)).toHaveLength(2)
    expect(html).toContain("scan.pdf · 1")
    expect(html).toContain("scan.pdf · 2")
    expect(html).toContain("handoff.status.COPY_FAILED")
    expect(html).toContain("handoff.editedNote")
    expect(html).toContain("handoff.disputed")
    expect(html).toContain("2026-03")
    expect(html).not.toContain("2026-03-01")
  })
  it.each([
    ["ACCEPTED", "AI", "handoff.aiNote"],
    ["MANUAL", "CLIENT", "handoff.clientNote"],
  ] as const)("labels %s notes", (noteDisposition, noteBy, label) => {
    expect(render({ ...snapshot, sources: [{ ...source, noteDisposition, noteBy }] })).toContain(label)
  })
  it("renders retry only for editable cases with outstanding recoverable copies", () => {
    expect(render(snapshot)).toContain("handoff.retry")
    expect(render(snapshot, "KR", false)).not.toContain("handoff.retry")
    expect(render({ ...snapshot, sources: [source] })).not.toContain("handoff.retry")
  })
  it("hides the snapshot for legacy cases and other markets", () => {
    expect(render(null)).toBe("")
    expect(render(snapshot, "UK")).toBe("")
    expect(render(snapshot, "PH")).toBe("")
  })
})
