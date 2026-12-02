import { useCurrentUserQuery } from "@/lib/user/mutations"

const PREVIEW_INVITE_TOKEN_KEY = "ilovelawyer.previewInviteToken"

/** Set by the /invite/:token screen right before it signs the guest in and hands the browser
 * into Terminal — the one place afterwards that still needs the invite's token: "Create account"
 * on the preview banner/lock (useCreateAccountFromTrial) redeems this exact invite instead of
 * starting a plain, caseless signup. */
export function storePreviewInviteToken(token: string) {
  try {
    sessionStorage.setItem(PREVIEW_INVITE_TOKEN_KEY, token)
  } catch {
    // Storage unavailable — the token just won't survive to the "Create account" click; the
    // signup it starts falls back to a plain one, same as if this guest had never previewed.
  }
}

function readPreviewInviteToken(): string | null {
  try {
    return sessionStorage.getItem(PREVIEW_INVITE_TOKEN_KEY)
  } catch {
    return null
  }
}

/** Whether the signed-in account is an invited-lawyer-preview guest, or a signed-up-but-
 * unverified lawyer who came through one (ilovelawyer-api's User.previewOnly, until
 * verification clears it) — read-only everywhere the API enforces it already
 * (previewOnlyDenyWrites, planGate's read allowance). This is the app's own UI-side read of the
 * same flag, for the places that show a different message or default rather than let a write
 * 403: the trial banner/lock (reused here — see homepage/layout.tsx) and
 * useCanContributeToCase's loading default. `inviteToken` is only ever non-null for a genuine
 * preview guest, since a real account never had one stashed. */
export function usePreview(): { isPreview: boolean; inviteToken: string | null } {
  const { data } = useCurrentUserQuery()
  const isPreview = !!data?.previewOnly
  return { isPreview, inviteToken: isPreview ? readPreviewInviteToken() : null }
}
