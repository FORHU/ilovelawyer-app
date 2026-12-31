import { afterEach, describe, expect, it, vi } from "vitest"
import { getUkLawyerPlans } from "../catalog"

const origin = "http://uk.localhost:3002"
const plan = { code: "fixture", name: "Fixture", amountMinor: 1234, currency: "GBP", interval: "month" }

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe("UK lawyer plans", () => {
  it("uses the configured API without caching and keeps only valid monthly GBP prices", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://127.0.0.1:3001/")
    vi.stubEnv("NEXT_PUBLIC_API_VERSION_PREFIX", "/api/v1")
    const fetch = vi.fn().mockResolvedValue(Response.json({
      plans: [
        { ...plan, adminNotes: "excluded" },
        { ...plan, currency: "USD" },
        { ...plan, interval: "year" },
        { ...plan, amountMinor: null },
        { ...plan, amountMinor: -1 },
      ],
    }))
    vi.stubGlobal("fetch", fetch)

    await expect(getUkLawyerPlans(origin)).resolves.toEqual([{ code: "fixture", name: "Fixture", amountMinor: 1234 }])
    expect(fetch).toHaveBeenCalledWith("http://127.0.0.1:3001/api/v1/public/uk-lawyer-plans", expect.objectContaining({
      headers: { Origin: origin },
      cache: "no-store",
    }))
  })

  it("returns the unavailable state for empty, invalid or failed replies", async () => {
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(Response.json({ plans: [] }))
      .mockResolvedValueOnce(Response.json({ plans: null }))
      .mockResolvedValueOnce(new Response("Unavailable", { status: 503 }))
      .mockRejectedValueOnce(new Error("Network unavailable")))

    for (let attempt = 0; attempt < 4; attempt++) {
      await expect(getUkLawyerPlans(origin)).resolves.toEqual([])
    }
  })
})
