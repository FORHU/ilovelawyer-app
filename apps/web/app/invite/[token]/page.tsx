"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import Link from "next/link"
import { Loader2 } from "lucide-react"
import { Trans, useTranslation } from "react-i18next"
import { LanguageSwitcher } from "@/components/language-switcher"
import { ThemeToggle } from "@/components/theme-provider"
import { useTenantCodeHint } from "@/components/tenant-code-provider"
import { useCaseLawyerInviteLookupQuery, useStartCaseLawyerInvitePreviewMutation } from "@/lib/auth/case-lawyer-invite"
import { previewErrorKey } from "./_components/preview-error"

const INPUT_CLASS =
  "w-full border border-border rounded-xl border-b-2 bg-transparent px-3 py-4 text-base text-foreground placeholder-muted-foreground outline-none focus:border-brand-gold transition-colors"
const PRIMARY_BUTTON =
  "inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full bg-brand-gold px-8 text-xs font-semibold uppercase tracking-[1.2px] text-brand-gold-foreground transition-[background-color,transform] duration-200 hover:bg-brand-gold/85 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-wait disabled:opacity-70"

/** Task 12 (invited-lawyer-preview): what `?caseInviteToken=` on /login used to send every
 * invited lawyer straight into — sign up, verify, choose a plan — before they'd seen a thing.
 * This page is the invite link's real destination now: it builds or reuses the guest preview
 * (CaseLawyerInviteSvc.startPreview) and lands the browser straight in Terminal, read-only, with
 * no account to create first. An email-locked invite starts itself the moment the lookup
 * resolves; a link invite (no address on the invite row) asks for one first, same distinction
 * the API's own `EMAIL_REQUIRED` vs `INVITE_EMAIL_MISMATCH` draws. */
export default function InvitePreviewPage() {
  const { t } = useTranslation("auth")
  const tenantCode = useTenantCodeHint()
  const params = useParams<{ token: string }>()
  const token = params.token
  const lookup = useCaseLawyerInviteLookupQuery(token)
  const preview = useStartCaseLawyerInvitePreviewMutation(token)
  const [email, setEmail] = useState("")
  const [autoStarted, setAutoStarted] = useState(false)

  const lockedEmail = lookup.data?.status === "valid" ? lookup.data.email : null

  // An email-locked invite needs nothing from the visitor — start the moment the lookup says so,
  // once, so a re-render (or the mutation's own settle) never fires it twice.
  useEffect(() => {
    if (autoStarted || !lockedEmail) return
    setAutoStarted(true)
    preview.mutate(lockedEmail)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStarted, lockedEmail])

  if (lookup.isLoading) {
    return <Centered><Loader2 className="size-6 animate-spin text-muted-foreground motion-reduce:animate-none" aria-hidden="true" /></Centered>
  }

  if (lookup.isError || lookup.data?.status !== "valid") {
    return (
      <Centered>
        <p className="max-w-sm text-center text-sm text-muted-foreground">{t("invitePreview.unavailable")}</p>
        <Link href="/login" className="text-sm font-semibold text-brand-gold underline-offset-4 hover:underline">
          {tenantCode === "UK" ? "Sign in" : t("invitePreview.signUpInstead")}
        </Link>
      </Centered>
    )
  }

  const { clientFirstName, caseName } = lookup.data

  if (lockedEmail || preview.isPending) {
    return (
      <Centered>
        <Loader2 className="size-6 animate-spin text-muted-foreground motion-reduce:animate-none" aria-hidden="true" />
        <p className="text-sm text-muted-foreground">{t("invitePreview.preparing")}</p>
      </Centered>
    )
  }

  return (
    <Centered>
      <div className="flex w-full max-w-md flex-col gap-6">
        <div className="flex flex-col gap-2 text-center">
          <h1 className="font-['Libre_Caslon_Text'] text-3xl font-normal text-foreground">{t("invitePreview.heading", { caseName })}</h1>
          <p className="text-sm text-muted-foreground">
            <Trans t={t} i18nKey="invitePreview.intro" values={{ name: clientFirstName, caseName }} components={{ bold: <span className="font-semibold text-foreground" /> }} />
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            preview.mutate(email)
          }}
          className="flex flex-col gap-4"
        >
          <div className="flex flex-col gap-2">
            <label className="text-xs font-semibold uppercase tracking-[1.2px] text-muted-foreground">{t("invitePreview.emailLabel")}</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t("invitePreview.emailPlaceholder")}
              required
              className={INPUT_CLASS}
            />
          </div>

          {preview.isError && (
            <p role="alert" className="text-sm text-destructive">
              {t(previewErrorKey((preview.error as { code?: string } | null)?.code))}
            </p>
          )}

          <button type="submit" disabled={preview.isPending} className={PRIMARY_BUTTON}>
            {preview.isPending && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
            {t("invitePreview.continue")}
          </button>
        </form>
      </div>
    </Centered>
  )
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-[100dvh] w-full flex-col items-center justify-center gap-4 bg-background px-6 text-foreground">
      <div className="absolute right-6 top-6 flex items-center gap-2">
        <LanguageSwitcher />
        <ThemeToggle />
      </div>
      {children}
    </div>
  )
}
