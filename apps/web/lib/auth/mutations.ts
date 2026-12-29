import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"
import i18n from "@/lib/i18n/i18n"
import { apiFetch } from "@/lib/fetch"
import { useEnterSharedWorkspace } from "@/lib/organizations/mutations"
import { ownWorkspace, useAuthStore, type AuthUser } from "@/lib/store/auth.store"
import { useTourStore } from "@/lib/store/tour.store"
import { useConsultationDraftsStore } from "@/lib/store/consultation-drafts.store"
import { chatKeys } from "@/lib/query-keys"
import type { OrganizationWithRole, PendingInviteRecord, PortfolioRecord } from "@/lib/organizations/queries"

interface AuthTokensResponse {
  user: AuthUser
  accessToken: string
  /** True when this sign-in cancelled a scheduled account deletion (AuthSvc.restoreIfScheduled). */
  deletionCancelled?: boolean
}

/** What redeeming a `caseInviteToken` alongside verify-otp/login/google did — mirrors the API's
 * CaseLawyerInviteRedemptionSvc result shape (Task 8 on ilovelawyer-api): `null` when no token was
 * sent, `{ error }` for any redemption failure (not just the enumerated invite status codes), or
 * the created request/case ids on success. Consumed by Task 12's post-auth banner, not here. */
export type CaseLawyerInviteOutcome = { requestId: string; caseId: string } | { error: string } | null

/** Signing back in during the deletion grace period restores the account on the API side —
 * tell the user. sonner's Toaster lives in Providers, so the toast survives the redirect that
 * follows a sign-in. */
function announceIfRestored(data: { deletionCancelled?: boolean }) {
  if (!data.deletionCancelled) return
  toast.success(i18n.t("deletionRestored.toast", { ns: "auth" }), { id: "account-restored", duration: 8000 })
}

// verify-otp returns the full /me-shaped user, including approvalStatus — ACTIVE here means
// the Tenant auto-approved the account at verification (see AuthSvc.autoApproveIfEnabled).
interface VerifyOtpResponse extends AuthTokensResponse {
  /** invited: an admin's lawyer invitation was accepted (ilovelawyer-api's LawyerInviteSvc), which
   * makes them a solo lawyer with nothing left to choose. */
  user: AuthUser & { approvalStatus: "PENDING" | "ACTIVE" | "DENIED" | "BLOCKED"; invited?: boolean }
  caseLawyerInvite: CaseLawyerInviteOutcome
}

interface SignupResponse {
  id: string
  username: string
  email: string
  name: string | null
}

/** Whether the just-authenticated user already has a workspace — a firm, or their own as a solo
 * lawyer (who has no organization): "none" means they still need the WorkspaceSetup step (Solo or
 * Law firm); "invited" means they have
 * none but an invite is waiting, so they skip that step for the Organization page to accept it;
 * "unknown" means the lookup itself failed, so callers should fall through to the app and let
 * (protected)/layout.tsx re-check rather than guess. */
export type OrganizationStatus = "found" | "none" | "invited" | "unknown"

/** Fetches the user's orgs right after a session is established and activates the first
 * one — signup only ever creates one, and multi-org selection isn't supported yet. Never
 * throws: a failed fetch here shouldn't block login/signup, just leaves org state empty
 * for whatever next screen/hook re-fetches it. */
async function hydrateActiveOrganization(
  setOrganization: (org: ReturnType<typeof toActiveOrg>) => void
): Promise<OrganizationStatus> {
  try {
    const orgs = await apiFetch<OrganizationWithRole[]>("/api/organizations")
    if (!orgs[0]) {
      const invite = await apiFetch<PendingInviteRecord | null>("/api/organizations/invites/me")
      if (invite) return "invited"
      // A solo lawyer: no organization, their own workspace instead.
      const me = await apiFetch<{ name: string | null; soloChosenAt: string | null }>("/api/users/me")
      if (!me.soloChosenAt) return "none"
      setOrganization(toOwnWorkspace(await apiFetch<PortfolioRecord>("/api/organizations/portfolio"), me.name))
      return "found"
    }
    setOrganization(toActiveOrg(orgs[0]))
    return "found"
  } catch {
    // non-fatal — see doc comment above
    return "unknown"
  }
}

