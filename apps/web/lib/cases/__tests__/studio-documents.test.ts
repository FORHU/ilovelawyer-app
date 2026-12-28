// @vitest-environment jsdom
import { EventEmitter } from "node:events"
import { Blob } from "node:buffer"
import { act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { Socket } from "socket.io-client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { StudioPanel } from "@/components/case-workspace/studio-panel"
import { apiFetch, apiFetchRaw } from "@/lib/fetch"
import { registerClientRequestSocketHandlers } from "@/lib/client-requests/socket"
import { useAuthStore } from "@/lib/store/auth.store"
import type { StudioEvidence } from "../studio-evidence"

vi.mock("@/lib/fetch", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/fetch")>(), apiFetch: vi.fn(), apiFetchRaw: vi.fn(),
}))
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string, data?: { count?: number; name?: string }) =>
    [key, data?.count, data?.name].filter(value => value !== undefined).join(" ") }),
}))
vi.mock("@/lib/i18n/i18n", () => ({ default: { t: (key: string) => key } }))
vi.mock("@/lib/cases/permissions", () => ({ useCanEditCase: () => true, useCanContributeToCase: () => true }))
vi.mock("@/components/chat/mind-map", () => ({ MindMap: () => null }))
vi.mock("@/components/chat/attachment-preview", () => ({ AttachmentPreview: () => null, isZoomableAttachment: () => false }))

const matter = "fixture-matter"
const owned = { id: "ordinary", name: "Lawyer notes.txt", ragStatus: "READY", status: "ACTIVE", createdAt: "2026-01-01" }
const receipt: StudioEvidence = {
  requestId: "fixture-request", revisionId: "revision-a", shareId: "receipt-a", filename: "Client invoice.txt",
  contentType: "text/plain", sharedAt: "2026-01-02", sharedBy: { id: "client", name: "Fixture Client" },
  availability: "available", actions: ["open", "download"], processingState: "READY",
}
const page = (items: StudioEvidence[], nextCursor: string | null = null) => ({ items, nextCursor })
const denied = Object.assign(new Error("Unavailable"), { status: 404 })
const list = vi.fn<(path: string) => Promise<ReturnType<typeof page>>>()
let ordinary: typeof owned[]
let caseDetail: { id: string; unsharedClientDocumentCount?: number | null; copiedFromCaseId?: string | null } | null
let root: Root
let client: QueryClient
let container: HTMLElement
let socket: EventEmitter
let unregister: () => void

