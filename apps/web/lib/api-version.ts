// Shared by lib/fetch.ts (runtime requests) and next.config.ts (rewrites(), which runs at
// config-load time and can't import lib/fetch.ts — that file pulls in the zustand auth store).
// Kept dependency-free so both can import it directly instead of hand-syncing two copies.

export const AUTH_PATHS = [
  "/api/auth/refresh",
  "/api/auth/logout",
  "/api/auth/login",
  "/api/auth/update-required-password",
  "/api/auth/google",
  "/api/auth/google/link",
  "/api/auth/reset-password",
  "/api/auth/verify-otp",
  "/api/auth/login-link/consume",
  // Starts a landing-page trial guest, and sets its refresh cookie like a sign-in does.
  "/api/trial/start",
] as const

/** Cookie-proxied paths that carry a path parameter, so they can't sit in AUTH_PATHS' exact-match
 * list — the invited-lawyer-preview endpoint signs a guest in and sets its refresh cookie exactly
 * like a sign-in does, just with the invite's token in the URL rather than the body. */
const AUTH_PATH_PATTERNS = [/^\/api\/case-lawyer-invites\/[^/]+\/preview$/]

/** Whether `path` needs the same-origin cookie proxying AUTH_PATHS exists for — see lib/fetch.ts's
 * COOKIE_PROXIED_PATHS comment for why. */
export function isCookieProxiedPath(path: string): boolean {
  return (AUTH_PATHS as readonly string[]).includes(path) || AUTH_PATH_PATTERNS.some((p) => p.test(path))
}

// Defaults to "" (no-op — paths hit the backend exactly as written, today's behavior) until
// NEXT_PUBLIC_API_VERSION_PREFIX is set: the backend doesn't serve /api/v1 yet (see ADR 0011's
// rollout note on ilovelawyer-api's presign endpoint for why shipping a frontend-only path
// change ahead of backend support breaks every request). Set it to "/api/v1" only once that's
// confirmed live.
// Read inside the function (not hoisted to a module-scope const) so this reflects
// process.env at call time rather than whatever it was when the module first loaded.
export function versioned(path: string): string {
  const prefix = process.env.NEXT_PUBLIC_API_VERSION_PREFIX ?? ""
  if (!prefix || !path.startsWith("/api/")) return path
  return `${prefix}${path.slice("/api".length)}`
}