/** Trimmed + lowercased, matching the API's normalizeEmail — the API normalizes too, this
 * just keeps what the UI echoes back (e.g. the OTP screen) consistent with what's stored. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

/** The lawyer's own workspace from GET /organizations/portfolio (it has no organization). */
export function toOwnWorkspace(portfolio: PortfolioRecord, name: string | null | undefined) {
  return ownWorkspace(portfolio.tenant.code, name || "")
}

export function toActiveOrg(org: OrganizationWithRole) {
  // Type says `tenant` is required, but that only holds if the API actually sent it — a
  // legacy org row or an out-of-order deploy (frontend ships before the backend backfills
  // Organization.tenantId) can still hand us `undefined` at runtime. Failing loudly here,
  // at the one place every org gets constructed, beats letting it reach hostForTenantCode()
  // and crash on `undefined.toLowerCase()` deep inside the domain-redirect effect.
  if (!org.tenant?.code) {
    throw new Error(`Organization ${org.id} ("${org.name}") is missing its tenant — cannot activate it.`)
  }
  return { id: org.id, name: org.name, slug: org.slug, role: org.role, packageSku: org.packageSku, tenantCode: org.tenant.code, isPersonal: !!org.isPersonal }
}

interface ResetPasswordResponse {
  accessToken: string
  deletionCancelled?: boolean
}

// Mirrors the numeric-suffix convention the backend already uses for Google
// signups (auth.repository.ts's createGoogleUser), instead of a random base36
// string, so a generated username reads as "name.1234" rather than "name.zuo".
function generateUsername(fullName: string): string {
  const base =
    fullName
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s.]/g, "")
      .replace(/\s+/g, ".")
      .replace(/\.+/g, ".")
      .replace(/^\.|\.$/g, "") || "user"
  const suffix = Math.floor(1000 + Math.random() * 9000)
  return `${base}.${suffix}`
}

/** A `?next=` value is attacker-controllable (a crafted link), so only a same-app relative
 * path is honored — anything else (an absolute URL, a protocol-relative "//evil.example"
 * open redirect, or nothing at all) falls back to the default post-auth destination. */
export function sanitizeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return "/homepage"
  return raw
}

interface PasswordAuthResult extends AuthTokensResponse {
  organizationStatus: OrganizationStatus
}

/** Shared by the password sign-in mutations: establishes the session inside mutationFn (like
 * useCompleteGoogleAuth) so the caller's own onSuccess receives `organizationStatus`. A user
 * with no organization stays on /login for the WorkspaceSetup step (which sets them up
 * with a personal workspace); everyone else continues to `next`. */
function useCompletePasswordAuth() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const setAuth = useAuthStore((s) => s.setAuth)
  const setOrganization = useAuthStore((s) => s.setOrganization)
  const queryClient = useQueryClient()

  return async <T extends AuthTokensResponse>(data: T): Promise<T & PasswordAuthResult> => {
    setAuth({ accessToken: data.accessToken, user: data.user })
    // Chat Wonder session_id is cached with staleTime: Infinity (see useChatSessionQuery)
    // and survives client-side login/logout since it's just an SPA route change, not a
    // page reload — without this, a stale pre-login session_id keeps getting reused
    // until the tab is refreshed, even though the user just "freshly" logged in.
    queryClient.invalidateQueries({ queryKey: chatKeys.session() })
    const organizationStatus = await hydrateActiveOrganization(setOrganization)
    // A redeemed case-lawyer invite no longer sends the caller anywhere special (see
    // post-auth-invite.ts's resolvePostAuthDestination) — this response has no way to tell
    // whether the lawyer is verified yet, and the client-requests route 403s until they are, so
    // navigation always follows the normal rule here, same as with no invite token at all.
    if (organizationStatus !== "none") {
      router.push(sanitizeNextPath(searchParams.get("next")))
    }
    announceIfRestored(data)
    return { ...data, organizationStatus }
  }
}

interface LoginResponse extends AuthTokensResponse {
  caseLawyerInvite: CaseLawyerInviteOutcome
}

