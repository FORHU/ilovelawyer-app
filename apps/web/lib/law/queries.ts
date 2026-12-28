import { queryOptions, useInfiniteQuery, useQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/fetch"

// Wire values the API accepts for `category`. PH = juris.ph dataset names; UK and KR = the
// LawSourceProvider wire categories (ilovelawyer-api's legal/law-source/uk and /kr).
export type LawCategoryParam =
  | "jurisprudence"
  | "republic-acts"
  | "uk-case-law"
  | "uk-legislation"
  | "kr-case-law"
  | "kr-legislation"

// Facet vocabularies the API accepts for /api/law/browse — mirror the juris.ph browse pages.
// `caseType` is jurisprudence-only.
export const LAW_CASE_TYPES = [
  "Criminal",
  "Civil",
  "Administrative",
  "Labor",
  "Constitutional",
] as const
export const LAW_TOPICS = [
  "criminal",
  "civil",
  "labor",
  "constitutional",
  "administrative",
  "taxation",
  "family",
  "election",
  "environmental",
  "corporate",
] as const
export type LawCaseType = (typeof LAW_CASE_TYPES)[number]
export type LawTopic = (typeof LAW_TOPICS)[number]

// UK case-law browse facet — court slugs the API's UkLawSourceProvider accepts on `?court=`.
// Keep in sync with ilovelawyer-api's legal/law-source/uk/uk-law-vocab.ts (NI courts excluded —
// TNA's atom feed rejects them).
export const UK_COURTS = [
  "uksc",
  "ukpc",
  "ewca/civ",
  "ewca/crim",
  "ewhc/admin",
  "ewhc/kb",
  "ewhc/ch",
  "ewhc/comm",
  "ewhc/fam",
  "ewhc/tcc",
  "ewhc/ipec",
  "ewhc/pat",
  "ewhc/scco",
  "ewhc/admlty",
  "ewcop",
  "ewfc",
  "eat",
  "ukut/iac",
  "ukut/aac",
  "ukut/tcc",
  "ukut/lc",
  "ukftt/tc",
  "ukftt/grc",
  "ukist",
] as const
export type UkCourt = (typeof UK_COURTS)[number]

// KR case-law facet — the court names the API's KrLawSourceProvider accepts on `?court=` (law.go.kr
// filters on the exact name). Keep in sync with ilovelawyer-api's legal/law-source/kr/kr-law-vocab.ts.
export const KR_COURTS = [
  "대법원",
  "서울고등법원",
  "부산고등법원",
  "대구고등법원",
  "광주고등법원",
  "대전고등법원",
  "수원고등법원",
  "특허법원",
  "서울행정법원",
  "서울가정법원",
  "서울중앙지방법원",
  "서울동부지방법원",
  "수원지방법원",
  "인천지방법원",
  "부산지방법원",
] as const
export type KrCourt = (typeof KR_COURTS)[number]

/** The longest search the API takes (LAW_QUERY_MAX_LENGTH in ilovelawyer-api's
 * validation/law.validation.ts): keep them the same. The search box stops here, so a longer
 * search is never sent only to be refused. */
export const LAW_QUERY_MAX_LENGTH = 300

// ── A hit from GET /api/law/search (juris.ph item shape + our annotations) ────
// Same payload the admin panel consumes — the app route (law.route.ts) is just a
// non-admin, PH-tenant-gated entry point to the same LawSvc.search.
export interface LawSearchItem {
  id: string
  score?: number
  year?: number | null
  tags?: string[]
  url: string
  pdf_url?: string | null
  source_url?: string | null
  // jurisprudence
  case_number?: string
  case_title?: string
  case_type?: string
  division?: string
  ponente?: string
  decision_date?: string
  facts?: string
  disposition?: string
  legal_rules_cited?: string[]
  // republic-acts
  ra_number?: string
  title?: string
  summary?: string
  // our annotations
  stored_id: string
  stored: boolean
}

export interface LawSearchResult {
  items: LawSearchItem[]
  meta: {
    dataset: LawCategoryParam
    query: string
    limit: number
    count: number
    /** "cache" — served from our own stored rows; "juris.ph" — fetched live and written through. */
    source: "juris.ph" | "cache" | "uk-legal-mcp" | string
  }
  /** Opaque token for the next page, or null/absent when this search has no more pages. */
  cursor?: string | null
  notice: string
}

export interface LawBrowseResult {
  items: LawSearchItem[]
  meta: {
    dataset: LawCategoryParam
    limit: number
    count: number
    hasMore: boolean
  }
  /** Opaque token for the next page, or null at the end of results. */
  cursor: string | null
  notice: string
}

/**
 * Facet browse over juris.ph (no free-text query) — the default Library view. 20 rows per
 * page, "Load more" follows the opaque cursor. PH-tenant only (API answers 501 otherwise);
 * pass `enabled: false` for non-PH orgs and while a search is showing.
 */
export function useLawBrowseInfiniteQuery(params: {
  category: LawCategoryParam
  caseType?: LawCaseType
  topics: LawTopic[]
  /** A court filter (UK slugs or KR court names); empty means all courts. */
  courts: string[]
  year?: number
  enabled: boolean
}) {
  const { category, caseType, topics, courts, year, enabled } = params
  const sortedTopics = [...topics].sort()
  const sortedCourts = [...courts].sort()

  return useInfiniteQuery({
    queryKey: [
      "law",
      "browse",
      { category, caseType, topics: sortedTopics, courts: sortedCourts, year },
    ],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => {
      const p = new URLSearchParams({ category })
      if (caseType) p.set("caseType", caseType)
      if (sortedTopics.length) p.set("topics", sortedTopics.join(","))
      if (sortedCourts.length) p.set("court", sortedCourts.join(","))
      if (year) p.set("year", String(year))
      if (pageParam) p.set("cursor", pageParam)
      return apiFetch<LawBrowseResult>(`/api/law/browse?${p.toString()}`)
    },
    getNextPageParam: (last) => last.cursor ?? undefined,
    enabled,
  })
}

// ── One document (GET /api/law/document) — the detail page ───────────────────
export interface LawSection {
  title?: string
  summary?: string
}

export interface LawDocument {
  item: {
    id: string
    stored_id: string
    dataset: LawCategoryParam
    title: string
    reference: string | null
    year: number | null
    tags: string[]
    case_type: string | null
    division: string | null
    ponente: string | null
    decision_date: string | null
    facts: string | null
    disposition: string | null
    summary: string | null
    legal_rules_cited: string[]
    pdf_url: string | null
    source_url: string | null
    juris_url: string
    /** Verbatim document text, PDF-extracted on first view. Null when no source url exists,
     * extraction failed, or (UK tenant) this pipeline doesn't apply. */
    full_text: string | null
  }
  detail: {
    /** false only when juris.ph was unreachable and we fell back to a base row without detail. */
    fetched: boolean
    keywords: string[]
    sections: LawSection[] | null
    key_provisions: string[]
    date_enacted: string | null
    /** KR statutes: this version's 공포일 / 시행일, as the API formats them ("2026.07.01").
     * Optional so a response from an API that predates them still type-checks. */
    date_promulgated?: string | null
    date_effective?: string | null
    legislative_agenda_purpose: string | null
    affected_laws_amendments: string | null
    principal_authors: string | null
    co_authors: string | null
    procedural_history: string | null
    court_reasoning: string | null
    legal_issues: string[]
    parties: unknown[] | null
    judges: { name?: string; role?: string }[] | null
    sanctions_and_penalties: unknown[] | null
    related_cases_cited: string[]
    cited_gr_numbers: string[]
    cited_ra_numbers: string[]
    /** KR decisions: "nts" when law.go.kr forwards the decision to the National Tax Service's
     * 국세법령정보시스템 and holds no text for it; source_url opens it there. Optional so an older
     * API's answer still type-checks. */
    full_text_publisher?: "nts" | null
  }
  source: "juris.ph" | "cache" | "uk-legal-mcp" | string
  notice: string
}

// ── GET /api/law/preview — the chat citation hover card ─────────────────────
// A deliberately small, DB-only sibling of /api/law/document (no full text, no upstream fetch),
// since it runs on hover. Same `(category, id)` pair — see parseLibraryHref.
export interface LawPreview {
  title: string
  reference: string | null
  year: number | null
  court: string | null
  /** ≤ 280 chars, already truncated at a word boundary by the API. */
  snippet: string | null
}

/** Options rather than a hook so CitationLink can prefetchQuery the same key on pointerenter,
 * during the hover-open delay, before the card that reads it mounts. A stored law never
 * changes, so it's never refetched while cached. */
export function lawPreviewQueryOptions(category: LawCategoryParam, id: string) {
  return queryOptions({
    queryKey: ["law", "preview", category, id],
    queryFn: () =>
      apiFetch<LawPreview>(
        `/api/law/preview?category=${category}&id=${encodeURIComponent(id)}`
      ),
    // A preview with no snippet may just mean the API's first-time detail fill for that document
    // is still finishing — refetch it on the next hover instead of caching the empty card.
    staleTime: (query) => (query.state.data?.snippet ? Infinity : 0),
    gcTime: 30 * 60 * 1000,
    retry: 1,
  })
}

/**
 * One law document by its juris id. Local-first *with detail* on the API: a stored row that
 * already has its full `retrieve` payload is served from the DB, otherwise juris.ph fills it
 * in and stores it. PH-tenant only (501 otherwise).
 */
export function useLawDocumentQuery(params: {
  category: LawCategoryParam
  id: string
}) {
  const { category, id } = params
  return useQuery({
    queryKey: ["law", "document", category, id],
    queryFn: () =>
      apiFetch<LawDocument>(
        `/api/law/document?category=${category}&id=${encodeURIComponent(id)}`
      ),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  })
}

/**
 * Library search (PH: juris.ph, UK: UK Legal MCP). Paged like browse — 20 per page, "next"
 * follows the opaque `cursor` — for UK case law; PH and UK legislation return one page with no
 * cursor (juris.ph caps a search at 10 results and has no offset; legislation_search has no
 * pagination). Only enable it for a PH or UK org (the API answers 501 otherwise). A query
 * rather than a mutation so coming back from a judgment to the same `?q=` is served from cache
 * instead of re-running the search.
 */
export function useLawSearchInfiniteQuery(params: {
  category: LawCategoryParam
  q: string
  /** UK and KR case law — narrows the search to these courts; empty means all courts. */
  courts?: string[]
  limit?: number
  enabled: boolean
}) {
  const { category, q, limit = 20, enabled } = params
  const sortedCourts = [...(params.courts ?? [])].sort()
  return useInfiniteQuery({
    queryKey: ["law", "search", { category, q, courts: sortedCourts, limit }],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => {
      const p = new URLSearchParams({ category, q, limit: String(limit) })
      if (sortedCourts.length) p.set("court", sortedCourts.join(","))
      if (pageParam) p.set("cursor", pageParam)
      return apiFetch<LawSearchResult>(`/api/law/search?${p.toString()}`)
    },
    getNextPageParam: (last) => last.cursor ?? undefined,
    enabled: enabled && !!q,
    staleTime: 5 * 60 * 1000,
  })
}
