import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { apiFetch, apiFetchRaw } from "@/lib/fetch"
import { organizationKeys, userKeys } from "@/lib/query-keys"
import { useAuthStore } from "@/lib/store/auth.store"
import type { OrganizationMemberRecord } from "@/lib/organizations/queries"
import type { PlanGateState } from "@/lib/user/plan-gate"

// Mirrors ACCOUNT_DELETION_GRACE_PERIOD_DAYS on the API — the account is only ever actually
// hard-deleted server-side, this is just for showing the scheduled date before a refetch.
export const ACCOUNT_DELETION_GRACE_PERIOD_DAYS = 30

export interface CurrentUser {
  lawyerTerms?: { site: "UK" | "PH"; version: string; required: boolean } | null
  lawyerAddendum?: { required: boolean; version: string | null; acceptedAt: string | null }
  privacyNoticeNeedsReview?: boolean
  privacyNoticeCurrentVersion?: string | null
  tenant?: { code: string } | null
  id: string
  username: string
  email: string
  name: string | null
  approvalStatus: "PENDING" | "ACTIVE" | "DENIED" | "BLOCKED"
  denialReason: string | null
  createdAt: string
  lastLoginAt: string | null
  deletionRequestedAt: string | null
  hasPassword: boolean
  /** Same-origin /files/<token> image, or null → show initials. Google signups start with
   * their Google photo; email signups start with null. */
  avatarUrl: string | null
  /** A Google Calendar grant is stored (Connect Google Calendar on the profile page). */
  googleCalendarConnected: boolean
  /** Set only for a landing-page trial guest: when the trial ends, and how many of its AI answers
   * are left (the API owns the limit). Null for a real account. */
  trialExpiresAt: string | null
  trialMessagesLeft: number | null
  /** An invited-lawyer-preview guest, or a signed-up-but-unverified lawyer who came through one,
   * until verification clears it (ilovelawyer-api's User.previewOnly). Read-only everywhere the
   * API enforces it already (previewOnlyDenyWrites, planGate's read allowance); usePreview wraps
   * this for the app's own UI-side read-only treatment. */
  previewOnly: boolean
  /** The free AI credit (USD) the account got at sign-up; null for accounts created before it existed. */
  freeCreditUsd?: number | null
  /** Account setup after sign-up (/onboarding) was finished or skipped. Null: the protected
   * layout sends the lawyer to /onboarding. */
  setupCompletedAt: string | null
  /** When the lawyer chose to work solo (or left their firm). A solo lawyer has no organization:
   * their work is in their own workspace (see ownWorkspace in lib/store/auth.store). */
  soloChosenAt: string | null
  /** Verify before plan (ilovelawyer-api's PlanGateSvc): only GET /me and the setup-complete and
   * solo responses carry it; the other updates below keep the cached one. */
  planGate?: PlanGateState
  /** An admin's lawyer invitation was accepted (ilovelawyer-api's LawyerInviteSvc, docs/adr/0023):
   * a solo lawyer whose first application is approved when they submit it, which starts their trial. */
  invited?: boolean
}

export function useMarkPrivacyNoticeSeen() {
  const cache = useQueryClient()
  return useMutation({
    mutationFn: ({ version }: { userId: string; version: string }) =>
      apiFetch<Pick<CurrentUser, "privacyNoticeNeedsReview" | "privacyNoticeCurrentVersion">>(
        "/api/users/me/privacy-notice-seen", { method: "POST", body: JSON.stringify({ version }) }),
    onSuccess: (notice, { userId, version }) => cache.setQueryData<CurrentUser>(userKeys.me(), (user) =>
      user?.id === userId && user.privacyNoticeCurrentVersion === version ? { ...user, ...notice } : user),
    onError: (_error, { userId }) => {
      if (cache.getQueryData<CurrentUser>(userKeys.me())?.id === userId) {
        return cache.invalidateQueries({ queryKey: userKeys.me(), exact: true })
      }
    },
    retry: false,
  })
}

/** Puts an updated account in the cache, keeping what only GET /me carries (planGate). */
function mergeMe(old: CurrentUser | undefined, updated: CurrentUser): CurrentUser {
  return { ...old, ...updated, planGate: updated.planGate ?? old?.planGate }
}

