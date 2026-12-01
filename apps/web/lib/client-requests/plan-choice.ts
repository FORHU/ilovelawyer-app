import type { ClientRequestProfile } from "./profile"

export const requestInboxPath = "/homepage/client-requests"

export function isRequestInboxPath(path: string) {
  return /^\/homepage\/client-requests(?:\/[^/]+)?\/?$/.test(path)
}

export function hasFreeKrRequestAccess(profile: Pick<ClientRequestProfile, "country" | "verification"> | undefined) {
  return profile?.country === "KR" && profile.verification.status === "VERIFIED"
}
