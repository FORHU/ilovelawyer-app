import type { RedactionCounts, RedactionType } from "./queries"

/** Display order, and the i18n key (case-portfolio's aiRedactions.types) for each kind. */
export const REDACTION_ORDER: RedactionType[] = ["PHILSYS", "TIN", "SSS", "PHILHEALTH", "PAGIBIG", "KR_RESIDENT"]

/** "2 TIN, 1 SSS", or null when nothing was hidden. `label` turns a kind and its count into words. */
export function formatRedactionCounts(
  counts: RedactionCounts | undefined | null,
  label: (type: RedactionType, count: number) => string
): string | null {
  if (!counts) return null
  const parts = REDACTION_ORDER.filter((type) => (counts[type] ?? 0) > 0).map((type) => label(type, counts[type] as number))
  return parts.length ? parts.join(", ") : null
}

/** Total of every kind. */
export function redactionTotal(counts: RedactionCounts | undefined | null): number {
  return counts ? Object.values(counts).reduce((sum, n) => sum + (n ?? 0), 0) : 0
}