/** Fetches the signed-in user's full profile — login/refresh only return tokens, not user data. */
export function useCurrentUserQuery() {
  const accessToken = useAuthStore((s) => s.accessToken)

  return useQuery({
    queryKey: userKeys.me(),
    queryFn: () => apiFetch<CurrentUser>("/api/users/me"),
    enabled: !!accessToken,
    // A trial guest's answers-left count follows each message they send (see lib/trial.ts).
    refetchInterval: (query) => (query.state.data?.trialExpiresAt ? 10_000 : false),
  })
}

/** Marks account setup done (finished or skipped), so /onboarding isn't shown again. */
export function useCompleteSetupMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => apiFetch<CurrentUser>("/api/users/me/setup/complete", { method: "POST" }),
    onSuccess: (updated) => queryClient.setQueryData<CurrentUser>(userKeys.me(), (old) => mergeMe(old, updated)),
  })
}

/** The lawyer works solo: no organization is created (ilovelawyer-api's POST /users/me/solo). */
export function useChooseSoloMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => apiFetch<CurrentUser>("/api/users/me/solo", { method: "POST" }),
    onSuccess: (updated) => queryClient.setQueryData<CurrentUser>(userKeys.me(), (old) => mergeMe(old, updated)),
  })
}

export function useUpdateCurrentUserMutation() {
  const queryClient = useQueryClient()
  const updateStoreUser = useAuthStore((s) => s.updateUser)

  return useMutation({
    mutationFn: (data: { name?: string; username?: string }) =>
      apiFetch<CurrentUser>("/api/users/me", {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData<CurrentUser>(userKeys.me(), (old) => mergeMe(old, updated))
      // The profile page reads from the query cache above and updates on its own, but
      // the header's account menu reads the auth store's own copy of the user — without
      // this it keeps showing the pre-edit name/username until the next full login.
      updateStoreUser({ username: updated.username, name: updated.name })
      // Org member lists embed a snapshot of `user` from whenever they were last fetched
      // (e.g. the Organization page's Members list), so they'd otherwise keep showing the
      // pre-edit name/username until that list happens to refetch. Patch every cached
      // members list in place — cheap, and instant instead of waiting on a refetch.
      queryClient.setQueriesData<OrganizationMemberRecord[]>(
        { queryKey: organizationKeys.all, predicate: (query) => query.queryKey.at(-1) === "members" },
        (members) =>
          members?.map((m) =>
            m.userId === updated.id ? { ...m, user: { ...m.user, name: updated.name, username: updated.username } } : m,
          ),
      )
    },
  })
}

/** Every avatar change returns the full /me shape — apply it everywhere the avatar shows: the
 * /me cache (profile page), the auth store's copy (header) and cached org member lists. */
function useApplyAvatarChange() {
  const queryClient = useQueryClient()
  const updateStoreUser = useAuthStore((s) => s.updateUser)

  return (updated: CurrentUser) => {
    queryClient.setQueryData<CurrentUser>(userKeys.me(), (old) => mergeMe(old, updated))
    updateStoreUser({ avatarUrl: updated.avatarUrl })
    queryClient.setQueriesData<OrganizationMemberRecord[]>(
      { queryKey: organizationKeys.all, predicate: (query) => query.queryKey.at(-1) === "members" },
      (members) =>
        members?.map((m) => (m.userId === updated.id ? { ...m, user: { ...m.user, avatarUrl: updated.avatarUrl } } : m)),
    )
  }
}

/** Uploads a JPEG/PNG/WebP (≤ 2 MB, checked again server-side) as the user's avatar. */
export function useUploadAvatarMutation() {
  const applyAvatarChange = useApplyAvatarChange()

  return useMutation({
    mutationFn: (file: File) => {
      const body = new FormData()
      body.append("avatar", file)
      return apiFetch<CurrentUser>("/api/users/me/avatar", { method: "PUT", body })
    },
    onSuccess: applyAvatarChange,
  })
}

/** Back to initials. A Google signup's original photo does not come back. */
export function useRemoveAvatarMutation() {
  const applyAvatarChange = useApplyAvatarChange()

  return useMutation({
    mutationFn: () => apiFetch<CurrentUser>("/api/users/me/avatar", { method: "DELETE" }),
    onSuccess: applyAvatarChange,
  })
}

/** Sends the one-time code from the Google auth-code popup; the API exchanges it and stores the
 * refresh token encrypted. Separate from sign-in — never changes how the user signs in. */
export function useConnectGoogleCalendarMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (code: string) =>
      apiFetch<CurrentUser>("/api/users/me/google-calendar", { method: "POST", body: JSON.stringify({ code }) }),
    onSuccess: (updated) => queryClient.setQueryData<CurrentUser>(userKeys.me(), (old) => mergeMe(old, updated)),
  })
}

export function useDisconnectGoogleCalendarMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => apiFetch<CurrentUser>("/api/users/me/google-calendar", { method: "DELETE" }),
    onSuccess: (updated) => queryClient.setQueryData<CurrentUser>(userKeys.me(), (old) => mergeMe(old, updated)),
  })
}

export function useChangePasswordMutation() {
  return useMutation({
    mutationFn: (data: { currentPassword: string; newPassword: string }) =>
      apiFetch<{ message: string }>("/api/users/me/change-password", {
        method: "POST",
        body: JSON.stringify(data),
      }),
  })
}

/** Downloads a zip of everything the API holds about the signed-in user: a readable PDF summary,
 * the complete record as JSON, and their uploaded files. Password accounts must send their
 * password; Google SSO accounts send none. The file is built by the API and saved by the browser. */
export function useExportMyDataMutation() {
  return useMutation({
    mutationFn: async (password?: string) => {
      const res = await apiFetchRaw("/api/users/me/export", { method: "POST", body: JSON.stringify({ password }) })
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = `ilovelawyer-my-data-${new Date().toISOString().slice(0, 10)}.zip`
      document.body.appendChild(link)
      link.click()
      link.remove()
      // Revoked on the next turn so the browser has already started reading the blob.
      setTimeout(() => URL.revokeObjectURL(url), 0)
    },
  })
}

/** Requests account deletion — this starts the grace period rather than deleting immediately,
 * so the session stays valid and the request can still be cancelled (useCancelDeletionMutation)
 * up until the API's AccountDeletionQueue performs the actual hard delete. */
export function useDeleteAccountMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    // The API requires the password for password accounts; Google SSO accounts send none.
    mutationFn: (password?: string) =>
      apiFetch<CurrentUser>("/api/users/me", { method: "DELETE", body: JSON.stringify({ password }) }),
    onSuccess: (updated) => queryClient.setQueryData<CurrentUser>(userKeys.me(), (old) => mergeMe(old, updated)),
  })
}

export function useCancelDeletionMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => apiFetch<CurrentUser>("/api/users/me/cancel-deletion", { method: "POST" }),
    onSuccess: (updated) => queryClient.setQueryData<CurrentUser>(userKeys.me(), (old) => mergeMe(old, updated)),
  })
}

export type ConsentPurpose = "TERMS_OF_SERVICE" | "AI_PROCESSING"

export interface ConsentState {
  purpose: ConsentPurpose
  status: "granted" | "withdrawn" | "not_set"
}

/** The signed-in user's answer for each consent purpose. */
export function useConsentsQuery() {
  const accessToken = useAuthStore((s) => s.accessToken)

  return useQuery({
    queryKey: userKeys.consents(),
    queryFn: () => apiFetch<ConsentState[]>("/api/consents"),
    enabled: !!accessToken,
  })
}

/** True until the first-login AI processing question is out of the way: while the answer is still
 * loading, and while it's unanswered (AiConsentPrompt is showing). Anything that starts on its own
 * over the page, like a first-visit tour, waits for this. A failed lookup shows no prompt, so it
 * doesn't hold anything back either. */
export function useAiConsentPending() {
  const consents = useConsentsQuery()
  if (consents.isLoading) return true
  return consents.data?.find((c) => c.purpose === "AI_PROCESSING")?.status === "not_set"
}

/** Grants or withdraws one purpose. The API returns the full updated list. */
export function useSetConsentMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ purpose, granted, source }: { purpose: ConsentPurpose; granted: boolean; source?: "settings" | "first_login" }) =>
      apiFetch<ConsentState[]>(`/api/consents/${purpose}`, {
        method: "PUT",
        body: JSON.stringify({ granted, source }),
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(userKeys.consents(), updated)
    },
  })
}
