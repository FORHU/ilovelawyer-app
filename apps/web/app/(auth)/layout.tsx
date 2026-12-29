"use client"

import { useEffect, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { apiFetch, refreshAccessToken } from "@/lib/fetch"
import { normalizeEmail, sanitizeNextPath } from "@/lib/auth/mutations"
import { LAWYER_INVITE_PARAM, lawyerInviteQueryOptions } from "@/lib/auth/lawyer-invite"
import { useAuthStore } from "@/lib/store/auth.store"
import { PageTransition } from "@/components/page-transition"
import { resolveSignedInAuthPageAction } from "./_components/signed-in-auth-page"
import { ReplacedSessionContext } from "./_components/replaced-session"

// Pages a user shouldn't see once already signed in elsewhere (this tab, or
// logged in from another tab sharing the same refreshToken cookie).
const REDIRECT_IF_AUTHED = ["/login", "/signup"]

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const queryClient = useQueryClient()
  const clearAuth = useAuthStore((s) => s.clearAuth)
  const shouldCheck = REDIRECT_IF_AUTHED.includes(pathname)
  const [checking, setChecking] = useState(shouldCheck)
  // Set when a lawyer invitation for another address replaced the signed-in session: the form
  // tells the lawyer who that was (see replaced-session.tsx).
  const [replacedEmail, setReplacedEmail] = useState<string | null>(null)

  useEffect(() => {
    if (!shouldCheck) return

    setChecking(true)

    // A valid refreshToken cookie (set by a login in this tab or any other tab
    // on this browser) means there's already a signed-in session — silently
    // redeem it instead of asking for credentials again. Goes through the
    // shared single-flight refreshAccessToken (not a raw fetch) so this can't
    // race the protected layout's own refresh call and burn the one-time cookie.
    const params = new URLSearchParams(window.location.search)
    refreshAccessToken()
      .then(async () => {
        const action = resolveSignedInAuthPageAction(params)
        // A case-lawyer invite link (?caseInviteToken=) is only redeemed by signing in/up with
        // the token, so a signed-in lawyer gets the form too — see resolveSignedInAuthPageAction.
        if (action === "show-form") {
          clearAuth()
          setChecking(false)
          return
        }
        // An admin's lawyer invitation (?lawyerInvite=) is for the invite's email, which the link
        // doesn't carry: look it up. Someone else signed in, or the lookup fails: show the form, so
        // the invite banner and fixed email appear and signing up replaces that session. The
        // lookup goes through the shared query cache, so the form's banner reuses it.
        if (action === "check-lawyer-invite") {
          const token = params.get(LAWYER_INVITE_PARAM) as string
          const [invite, me] = await Promise.all([
            queryClient.fetchQuery(lawyerInviteQueryOptions(token)).catch(() => null),
            apiFetch<{ email: string }>("/api/users/me").catch(() => null),
          ])
          if (!invite || !me || normalizeEmail(me.email) !== normalizeEmail(invite.email)) {
            setReplacedEmail(me?.email ?? null)
            clearAuth()
            setChecking(false)
            return
          }
        }
        // An org-invite sign-up link (?email=) is meant for that address. Opened in a browser
        // where someone else is signed in (often the inviter), show the form instead of
        // carrying on as them — signing up then replaces that session.
        if (action === "check-invited-email") {
          const invitedEmail = params.get("email") as string
          const me = await apiFetch<{ email: string }>("/api/users/me")
          if (normalizeEmail(me.email) !== normalizeEmail(invitedEmail)) {
            clearAuth()
            setChecking(false)
            return
          }
        }
        router.replace(sanitizeNextPath(params.get("next")))
      })
      .catch(() => setChecking(false))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname])

  if (checking) return null

  return (
    <ReplacedSessionContext.Provider value={{ email: replacedEmail, dismiss: () => setReplacedEmail(null) }}>
      <PageTransition>{children}</PageTransition>
    </ReplacedSessionContext.Provider>
  )
}
