import { GTM_HOSTS, GTM_ID } from "@/config/google-tags"
import { PUBLIC_FOOTER_PATHS } from "@/config/public-footer-pages"

const PUBLIC_PATHS = new Set(["/", "/privacy", "/terms", ...PUBLIC_FOOTER_PATHS])

// An allow-list, so login, invite, shared-file and signed-in pages never reach Google.
export function gtmIdFor(hostname: string, pathname: string): string | undefined {
  return GTM_HOSTS.has(hostname) && PUBLIC_PATHS.has(pathname) ? GTM_ID : undefined
}
