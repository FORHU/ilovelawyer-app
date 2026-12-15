// The visitor's choice about analytics cookies. Pure string helpers: the store
// (lib/store/cookie-consent.store.ts) is the only place that touches document.cookie.

export const CONSENT_COOKIE = "cookie-consent"
const MAX_AGE_SECONDS = 365 * 24 * 60 * 60

/** null: no choice made yet (or an unreadable value), so analytics stays off and the banner shows. */
export type AnalyticsConsent = "granted" | "denied" | null

function cookieNames(cookieHeader: string): string[] {
  return cookieHeader ? cookieHeader.split("; ").map((c) => c.split("=")[0] ?? c) : []
}

export function readConsent(cookieHeader: string): AnalyticsConsent {
  const pair = cookieHeader.split("; ").find((c) => c.startsWith(`${CONSENT_COOKIE}=`))
  const value = pair?.slice(CONSENT_COOKIE.length + 1)
  return value === "granted" || value === "denied" ? value : null
}

export function consentCookieString(choice: "granted" | "denied", secure: boolean): string {
  return `${CONSENT_COOKIE}=${choice}; Max-Age=${MAX_AGE_SECONDS}; Path=/; SameSite=Lax${secure ? "; Secure" : ""}`
}

/** Google Analytics' own cookies: _ga and _ga_<measurement id>. */
export function analyticsCookieNames(cookieHeader: string): string[] {
  return cookieNames(cookieHeader).filter((name) => name === "_ga" || name.startsWith("_ga_"))
}

// GA writes its cookies on the parent domain (.ilovelawyer.com) by default, so expire both.
export function expireCookieStrings(name: string, hostname: string): string[] {
  const parent = hostname.split(".").slice(-2).join(".")
  return [`${name}=; Max-Age=0; Path=/`, `${name}=; Max-Age=0; Path=/; Domain=.${parent}`]
}
