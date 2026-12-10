/** Dot-separated runs of letters, digits and the symbols an address may contain, no leading,
 * trailing or doubled dots. `\p{L}\p{N}` keeps non-ASCII addresses valid, as the API does. */
const LOCAL_CHAR = "[\\p{L}\\p{N}!#$%&'*+/=?^_`{|}~-]"
const LOCAL_PART = `${LOCAL_CHAR}+(?:\\.${LOCAL_CHAR}+)*`
const DOMAIN_LABEL = String.raw`[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?`
const EMAIL = new RegExp(`^${LOCAL_PART}@${DOMAIN_LABEL}(?:\\.${DOMAIN_LABEL})+$`, "u")

/** Whether the notify email can be saved: empty (it's optional) or an address the API accepts.
 * Mirrors ilovelawyer-api's `Joi.string().email({ tlds: false }).allow("")` (src/validation/
 * event.validation.ts), which needs at least two domain segments, so `a@b` is refused. It may be
 * looser than Joi in rare cases; `appointmentSaveErrorKind` catches those after the save. */
export function isValidNotifyEmail(value: string): boolean {
  const email = value.trim()
  return email === "" || (email.length <= 254 && EMAIL.test(email))
}

export type AppointmentSaveErrorKind = "invalidEmail" | "generic"

/** What went wrong when saving an appointment failed, so the form can say it in its own words
 * instead of the API's. The API's 400 carries only Joi's `message` (event.controller.ts throws
 * `new HttpError(error.message, 400)`), so the email complaint is recognised by the field name
 * Joi quotes in it, or by the `INVALID_EMAIL` code once the API sends one. */
export function appointmentSaveErrorKind(err: unknown): AppointmentSaveErrorKind {
  if (typeof err !== "object" || err === null) return "generic"
  const { status, code, message } = err as { status?: unknown; code?: unknown; message?: unknown }
  if (status !== 400) return "generic"
  if (code === "INVALID_EMAIL") return "invalidEmail"
  if (typeof message === "string" && (message.includes('"clientEmail"') || message.includes('"client_email"'))) {
    return "invalidEmail"
  }
  return "generic"
}
