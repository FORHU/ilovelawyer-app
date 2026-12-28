// @vitest-environment jsdom
import { EventEmitter } from "node:events"
import { act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { Socket } from "socket.io-client"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { EngagementMessages } from "@/components/client-requests/engagement-messages"
import { apiFetch } from "@/lib/fetch"
import { ownWorkspace, useAuthStore } from "@/lib/store/auth.store"
import { useCaseConversation } from "../case-conversation"
import { registerClientRequestSocketHandlers } from "../socket"

vi.mock("@/lib/fetch", async original => ({
  ...await original<typeof import("@/lib/fetch")>(), apiFetch: vi.fn(),
}))
vi.mock("@/components/chat/file-preview-modal", () => ({ default: () => null }))
vi.mock("@/lib/i18n/date-locale", () => ({ useDateLocale: () => "en-US" }))
vi.mock("@/lib/i18n/i18n", () => ({ default: { t: (key: string) => key } }))
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string, values?: { client?: string }) => values?.client ? `${key} ${values.client}` : key }),
}))

let root: Root
let host: HTMLElement
let launcher: HTMLElement
let cache: QueryClient
let unread: number
let closed: boolean
let ended: boolean
const base = "/api/client-requests/request/messages"

function Workspace({ caseId, desktop, linked }: { caseId: string; desktop: boolean; linked: boolean }) {
  const link = useCaseConversation(caseId, desktop, linked)
  return link && createElement(EngagementMessages, {
    ...link, workspace: { scope: link.scope, launcher, caseName: `Matter ${caseId}` },
  })
}
const tick = () => act(() => vi.advanceTimersByTimeAsync(10))
async function render(caseId = "A", desktop = true, linked = true) {
  await act(async () => root.render(createElement(QueryClientProvider, { client: cache },
    createElement(Workspace, { caseId, desktop, linked }))))
  await tick()
  await tick()
}
async function open() {
  await act(async () => launcher.querySelector("button")!.click())
  await tick()
}
function draft(text: string) {
  const input = host.querySelector("textarea")!
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(input, text)
  input.dispatchEvent(new Event("input", { bubbles: true }))
}
beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true)
  HTMLElement.prototype.scrollIntoView = vi.fn()
  useAuthStore.getState().setAuth({ accessToken: "test", user: { id: "lawyer", email: "", username: "" } })
  useAuthStore.getState().setOrganization(ownWorkspace("KR", "Solo"))
  unread = 2
  closed = false
  ended = false
  vi.mocked(apiFetch).mockReset().mockImplementation(async (path, options) => {
    if (path.endsWith("/client-conversation")) {
      const id = path.split("/")[3]
      if (id === "unlinked") throw Object.assign(new Error(), { status: 404 })
      if (id === "no-client") return null
      return { requestId: "request", claimId: `claim-${id}`, clientName: `Client ${id}`, closed, ended }
    }
    if (options?.method === "POST") return null
    return { unread, data: [{ id: "message", requestId: "request", body: `History ${new URL(path, "http://fixture").searchParams.get("caseId")}`,
      author: { id: "client", name: "Client", side: "CLIENT" }, createdAt: "2026-12-09" }] }
  })
  cache = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  host = document.body.appendChild(document.createElement("div"))
  launcher = document.body.appendChild(document.createElement("div"))
  root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  launcher.remove()
  cache.clear()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it("reads and sends on the linked claim, restores focus on Escape and refreshes scoped unread from the existing socket", async () => {
  await render()
  expect(launcher.textContent).toContain("2")
  expect(host.querySelector('[role="dialog"]')).toBeNull()
  expect(vi.mocked(apiFetch).mock.calls.some(([, opts]) => opts?.method === "POST")).toBe(false)
  await open()
  expect(host.textContent).toContain("Matter A")
  expect(host.textContent).toContain("messages.recipient Client A")
  expect(host.textContent).toContain("History A")
  expect(apiFetch).toHaveBeenCalledWith(`${base}/read?claimId=claim-A&caseId=A`, expect.objectContaining({ method: "POST" }))
  await act(async () => draft("Client reply"))
  await act(async () => host.querySelector("form")!.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true })))
  expect(apiFetch).toHaveBeenCalledWith(`${base}?claimId=claim-A&caseId=A`, expect.objectContaining({ body: '{"body":"Client reply"}' }))
  await act(async () => host.querySelector("textarea")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })))
  expect(document.activeElement).toBe(launcher.querySelector("button"))
  const socket = new EventEmitter()
  const unregister = registerClientRequestSocketHandlers(socket as unknown as Socket, cache)
  unread = 7
  await act(async () => { socket.emit("engagement:message", { requestId: "request" }) })
  await tick()
  expect(launcher.textContent).toContain("7")
  unregister()
})