export function useLoginMutation() {
  const completePasswordAuth = useCompletePasswordAuth()

  return useMutation({
    mutationFn: async ({
      email,
      password,
      remember,
      caseInviteToken,
    }: {
      email: string
      password: string
      remember: boolean
      caseInviteToken?: string
    }) =>
      completePasswordAuth(
        await apiFetch<LoginResponse>("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ email: normalizeEmail(email), password, remember, ...(caseInviteToken ? { caseInviteToken } : {}) }),
          skipAuthRefresh: true,
        })
      ),
  })
}

/** Completes the one-time forced password update a 428 from useLoginMutation sends the
 * caller to (see AuthSvc.login / updateRequiredPassword on the backend) — same completion as
 * useLoginMutation since a successful call here *is* a completed login. */
export function useUpdateRequiredPasswordMutation() {
  const completePasswordAuth = useCompletePasswordAuth()

  return useMutation({
    mutationFn: async ({
      email,
      currentPassword,
      newPassword,
      remember,
    }: {
      email: string
      currentPassword: string
      newPassword: string
      remember: boolean
    }) =>
      completePasswordAuth(
        await apiFetch<AuthTokensResponse>("/api/auth/update-required-password", {
          method: "POST",
          body: JSON.stringify({ email: normalizeEmail(email), currentPassword, newPassword, remember }),
          skipAuthRefresh: true,
        })
      ),
  })
}

export function useSignupMutation() {
  return useMutation({
    mutationFn: ({ name, email, password }: { name: string; email: string; password: string }) =>
      apiFetch<SignupResponse>("/api/auth/signup", {
        method: "POST",
        // acceptedTerms: callers only fire this after the Terms dialog/checkbox (see
        // unified-auth.tsx's handleSignUp) — recorded server-side as User.termsAcceptedAt.
        body: JSON.stringify({ username: generateUsername(name), name, email: normalizeEmail(email), password, acceptedTerms: true }),
        skipAuthRefresh: true,
      }),
  })
}

export function useSendOtpMutation() {
  return useMutation({
    mutationFn: ({ email }: { email: string }) =>
      apiFetch("/api/auth/send-otp", {
        method: "POST",
        body: JSON.stringify({ email: normalizeEmail(email) }),
        skipAuthRefresh: true,
      }),
  })
}

/** "Use a different email" on the OTP screen — deletes the still-pending, unverified account
 * the abandoned signup attempt left behind, so the same email can be reused right away instead
 * of permanently colliding with a later signup. Fire-and-forget from the caller's side (see
 * unified-auth.tsx) — the UI navigates back to the sign-up form immediately either way. */
export function useCancelSignupMutation() {
  return useMutation({
    mutationFn: ({ email }: { email: string }) =>
      apiFetch("/api/auth/cancel-signup", {
        method: "POST",
        body: JSON.stringify({ email: normalizeEmail(email) }),
        skipAuthRefresh: true,
      }),
  })
}

/** Unlike the other post-auth mutations, this deliberately does NOT redirect to
 * /homepage on success. A freshly-verified signup still needs to go through the
 * WorkspaceSetup step (their personal workspace) before landing in
 * the app — unless it was invited ("invited") — so navigation is left to the caller.
 * Like useCompleteGoogleAuth, the session is set up inside mutationFn so the caller's
 * onSuccess receives `organizationStatus`. */
export function useVerifyOtpMutation() {
  const setAuth = useAuthStore((s) => s.setAuth)
  const setOrganization = useAuthStore((s) => s.setOrganization)
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ email, code, caseInviteToken }: { email: string; code: string; caseInviteToken?: string }) => {
      const data = await apiFetch<VerifyOtpResponse>("/api/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify({ email: normalizeEmail(email), code, ...(caseInviteToken ? { caseInviteToken } : {}) }),
        skipAuthRefresh: true,
      })
      setAuth({ accessToken: data.accessToken, user: data.user })
      queryClient.invalidateQueries({ queryKey: chatKeys.session() })
      const organizationStatus = await hydrateActiveOrganization(setOrganization)
      return { ...data, organizationStatus }
    },
  })
}

interface GoogleAuthResult extends AuthTokensResponse {
  organizationStatus: OrganizationStatus
}

