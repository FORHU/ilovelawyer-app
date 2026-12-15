import { CONSENT_COOKIE } from "@/lib/cookie-consent"

// Every cookie the sites set. Each tenant's privacy notice must name all of them
// (config/privacy/__tests__): add a cookie here, and to the three notices, before shipping it.
export const COOKIES: { name: string; kind: "necessary" | "analytics" }[] = [
  { name: "refreshToken", kind: "necessary" }, // API, ilovelawyer-api/src/utils/refreshTokenCookie.ts
  { name: "hasSession", kind: "necessary" }, // same file
  { name: "tenant-code-hint", kind: "necessary" }, // proxy.ts
  { name: CONSENT_COOKIE, kind: "necessary" }, // lib/store/cookie-consent.store.ts
  { name: "__stripe_mid", kind: "necessary" }, // Stripe.js, on payment screens
  { name: "__stripe_sid", kind: "necessary" },
  { name: "_ga", kind: "analytics" }, // Google Analytics through GTM, only after consent (plus _ga_<id>)
]
