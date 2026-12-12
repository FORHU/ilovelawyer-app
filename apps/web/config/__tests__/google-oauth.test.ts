import { afterEach, expect, it, vi } from "vitest"

afterEach(() => {
  vi.unstubAllEnvs()
})

it.each([undefined, "", " \t\n "])("disables Google OAuth for client ID %j", async (clientId) => {
  vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", clientId)
  vi.resetModules()

  const { googleOAuthClientId } = await import("../google-oauth")
  expect(googleOAuthClientId).toBeFalsy()
})
