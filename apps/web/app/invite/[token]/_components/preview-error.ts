/** Maps a startPreview failure (ilovelawyer-api's CaseLawyerInviteCtrl.preview — the HttpError
 * `code` an apiFetch rejection carries) to the auth.json `invitePreview.*` key the screen shows.
 * `EMAIL_REQUIRED` is never shown as an error: it's the normal first-open state for a link
 * invite — the screen's own email form, not a failure — so it isn't in this map; a caller hitting
 * it besides that form is an invite that the initial lookup called "valid" that stopped being so
 * between the lookup and the submit, same race any other "valid" status can lose. */
const PREVIEW_ERROR_KEY: Record<string, string> = {
  INVITE_NOT_FOUND: "invitePreview.notFound",
  INVITE_ALREADY_USED: "invitePreview.unavailable",
  INVITE_EXPIRED: "invitePreview.unavailable",
  INVITE_REVOKED: "invitePreview.unavailable",
  INVITE_EMAIL_MISMATCH: "invitePreview.emailMismatch",
  CASE_NOT_FOUND: "invitePreview.notFound",
}

/** `undefined` input (no `code`, e.g. a network failure) falls back to the generic unavailable
 * message, same as an unrecognized code — a screen with nothing to show is worse than a slightly
 * imprecise one. */
export function previewErrorKey(code: string | undefined): string {
  return (code && PREVIEW_ERROR_KEY[code]) || "invitePreview.unavailable"
}