/** Shared by the Google sign-in and Google link mutations: establishes the session and reports
 * whether the user still needs WorkspaceSetup. Runs inside mutationFn (not onSuccess) so the
 * caller's own onSuccess receives `organizationStatus` to route on. */
function useCompleteGoogleAuth() {
  const setAuth = useAuthStore((s) => s.setAuth)
  const setOrganization = useAuthStore((s) => s.setOrganization)
  const queryClient = useQueryClient()

  return async <T extends AuthTokensResponse>(data: T): Promise<T & GoogleAuthResult> => {
    setAuth({ accessToken: data.accessToken, user: data.user })
    queryClient.invalidateQueries({ queryKey: chatKeys.session() })
    const organizationStatus = await hydrateActiveOrganization(setOrganization)
    announceIfRestored(data)
    return { ...data, organizationStatus }
  }
}

/** Like useVerifyOtpMutation, deliberately does NOT navigate on success: a Google user with no
 * organization yet (brand new, or one who abandoned onboarding) still needs the
 * WorkspaceSetup step (their personal workspace), so the caller routes on `organizationStatus`.
 * `remember` is the sign-in tab's checkbox (the sign-up tab sends true, matching verify-otp).
 * `acceptedTerms` is only needed when this call would create the account — without it the API
 * answers 428 TERMS_ACCEPTANCE_REQUIRED and creates nothing. */
interface GoogleAuthResponse extends AuthTokensResponse {
  isNewAccount: boolean
  caseLawyerInvite: CaseLawyerInviteOutcome
}

export function useGoogleAuthMutation() {
  const completeGoogleAuth = useCompleteGoogleAuth()

  return useMutation({
    mutationFn: async ({
      idToken,
      remember,
      acceptedTerms,
      caseInviteToken,
    }: {
      idToken: string
      remember: boolean
      acceptedTerms?: boolean
      caseInviteToken?: string
    }) =>
      completeGoogleAuth(
        await apiFetch<GoogleAuthResponse>("/api/auth/google", {
          method: "POST",
          body: JSON.stringify({
            idToken,
            remember,
            ...(acceptedTerms ? { acceptedTerms: true } : {}),
            ...(caseInviteToken ? { caseInviteToken } : {}),
          }),
          skipAuthRefresh: true,
        })
      ),
  })
}

/** Completes the password-confirmed link a GOOGLE_LINK_REQUIRED 409 from useGoogleAuthMutation
 * sends the caller to — attaches the Google identity to the existing password account, then
 * behaves like a completed Google sign-in (same result shape, same no-navigate contract). */
export function useGoogleLinkMutation() {
  const completeGoogleAuth = useCompleteGoogleAuth()

  return useMutation({
    mutationFn: async ({ idToken, password, remember }: { idToken: string; password: string; remember: boolean }) =>
      completeGoogleAuth(
        await apiFetch<AuthTokensResponse>("/api/auth/google/link", {
          method: "POST",
          body: JSON.stringify({ idToken, password, remember }),
          skipAuthRefresh: true,
        })
      ),
  })
}

export function useForgotPasswordMutation() {
  return useMutation({
    mutationFn: ({ email }: { email: string }) =>
      apiFetch<{ message: string }>("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: normalizeEmail(email) }),
        skipAuthRefresh: true,
      }),
  })
}

export function useValidateResetTokenQuery(token: string) {
  return useQuery({
    queryKey: ["reset-password-validate", token],
    queryFn: () =>
      apiFetch<{ valid: boolean }>(`/api/auth/reset-password/validate?token=${encodeURIComponent(token)}`, {
        skipAuthRefresh: true,
      }),
    enabled: !!token,
    retry: false,
    staleTime: 0,
  })
}

export function useResetPasswordMutation() {
  const setAccessToken = useAuthStore((s) => s.setAccessToken)

  return useMutation({
    mutationFn: ({ token, password }: { token: string; password: string }) =>
      apiFetch<ResetPasswordResponse>("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, password }),
        skipAuthRefresh: true,
      }),
    onSuccess: (data) => {
      setAccessToken(data.accessToken)
      announceIfRestored(data)
    },
  })
}

