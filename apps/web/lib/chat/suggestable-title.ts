/** Whether a past consultation title is fit to reuse as an empty-state suggested prompt. Titles
 * are model-generated as "[Legal Area]: [Specific Issue]", but ones saved before the API
 * validated them can be upstream error text ("[Error] Error code: 429 ...", saved when the model
 * was rate-limited) or an off-format echo of a non-legal message. Mirrors ilovelawyer-api's
 * ChatSvc.isValidTitle. */
export function isSuggestableTitle(title: string): boolean {
  const t = title.trim()
  if (!t || /^\[?error\]?/i.test(t)) return false
  return /^[^:]{2,}:\s*\S/.test(t)
}

/** Hangul: the syllables, the Jamo blocks and the compatibility Jamo. */
const HANGUL = /[ᄀ-ᇿ㄰-㆏ꥠ-꥿가-힣]/

/**
 * Whether a saved title reads in the language the app is being shown in. A title is written once,
 * in the language of the message that started the consultation (the API's chat-title prompt), and
 * never translated — so on a switch to English a Korean one would sit among English chips, and the
 * other way round (#1185). Script is all there is to go on: a title with any Hangul in it is the
 * Korean one. English and Tagalog share an alphabet, so neither is told from the other here; only
 * Korean is kept apart.
 */
export function isTitleInLanguage(title: string, language: string | undefined): boolean {
  return HANGUL.test(title) === !!language?.toLowerCase().startsWith("ko")
}
