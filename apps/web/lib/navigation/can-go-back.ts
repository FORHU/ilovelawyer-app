/** What the browser tells us about this tab's history; split out so the decision is testable. */
export interface HistoryHints {
  /** The Navigation API's `canGoBack`, where supported. It only counts same-origin entries. */
  navigationCanGoBack?: boolean
  historyLength: number
  referrer: string
  origin: string
}

/**
 * Whether going back would stay on this site. A page opened in a new tab or typed into the address
 * bar has nowhere in-app to go back to, and `history.back()` there would do nothing or leave the site.
 *
 * Prefers the Navigation API (same-origin entries only). Without it, a tab with prior entries counts
 * only if it was opened from this site — `history.length` alone also counts other sites visited
 * earlier in the tab.
 */
export function canGoBackInApp({ navigationCanGoBack, historyLength, referrer, origin }: HistoryHints): boolean {
  if (typeof navigationCanGoBack === "boolean") return navigationCanGoBack
  if (historyLength <= 1) return false
  return referrer !== "" && referrer.startsWith(`${origin}/`)
}

export function readHistoryHints(): HistoryHints {
  const nav = (window as unknown as { navigation?: { canGoBack?: boolean } }).navigation
  return {
    navigationCanGoBack: nav?.canGoBack,
    historyLength: window.history.length,
    referrer: document.referrer,
    origin: window.location.origin,
  }
}
