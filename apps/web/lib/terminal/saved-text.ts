/** On a KR case the API sends the panes' AI-written text in the app's language, with the text as it
 * is saved in `originalText` on each translated row (ilovelawyer-api#963). An edit box opens on the
 * saved text, so saving an edit never replaces the original with its translation. */
export type WithOriginalText = { originalText?: Record<string, string | string[]> }

/** `row` with its saved text in place of any translation. Shown text stays on `row` itself. */
export function withSavedText<T extends object>(row: T): T {
  const original = (row as WithOriginalText).originalText
  return original ? { ...row, ...original } : row
}

/** One field as saved. */
export function savedText<T extends object, K extends keyof T>(row: T, field: K): T[K] {
  return withSavedText(row)[field]
}
