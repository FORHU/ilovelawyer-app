import { PUBLIC_FOOTER_PATHS } from "@/config/public-footer-pages"

// One line per site. A host that is not listed loads nothing and shows no banner.
const GTM_IDS: Record<string, string> = {
  "uk.ilovelawyer.com": "GTM-WPPH2K6G",
  "ph.ilovelawyer.com": "GTM-WCL68JPB",
  "kr.ilovelawyer.com": "GTM-MN536M8Z",
  // TEMP local check — revert before committing
  "ph-dev.ilovelawyer.local": "GTM-LOCALTEST",
  "uk-dev.ilovelawyer.local": "GTM-LOCALTEST",
  "kr-dev.ilovelawyer.local": "GTM-LOCALTEST",
}

const PUBLIC_PATHS = new Set(["/", "/privacy", "/terms", ...PUBLIC_FOOTER_PATHS])

// An allow-list, so login, invite, shared-file and signed-in pages never reach Google.
export function gtmIdFor(hostname: string, pathname: string): string | undefined {
  return PUBLIC_PATHS.has(pathname) ? GTM_IDS[hostname] : undefined
}
