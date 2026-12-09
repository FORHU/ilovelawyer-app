"use client"

import { useRouter } from "next/navigation"
import { useTranslation } from "react-i18next"
import { useLogoutMutation } from "@/lib/auth/mutations"
import { useTrial } from "@/lib/trial"
import { useAuthStore } from "@/lib/store/auth.store"
import { useTourStore } from "@/lib/store/tour.store"
import { usePreview } from "@/lib/preview"

/** Ends the guest session, then opens the sign-up tab — a plain one, or (for an
 * invited-lawyer-preview guest) one still carrying the invite's token, so the account they make
 * redeems the same case they were just previewing (CaseLawyerInviteSvc.redeem's transfer path,
 * T9) instead of starting caseless. */
export function useCreateAccountFromTrial() {
  const router = useRouter()
  const logout = useLogoutMutation()
  const { inviteToken } = usePreview()
  return () =>
    logout.mutate(undefined, {
      onSettled: () => router.push(inviteToken ? `/login?tab=signup&caseInviteToken=${encodeURIComponent(inviteToken)}` : "/login?tab=signup"),
    })
}

/** Answers left and the way out of the trial, over every page a guest can open. Inside the shared
 * sample case (opened as a shared workspace) there is nothing to answer, so only the way out shows.
 * An invited-lawyer-preview guest is a trial guest underneath (see homepage/layout.tsx's comment)
 * but never had an answer limit, so it shows the preview-specific line instead. */
export function TrialBanner() {
  const { t } = useTranslation("landing")
  const trial = useTrial()
  const { isPreview } = usePreview()
  const inSampleCase = useAuthStore((s) => s.workspace === "shared")
  const createAccount = useCreateAccountFromTrial()
  // Keeps clear of a tour's spotlight; back when it ends.
  const tourActive = useTourStore((s) => s.tourActive)
  if (!trial || tourActive) return null

  return (
    <div
      role="status"
      className={`fixed bottom-4 right-4 z-(--z-sidebar) flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-full border border-border bg-card py-1.5 ${inSampleCase ? "pl-1.5" : "pl-4"} pr-1.5 text-[12.5px] text-card-foreground shadow-lg`}
    >
      {!inSampleCase && (
        <span>
          {isPreview
            ? t("trial.previewBanner")
            : trial.answersLeft > 0
              ? t("trial.answersLeft", { count: trial.answersLeft })
              : t("trial.noAnswersLeft")}
        </span>
      )}
      <button
        type="button"
        onClick={createAccount}
        className="cursor-pointer whitespace-nowrap rounded-full bg-brand-gold px-4 py-2 text-[11px] font-semibold uppercase tracking-[1.2px] text-brand-gold-foreground transition-colors duration-200 hover:bg-brand-gold/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {t("trial.createAccount")}
      </button>
    </div>
  )
}
