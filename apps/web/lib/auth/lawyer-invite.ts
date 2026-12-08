import { useQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/fetch"

/** An admin's invitation to join as a solo lawyer, with a free trial (ilovelawyer-api's
 * LawyerInviteSvc, docs/adr/0023). The invite is accepted by verifying the invited email on its
 * site, not by this token: the token only lets the sign-up page show the invite and fix the email. */
export type LawyerInviteStatus = "valid" | "expired" | "revoked" | "accepted"

export interface LawyerInviteLookup {
  status: LawyerInviteStatus
  email: string
  /** The site's code ("UK", "PH", "KR") and name. */
  site: string
  siteName: string
  /** The free trial the admin chose, in days. It starts once the application is in. */
  trialDays: number
}

/** The sign-up link's query parameter (LAWYER_INVITE_SIGNUP_PARAM on the API). */
export const LAWYER_INVITE_PARAM = "lawyerInvite"

/** GET /api/lawyer-invites/:token: public and rate-limited. Like the case-lawyer invite lookup, a
 * 401 here would be unexpected, so it never tries a refresh. */
export function fetchLawyerInvite(token: string): Promise<LawyerInviteLookup> {
  return apiFetch<LawyerInviteLookup>(`/api/lawyer-invites/${encodeURIComponent(token)}`, { skipAuthRefresh: true })
}

/** Looks up a `?lawyerInvite=` link for the sign-up banner. Never fires without a token. */
export function useLawyerInviteLookupQuery(token: string | undefined) {
  return useQuery({
    queryKey: ["lawyer-invite", token],
    queryFn: () => fetchLawyerInvite(token as string),
    enabled: !!token,
    retry: false,
    staleTime: Infinity,
  })
}
