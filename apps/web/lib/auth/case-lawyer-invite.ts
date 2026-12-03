import { useMutation, useQuery } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { apiFetch } from "@/lib/fetch"
import { useAuthStore } from "@/lib/store/auth.store"
import { storePreviewInviteToken } from "@/lib/preview"

export type CaseLawyerInviteStatus = "valid" | "expired" | "revoked" | "accepted"

export interface CaseLawyerInviteLookup {
  status: CaseLawyerInviteStatus
  clientFirstName: string
  caseName: string
  email: string | null
}

/** GET /api/case-lawyer-invites/:token (Task 5 on ilovelawyer-api) — public, no session needed.
 * `skipAuthRefresh` mirrors useValidateResetTokenQuery's existing convention for an
 * unauthenticated lookup: a 401 here is unexpected and must not trigger a refresh attempt. */
export function fetchCaseLawyerInvite(token: string): Promise<CaseLawyerInviteLookup> {
  return apiFetch<CaseLawyerInviteLookup>(`/api/case-lawyer-invites/${encodeURIComponent(token)}`, {
    skipAuthRefresh: true,
  })
}

/** Backs Task 12's post-auth invite banner: looks up what a `?caseInviteToken=` link points to
 * before the user signs in. Never fires without a token — there's nothing to look up, and an
 * empty-string path segment would just 404. */
export function useCaseLawyerInviteLookupQuery(token: string | undefined) {
  return useQuery({
    queryKey: ["case-lawyer-invite", token],
    queryFn: () => fetchCaseLawyerInvite(token as string),
    enabled: !!token,
    retry: false,
  })
}

/** POST /api/case-lawyer-invites/:token/preview (invited-lawyer-preview, T5/T12): builds or
 * reuses the invited lawyer's read-only preview and signs the browser in as the guest — same
 * shape as useStartTrialMutation, just with no `user` in the body (startPreview never built one
 * on the API side; ProtectedLayout's CurrentUserSync fetches it from /api/users/me once
 * `accessToken` is set, same as any other fresh sign-in with no cached user). The refresh cookie
 * is set by the API response itself (now that /api/case-lawyer-invites/:token/preview is in
 * lib/api-version.ts's cookie-proxied paths), not read here. */
export function useStartCaseLawyerInvitePreviewMutation(token: string) {
  const router = useRouter()
  const setAccessToken = useAuthStore((s) => s.setAccessToken)

  return useMutation({
    mutationFn: (email?: string) =>
      apiFetch<{ accessToken: string; caseId: string }>(`/api/case-lawyer-invites/${encodeURIComponent(token)}/preview`, {
        method: "POST",
        body: JSON.stringify(email ? { email } : {}),
        skipAuthRefresh: true,
      }),
    onSuccess: (data) => {
      storePreviewInviteToken(token)
      setAccessToken(data.accessToken)
      router.replace(`/homepage/terminal/${data.caseId}`)
    },
  })
}