/** Consumes the one-time login link from the account approval or lawyer application approval
 * email — mirrors useLoginMutation's onSuccess (sets auth state + hydrates the active org) since
 * this is, from the frontend's perspective, just another way of logging in. Navigation (to the
 * link's `next`, else /homepage) is left to the caller (the login-link page), same as
 * useVerifyOtpMutation. */
export function useConsumeLoginLinkMutation() {
  const setAuth = useAuthStore((s) => s.setAuth)
  const setOrganization = useAuthStore((s) => s.setOrganization)
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ token }: { token: string }) =>
      apiFetch<AuthTokensResponse>("/api/auth/login-link/consume", {
        method: "POST",
        body: JSON.stringify({ token }),
        skipAuthRefresh: true,
      }),
    onSuccess: async (data) => {
      setAuth({ accessToken: data.accessToken, user: data.user })
      queryClient.invalidateQueries({ queryKey: chatKeys.session() })
      await hydrateActiveOrganization(setOrganization)
      announceIfRestored(data)
    },
  })
}

/** What a trial guest starts with: the sample consultation, or their own copy of the sample case. */
export type TrialSample = "consultation" | "case"

/** The landing page's trial: starts a throwaway guest account (POST /api/trial/start, which sets the
 * refresh cookie like any sign-in) and opens, as them, the real consultation page or — for the
 * sample case — that case's workspace. */
export function useStartTrialMutation() {
  const router = useRouter()
  const setAuth = useAuthStore((s) => s.setAuth)
  const setOrganization = useAuthStore((s) => s.setOrganization)
  const queryClient = useQueryClient()
  const enterSharedWorkspace = useEnterSharedWorkspace()

  return useMutation({
    mutationFn: (sample: TrialSample = "consultation") =>
      apiFetch<AuthTokensResponse & { consultationId: string; caseId: string | null; caseOrganizationId: string | null }>("/api/trial/start", {
        method: "POST",
        body: JSON.stringify({ acceptedNotice: true, sample }),
        skipAuthRefresh: true,
      }),
    onSuccess: async (data) => {
      setAuth({ accessToken: data.accessToken, user: data.user })
      queryClient.invalidateQueries({ queryKey: chatKeys.session() })
      await hydrateActiveOrganization(setOrganization)
      // The shared sample case opens read-only in its owner's portfolio, the way a case shared to
      // view does (SharedWorkspaceGuard); the free chat opens on the sample consultation
      // (TrialSvc.seedSampleConsultation).
      if (data.caseId && data.caseOrganizationId) {
        enterSharedWorkspace({ id: data.caseOrganizationId, ownerName: "ilovelawyer" })
        router.replace(`/homepage/case-portfolio/${data.caseId}`)
      } else {
        router.replace(`/homepage?c=${data.consultationId}`)
      }
    },
  })
}

/** For a page that should stay put once the session is gone (the sign-up form for a lawyer
 * invitation, which would otherwise lose its link): `onSignedOut` replaces the move to /login, and
 * `keepQuery` spares the page's own account-free queries from the cache clear. */
export function useLogoutMutation({
  onSignedOut,
  keepQuery,
}: { onSignedOut?: () => void; keepQuery?: (queryKey: readonly unknown[]) => boolean } = {}) {
  const router = useRouter()
  const clearAuth = useAuthStore((s) => s.clearAuth)
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () =>
      apiFetch("/api/auth/logout", {
        method: "POST",
        skipAuthRefresh: true,
      }),
    onSettled: () => {
      // Before clearAuth — discardAll needs to know whose drafts to delete. Unsent consultation
      // text can be privileged; a deliberate sign-out leaves none of it in this browser.
      useConsultationDraftsStore.getState().discardAll()
      clearAuth()
      // Without this, every query keyed independently of the user (e.g. userKeys.me())
      // keeps serving the just-logged-out account's cached data/error to whichever
      // account logs in next in the same tab, instead of refetching for the new session.
      if (keepQuery) queryClient.removeQueries({ predicate: (query) => !keepQuery(query.queryKey) })
      else queryClient.clear()
      // The guide's conversation and any open tour belong to the account that just left.
      useTourStore.getState().reset()
      if (onSignedOut) onSignedOut()
      else router.push("/login")
    },
  })
}