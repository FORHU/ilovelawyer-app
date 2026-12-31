import { afterEach, describe, expect, it, vi } from "vitest"
import { apiFetch } from "@/lib/fetch"

// The multipart complete retry reads the API's Retry-After off apiFetch's error (ilovelawyer-api#845).
describe("apiFetch errors", () => {
  afterEach(() => vi.unstubAllGlobals())

  function respond(status: number, headers: Record<string, string>) {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ message: "Storage is busy", code: "MULTIPART_RETRYABLE" }), { status, headers })))
  }

  it("carries status, code and Retry-After in seconds", async () => {
    respond(503, { "Retry-After": "3" })
    await expect(apiFetch("/api/lawyer/uploads/multipart/complete", { method: "POST" })).rejects.toMatchObject({
      status: 503,
      code: "MULTIPART_RETRYABLE",
      retryAfter: 3,
    })
  })

  it("leaves retryAfter unset when the header is missing or not a number of seconds", async () => {
    respond(503, {})
    await expect(apiFetch("/x")).rejects.toMatchObject({ retryAfter: undefined })
    respond(503, { "Retry-After": "Wed, 21 Oct 2026 07:28:00 GMT" })
    await expect(apiFetch("/x")).rejects.toMatchObject({ retryAfter: undefined })
  })
})
