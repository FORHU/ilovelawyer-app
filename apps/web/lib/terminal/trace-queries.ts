import { useQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/fetch"
import type { SupportedLanguage } from "@/lib/i18n/languages"
import { useLanguageStore } from "@/lib/store/language.store"
import type { TraceTurn, TraceTurnEvents } from "@/lib/terminal/types"

export const traceKeys = {
  all: ["terminal", "trace"] as const,
  turns: (caseId: string, language: SupportedLanguage) => [...traceKeys.all, "turns", caseId, language] as const,
  events: (caseId: string, turnId: string, language: SupportedLanguage) => [...traceKeys.all, "events", caseId, turnId, language] as const,
}

/** The API answers in this language where it has one (KR cases), so each language is its own query. */
const inLanguage = (language: SupportedLanguage) => ({ headers: { "X-App-Language": language } })

/** What to show while a query loads: what the same query already shows in the other language, so
 * switching the app's language never blanks the pane. Nothing from another case or run. */
export function whileSwitchingLanguage(queryKey: readonly unknown[]) {
  return <T>(previousData: T | undefined, previousQuery: { queryKey: readonly unknown[] } | undefined): T | undefined => {
    const previousKey = previousQuery?.queryKey
    return previousKey?.length === queryKey.length && queryKey.slice(0, -1).every((part, i) => part === previousKey[i]) ? previousData : undefined
  }
}

/** How often the turn list refreshes while the pane is open — a new question appears here within
 * a few seconds, which is what moves the pager onto it. */
const TURN_LIST_POLL_MS = 5_000
/** How often the newest turn's events refresh, so its steps appear as the answer is written, and any
 * turn's while its steps are being translated. */
const LIVE_EVENTS_POLL_MS = 2_000
/** A turn counts as still being written for this long after it started. Past it, its events are
 * fetched once and kept: an answer that takes longer than this has stopped being "live" anyway. */
const LIVE_WINDOW_MS = 5 * 60_000

export function isTurnLive(turn: Pick<TraceTurn, "startedAt">, now = Date.now()): boolean {
  return now - Date.parse(turn.startedAt) < LIVE_WINDOW_MS
}

/** Every traced turn of the case, oldest first, each attributed to the member who asked. */
export function useTraceTurnsQuery(caseId: string) {
  const language = useLanguageStore((state) => state.language)
  const queryKey = traceKeys.turns(caseId, language)
  return useQuery({
    queryKey,
    queryFn: async () => (await apiFetch<{ turns: TraceTurn[] }>(`/api/my-cases/${caseId}/trace/turns`, inLanguage(language))).turns,
    enabled: !!caseId,
    refetchInterval: TURN_LIST_POLL_MS,
    placeholderData: whileSwitchingLanguage(queryKey),
  })
}

export function eventsPollInterval(live: boolean, turn: Pick<TraceTurnEvents, "translation"> | undefined): number | false {
  return live || turn?.translation === "PENDING" ? LIVE_EVENTS_POLL_MS : false
}

/** One turn's events in order. `live` keeps polling for steps still being written. */
export function useTraceEventsQuery(caseId: string, turnId: string | undefined, live: boolean) {
  const language = useLanguageStore((state) => state.language)
  const queryKey = traceKeys.events(caseId, turnId ?? "", language)
  return useQuery({
    queryKey,
    queryFn: () => apiFetch<TraceTurnEvents>(`/api/my-cases/${caseId}/trace/turns/${encodeURIComponent(turnId!)}`, inLanguage(language)),
    enabled: !!caseId && !!turnId,
    refetchInterval: (query) => eventsPollInterval(live, query.state.data),
    placeholderData: whileSwitchingLanguage(queryKey),
  })
}