async function tick(ms = 5) {
  await act(() => vi.advanceTimersByTimeAsync(ms))
}
async function mount() {
  await act(async () => {
    root.render(createElement(QueryClientProvider, { client }, createElement(StudioPanel, {
      caseId: matter, consultationId: null, expanded: true, width: 400, onExpandedChange: vi.fn(), isResizing: false,
    })))
  })
  await tick()
}
function button(label: string) {
  const match = [...container.querySelectorAll("button")].find(b => b.textContent?.includes(label) || b.ariaLabel === label)
  if (!match) throw new Error(`Missing button ${label}`)
  return match
}
async function click(label: string) {
  await act(async () => button(label).click())
  await tick()
}
beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true)
  vi.stubGlobal("Blob", Blob)
  useAuthStore.getState().setAuth({ accessToken: "synthetic", user: { id: "lawyer", email: "", username: "lawyer" } })
  useAuthStore.getState().setWorkspace("organization")
  ordinary = []
  // A case opened from a client's case; only such a case asks for the client's files (#1211).
  caseDetail = { id: matter, copiedFromCaseId: "client-case" }
  list.mockReset().mockResolvedValue(page([]))
  vi.mocked(apiFetchRaw).mockReset()
  vi.mocked(apiFetch).mockImplementation(async path => {
    if (path.startsWith(`/api/my-cases/${matter}/studio-evidence?`)) return list(path)
    if (path === `/api/documents?caseId=${matter}`) return ordinary
    if (path === `/api/my-cases/${matter}`) return caseDetail
    if (path.startsWith("/api/folders") || path.startsWith("/api/documents")) return []
    if (path.includes("graph-view")) return { nodes: [] }
    return null
  })
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {})
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  socket = new EventEmitter()
  unregister = registerClientRequestSocketHandlers(socket as unknown as Socket, client)
  container = document.createElement("div")
  document.body.append(container)
  root = createRoot(container)
})
afterEach(async () => {
  await act(async () => root.unmount())
  unregister()
  client.clear()
  container.remove()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe("Studio Documents", () => {
  it("says how many of the client's files couldn't be read and weren't shared, on the tile and in the panel", async () => {
    ordinary = [owned]
    caseDetail = { id: matter, unsharedClientDocumentCount: 2 }
    await mount()
    expect(button("workspace.documentsTab").textContent).toContain("workspace.documentsNoteReady 1")
    expect(button("workspace.documentsTab").textContent).toContain("workspace.unsharedClientDocuments 2")
    await click("workspace.documentsTab")
    expect(container.querySelector("p")?.textContent).toBe("workspace.unsharedClientDocuments 2")
    expect(container.textContent).toContain(owned.name)
  })

  it.each([
    ["is 0", { id: matter, unsharedClientDocumentCount: 0 }],
    ["is null (case not seeded from a client's case)", { id: matter, unsharedClientDocumentCount: null }],
    ["is missing from an older API", { id: matter }],
  ])("shows no unshared note when the count %s", async (_label, detail) => {
    ordinary = [owned]
    caseDetail = detail
    await mount()
    expect(button("workspace.documentsTab").textContent).not.toContain("workspace.unsharedClientDocuments")
    await click("workspace.documentsTab")
    expect(container.textContent).not.toContain("workspace.unsharedClientDocuments")
  })

  it("counts active revisions across pages and places ordinary and shared files in one root grid", async () => {
    ordinary = [owned]
    list.mockImplementation(async path => path.includes("cursor=")
      ? page([receipt, { ...receipt, shareId: "hidden", revisionId: "private", availability: "unavailable", filename: "Private draft" }])
      : page([receipt], "next"))
    await mount()
    expect(button("workspace.documentsTab").textContent).toContain("workspace.documentsNoteReady 2")
    await click("workspace.documentsTab")
    const grid = [...container.querySelectorAll(".grid")].find(el => el.textContent?.includes(owned.name))
    expect(grid?.textContent).toContain(receipt.filename)
    expect(container.textContent?.split(receipt.filename!)).toHaveLength(2)
    expect(container.textContent).toContain("workspace.sharedClientEvidence")
    expect(container.textContent).toContain("Fixture Client")
    expect(container.textContent).toContain("workspace.sharedEvidence_READY")
    expect(container.querySelector("section h3")).toBeNull()
    expect(container.textContent).not.toContain("Private draft")
    expect(container.textContent).not.toContain("detail.noDocuments")
    await click("detail.selectItems")
    expect(container.querySelectorAll('[role="checkbox"]')).toHaveLength(1)
    expect(container.querySelector('[role="checkbox"]')?.textContent).toContain(owned.name)
    await click("detail.viewArchived")
    expect(container.textContent).not.toContain(receipt.filename)
  })

  it("refetches on an engagement message even while the startup request is still in flight", async () => {
    let finish!: (value: ReturnType<typeof page>) => void
    list.mockImplementationOnce(() => new Promise(resolve => { finish = resolve })).mockResolvedValue(page([receipt]))
    await mount()
    await click("workspace.documentsTab")
    expect(container.textContent).not.toContain("detail.noDocuments")
    await act(async () => { socket.emit("engagement:message", { requestId: receipt.requestId }) })
    await tick()
    finish(page([]))
    await tick()
    expect(container.textContent).toContain(receipt.filename)
    expect(container.textContent).not.toContain("detail.noDocuments")
    await click("workspace.backToStudio")
    expect(button("workspace.documentsTab").textContent).toContain("workspace.documentsNoteReady 1")
    expect(button("workspace.dataTableTile").disabled).toBe(true)
  })

  it("opens the pinned receipt and removes the preview when the grant disappears on the next poll", async () => {
    list.mockResolvedValue(page([receipt]))
    vi.mocked(apiFetchRaw).mockImplementation(async () => new Response("pinned contents", {
      headers: { "content-type": "text/plain", "content-length": "15" },
    }))
    await mount()
    await click("workspace.documentsTab")
    await click("messages.previewFile")
    const path = `/api/client-requests/${receipt.requestId}/evidence/${receipt.shareId}/file`
    expect(vi.mocked(apiFetchRaw).mock.calls.map(([url, opts]) => [url, opts?.method ?? "GET"])).toEqual([[path, "HEAD"], [path, "GET"]])
    expect(container.querySelector('[role="dialog"]')?.textContent).toContain("pinned contents")
    list.mockResolvedValue(page([]))
    await tick(5100)
    expect(container.querySelector('[role="dialog"]')).toBeNull()
    expect(container.textContent).toContain("detail.noDocuments")
  })

  it("discovers a send by polling an empty matter and downloads the pinned bytes", async () => {
    await mount()
    await click("workspace.documentsTab")
    expect(container.textContent).toContain("detail.noDocuments")
    list.mockResolvedValue(page([{ ...receipt, actions: ["download"], processingState: "PROCESSING" }]))
    await tick(5100)
    expect(container.textContent).toContain("workspace.sharedEvidence_PROCESSING")
    expect(container.textContent).not.toContain("messages.previewFile")
    vi.mocked(apiFetchRaw).mockImplementation(async () => new Response("pinned bytes"))
    const makeUrl = vi.fn().mockReturnValue("blob:fixture")
    vi.stubGlobal("URL", class extends URL { static createObjectURL = makeUrl })
    let filename: string | undefined
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      filename = this.download
    })
    await click("homepage:attachment.download")
    expect(filename).toBe(receipt.filename)
    expect(await makeUrl.mock.calls[0]?.[0].text()).toBe("pinned bytes")
    expect(vi.mocked(apiFetchRaw).mock.calls.map(([url]) => url)).toEqual([
      "/api/client-requests/fixture-request/evidence/receipt-a/file",
      "/api/client-requests/fixture-request/evidence/receipt-a/file?download=1",
    ])
  })

  it("rechecks download access and refreshes the list after an expiry between HEAD and GET", async () => {
    ordinary = [owned]
    list.mockResolvedValue(page([receipt]))
    vi.mocked(apiFetchRaw).mockReset().mockResolvedValueOnce(new Response()).mockRejectedValueOnce(denied)
    await mount()
    await click("workspace.documentsTab")
    list.mockRejectedValue(denied)
    await click("homepage:attachment.download")
    const path = `/api/client-requests/${receipt.requestId}/evidence/${receipt.shareId}/file`
    expect(vi.mocked(apiFetchRaw).mock.calls.map(([url, opts]) => [url, opts?.method ?? "GET"])).toEqual([[path, "HEAD"], [`${path}?download=1`, "GET"]])
    expect(container.textContent).not.toContain(receipt.filename)
    expect(container.textContent).toContain(owned.name)
  })

  it("drops the receipt on a live workspace switch and keeps guest mode out of the grant list", async () => {
    list.mockResolvedValue(page([receipt]))
    await mount()
    await click("workspace.documentsTab")
    expect(container.textContent).toContain(receipt.filename)
    const reads = list.mock.calls.length
    await act(async () => useAuthStore.getState().enterSharedWorkspace({ id: "user:other", ownerName: "Other" }))
    await tick(5100)
    expect(container.textContent).not.toContain(receipt.filename)
    expect(list).toHaveBeenCalledTimes(reads)
  })

  it("does not ask for client files on a case the lawyer made (#1211)", async () => {
    ordinary = [owned]
    caseDetail = { id: matter, copiedFromCaseId: null }
    await mount()
    await tick(5100)
    expect(list).not.toHaveBeenCalled()
    await click("workspace.documentsTab")
    expect(container.textContent).toContain(owned.name)
  })

  it.each([
    ["the API says the case has no engaged client", () => list.mockResolvedValue({ ...page([]), engaged: false } as ReturnType<typeof page>)],
    ["an older API answers 404", () => list.mockRejectedValue(denied)],
  ])("stops polling when %s (#1211)", async (_label, answer) => {
    answer()
    await mount()
    await tick(5100)
    await tick(5100)
    expect(list).toHaveBeenCalledTimes(1)
  })

  it("keeps polling a case with an engaged client (#1211)", async () => {
    list.mockResolvedValue({ ...page([receipt]), engaged: true } as ReturnType<typeof page>)
    await mount()
    await tick(5100)
    expect(list.mock.calls.length).toBeGreaterThan(1)
  })
})
