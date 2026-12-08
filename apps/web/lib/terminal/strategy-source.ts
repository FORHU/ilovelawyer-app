import type { SceneDetail } from "@/lib/terminal/types"

/** The case document a Case Strategy item's source opens, like a timeline row's source: by id, and
 * for a scene gap at the page and passage the scene was drawn from. */
export interface StrategySourceDoc {
  docId: string
  name: string
  page: number | null
  quote: string | null
}

interface StrategySourceItem {
  sourceLabel: string | null
  sourceKind?: string | null
  sourceKey?: string | null
}

const stripExtension = (name: string) => name.replace(/\.[a-z0-9]{2,5}$/i, "")
const squash = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "")

/** The one case document a written name means, or undefined. Exact (any case) first, then the same
 * letters and digits with or without the extension — the model often drops the extension or
 * changes punctuation — and only when exactly one document matches. */
function documentByName<T extends { id: string; name: string }>(value: string, documents: readonly T[]): T | undefined {
  const lower = value.trim().toLowerCase()
  if (!lower) return undefined
  const exact = documents.find((d) => d.name.trim().toLowerCase() === lower)
  if (exact) return exact
  const key = squash(value)
  if (!key) return undefined
  const loose = documents.filter((d) => squash(d.name) === key || squash(stripExtension(d.name)) === key)
  return loose.length === 1 ? loose[0] : undefined
}

/**
 * Where a Case Strategy item's "Source:" line points, or null when it names no case document:
 * - a scene gap (`sourceKind` SCENE) opens the scene's first verified source, at its page and quote;
 * - an AI item's `sourceLabel` is the file name as the model wrote it — matched to the case's
 *   documents, also as the prompt's list line ("`D3` — ledger.xlsx");
 * - a to-do sent from another pane (FINDING, DAMAGE, WITNESS_NEED) names that pane's entry, not a file.
 */
export function resolveStrategySource<T extends { id: string; name: string }>(
  item: StrategySourceItem,
  documents: readonly T[],
  scenes: readonly SceneDetail[] | null | undefined,
): StrategySourceDoc | null {
  if (item.sourceKind === "SCENE") {
    const scene = scenes?.find((s) => String(s.index) === item.sourceKey)
    const refs = scene?.sourceRefs ?? []
    for (const ref of [...refs.filter((r) => r.verified), ...refs.filter((r) => !r.verified)]) {
      const doc = documents.find((d) => d.id === ref.docId)
      if (doc) return { docId: doc.id, name: doc.name, page: ref.page, quote: ref.quote }
    }
    return null
  }
  if (item.sourceKind || !item.sourceLabel) return null

  const cleaned = item.sourceLabel.replace(/`/g, "").trim()
  for (const candidate of [cleaned, ...cleaned.split(/\s+[—–-]\s+/)]) {
    const doc = documentByName(candidate, documents)
    if (doc) return { docId: doc.id, name: doc.name, page: null, quote: null }
  }
  return null
}