it.each(["matter", "user", "tenant", "workspace"] as const)("drops the open history and draft when %s changes", async change => {
  await render()
  await open()
  await act(async () => draft("Private unsent draft"))
  await act(async () => {
    if (change === "user") useAuthStore.getState().updateUser({ id: "next-lawyer" })
    if (change === "tenant") useAuthStore.getState().setOrganization(ownWorkspace("UK", "Solo"))
    if (change === "workspace") useAuthStore.getState().setWorkspace("portfolio")
  })
  await render(change === "matter" ? "B" : "A")
  expect(host.querySelector('[role="dialog"]')).toBeNull()
  await open()
  expect(host.querySelector("textarea")?.value).toBe("")
  if (change === "matter") {
    expect(host.textContent).toContain("History B")
    expect(host.textContent).not.toContain("History A")
  }
})

it.each(["closed", "ended"])("preserves history and removes the composer for a %s claim", async state => {
  closed = state === "closed"
  ended = state === "ended"
  await render()
  await open()
  expect(host.textContent).toContain(`messages.${state}`)
  expect(host.textContent).toContain("History A")
  expect(host.querySelector("form")).toBeNull()
})

it("rejects submission from a stale form even before React commits an account switch", async () => {
  await render()
  await open()
  await act(async () => draft("Old recipient only"))
  const form = host.querySelector("form")!
  await act(async () => {
    useAuthStore.getState().updateUser({ id: "another-lawyer" })
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
  })
  expect(vi.mocked(apiFetch).mock.calls.some(([, options]) => options?.body)).toBe(false)
  expect(host.querySelector('[role="dialog"]')).toBeNull()
})

it("keeps the request-page launcher, receipts and sends on the original unscoped endpoints", async () => {
  await act(async () => root.render(createElement(QueryClientProvider, { client: cache },
    createElement(EngagementMessages, { requestId: "request", clientName: "Original client" }))))
  await tick()
  expect(host.textContent).toContain("messages.open")
  expect(apiFetch).toHaveBeenCalledWith(`${base}?limit=200`, expect.anything())
  expect(vi.mocked(apiFetch).mock.calls.some(([, opts]) => opts?.method === "POST")).toBe(false)
  await act(async () => host.querySelector("button")!.click())
  await tick()
  expect(apiFetch).toHaveBeenCalledWith(`${base}/read`, expect.objectContaining({ method: "POST" }))
  const input = document.body.querySelector("textarea")!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(input, "Legacy reply")
    input.dispatchEvent(new Event("input", { bubbles: true }))
  })
  await act(async () => input.form!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })))
  expect(apiFetch).toHaveBeenCalledWith(base, expect.objectContaining({ method: "POST", body: '{"body":"Legacy reply"}' }))
})

it("does not request a conversation on mobile, in a read-only share or a disabled market, and hides a 404", async () => {
  await render("A", false)
  await act(async () => useAuthStore.getState().enterSharedWorkspace({ id: "shared", ownerName: "Owner" }))
  await render()
  await act(async () => {
    useAuthStore.getState().setWorkspace("organization")
    useAuthStore.getState().setOrganization(ownWorkspace("PH", "Solo"))
  })
  await render()
  expect(apiFetch).not.toHaveBeenCalled()
  await act(async () => useAuthStore.getState().setOrganization(ownWorkspace("KR", "Solo")))
  await render("unlinked")
  expect(launcher.childElementCount).toBe(0)
})

it("does not request a conversation for a case with no client, and hides the API's null answer (#1211)", async () => {
  await render("A", true, false)
  expect(apiFetch).not.toHaveBeenCalled()
  expect(launcher.childElementCount).toBe(0)
  await render("no-client")
  expect(apiFetch).toHaveBeenCalledWith("/api/my-cases/no-client/client-conversation", expect.anything())
  expect(launcher.childElementCount).toBe(0)
})
