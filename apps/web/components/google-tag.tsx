"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { gtmIdFor } from "@/lib/google-tag"
import { useCookieConsentStore } from "@/lib/store/cookie-consent.store"

const SCRIPT_ID = "google-tag"

function loadTag(gtmId: string) {
  if (document.getElementById(SCRIPT_ID)) return
  const w = window as unknown as { dataLayer?: unknown[] }
  const dataLayer = (w.dataLayer ??= [])
  function gtag(..._args: unknown[]) {
    // Google's tag only recognises the `arguments` object, not an array.
    dataLayer.push(arguments)
  }
  dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" })
  gtag("js", new Date())
  const script = document.createElement("script")
  script.id = SCRIPT_ID
  script.async = true
  script.src = `https://www.googletagmanager.com/gtm.js?id=${gtmId}`
  document.head.appendChild(script)
}

// Loads only after the visitor accepts analytics cookies (CookieConsentBanner); until then nothing
// is requested from Google.
export function GoogleTag() {
  const pathname = usePathname()
  const consent = useCookieConsentStore((s) => s.consent)
  const hydrate = useCookieConsentStore((s) => s.hydrate)

  React.useEffect(() => hydrate(), [hydrate])

  React.useEffect(() => {
    if (consent === undefined) return
    const gtmId = gtmIdFor(window.location.hostname, pathname)
    if (gtmId && consent === "granted") loadTag(gtmId)
    // A loaded script survives in-app navigation and withdrawn consent; a full reload is the only way to drop it.
    else if (document.getElementById(SCRIPT_ID)) window.location.reload()
  }, [pathname, consent])

  return null
}
