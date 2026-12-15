import { create } from "zustand"
import {
  analyticsCookieNames,
  consentCookieString,
  expireCookieStrings,
  readConsent,
  type AnalyticsConsent,
} from "@/lib/cookie-consent"

interface CookieConsentState {
  /** undefined until hydrate() has read the cookie, so neither the banner nor the tag acts on a guess. */
  consent: AnalyticsConsent | undefined
  /** Reopened from "Cookie settings" after a choice was made. */
  settingsOpen: boolean
  hydrate: () => void
  choose: (choice: "granted" | "denied") => void
  openSettings: () => void
}

// Starts unread so server-rendered markup and the client's first render agree; GoogleTag calls
// hydrate() after mount. Same idea as confidence-view.store.ts.
export const useCookieConsentStore = create<CookieConsentState>((set) => ({
  consent: undefined,
  settingsOpen: false,
  hydrate: () => set({ consent: readConsent(document.cookie) }),
  choose: (choice) => {
    document.cookie = consentCookieString(choice, location.protocol === "https:")
    if (choice === "denied") {
      for (const name of analyticsCookieNames(document.cookie)) {
        for (const expired of expireCookieStrings(name, location.hostname)) document.cookie = expired
      }
    }
    set({ consent: choice, settingsOpen: false })
  },
  openSettings: () => set({ settingsOpen: true }),
}))
