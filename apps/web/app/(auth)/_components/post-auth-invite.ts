import type { CaseLawyerInviteOutcome } from "@/lib/auth/mutations"
import type { CaseLawyerInviteLookup } from "@/lib/auth/case-lawyer-invite"
import type { LawyerInviteLookup } from "@/lib/auth/lawyer-invite"

/** What unified-auth.tsx does after a verify-otp/login/google success, given that mutation's
 * `caseLawyerInvite` field (Task 11's CaseLawyerInviteOutcome). Pulled out as a pure function so
 * it can be unit-tested without the component-rendering harness this repo doesn't have (see
 * vitest.config.ts's top comment) — the component itself just calls this and reacts.
 *
 * `redeemed` never carries a destination of its own: nothing in this response says whether the
 * lawyer's registration is VERIFIED (that's LawyerProfile.verificationStatus on the API, checked
 * by ClientRequestLawyerSvc.assertVerifiedLawyer — a different, pre-existing gate from
 * `organizationStatus`/`approvalStatus`, neither of which this response's shape exposes either).
 * A brand-new lawyer who just signed up through an invite link is almost never verified yet, and
 * `/homepage/client-requests/*` 403s for them — so routing there on success would send them
 * straight at an error page. Safer for everyone: the caller's normal post-auth flow (same
 * destination as if there'd been no invite token at all) decides where to go, and the caller
 * shows a reassuring "you'll see the case once verified" message instead of the plain success
 * toast. This is slightly suboptimal for the rare already-verified existing lawyer (who could
 * have gone straight there), but correct for the common new-lawyer case.
 *   - `requestId`/`caseId` present: the redemption succeeded.
 *   - `error` present: the redemption failed, but auth itself still completed — let the
 *     caller's normal flow continue; only the toast differs.
 *   - `null`: no `caseInviteToken` was ever sent — nothing to do here. */
export type PostAuthRouteDecision = { kind: "redeemed" } | { kind: "failed" } | { kind: "none" }

export function resolvePostAuthDestination(caseLawyerInvite: CaseLawyerInviteOutcome): PostAuthRouteDecision {
  if (caseLawyerInvite && "requestId" in caseLawyerInvite) {
    return { kind: "redeemed" }
  }
  if (caseLawyerInvite && "error" in caseLawyerInvite) {
    return { kind: "failed" }
  }
  return { kind: "none" }
}

/** What the small banner above the sign-in/sign-up form should show, given the
 * `?caseInviteToken=` lookup's state. Also pulled out as a pure function for the same reason
 * as resolvePostAuthDestination — it's a pure decision over plain data, no need to render
 * anything to test it. */
export type InviteBannerState =
  | { kind: "none" }
  | { kind: "loading" }
  | { kind: "valid"; clientFirstName: string; caseName: string }
  | { kind: "unavailable" }

export function resolveInviteBannerState(params: {
  hasToken: boolean
  isLoading: boolean
  isError: boolean
  lookup: CaseLawyerInviteLookup | undefined
}): InviteBannerState {
  if (!params.hasToken) return { kind: "none" }
  // A settled lookup error (a 404 for a mangled/truncated token, or a 5xx) never produces data —
  // without this it would sit in "loading" forever and the user would see no banner at all.
  if (params.isError) return { kind: "unavailable" }
  if (params.isLoading || !params.lookup) return { kind: "loading" }
  if (params.lookup.status === "valid") {
    return { kind: "valid", clientFirstName: params.lookup.clientFirstName, caseName: params.lookup.caseName }
  }
  return { kind: "unavailable" }
}

/** The `caseInviteToken` the auth mutations may actually send: only one the public lookup has
 * already resolved (any status — the server stays the authority on whether it can still be
 * redeemed). A token the lookup rejected, or hasn't answered for yet, is dropped so the user
 * gets a plain sign-in/sign-up: a malformed value the API's request validation would reject
 * must never block authentication itself. `lookup` comes from a query keyed on this exact
 * token, so a resolved lookup always belongs to the token being sent. */
export function resolveRedeemableInviteToken(params: {
  token: string | undefined
  isError: boolean
  lookup: CaseLawyerInviteLookup | undefined
}): string | undefined {
  if (!params.token || params.isError || !params.lookup) return undefined
  return params.token
}

/** What the sign-up page shows for an admin's lawyer invitation (`?lawyerInvite=`, lib/auth/lawyer-invite.ts).
 * Pure, like resolveInviteBannerState, so it's tested without rendering. Valid: the banner with the
 * trial length, and the email fixed to the invited address (the API accepts the invite only when that
 * address is verified on the invite's site). Anything else, a lookup error included: a short notice
 * and an ordinary sign-up, so a dead link never blocks signing up. An invite for another site is
 * unavailable here too: its email link points at that site's own address, so this is a copied link,
 * and signing up here wouldn't accept it. */
export type LawyerInviteBanner =
  | { kind: "none" }
  | { kind: "loading" }
  | { kind: "valid"; email: string; trialDays: number; siteName: string }
  | { kind: "unavailable" }

export function resolveLawyerInviteBanner(params: {
  hasToken: boolean
  isLoading: boolean
  isError: boolean
  lookup: LawyerInviteLookup | undefined
  /** This host's site code, when known: an invite for another site is unavailable here. */
  site: string | null | undefined
}): LawyerInviteBanner {
  if (!params.hasToken) return { kind: "none" }
  if (params.isError) return { kind: "unavailable" }
  if (params.isLoading || !params.lookup) return { kind: "loading" }
  const { lookup } = params
  if (lookup.status !== "valid") return { kind: "unavailable" }
  if (params.site && lookup.site.toUpperCase() !== params.site.toUpperCase()) return { kind: "unavailable" }
  return { kind: "valid", email: lookup.email, trialDays: lookup.trialDays, siteName: lookup.siteName }
}
