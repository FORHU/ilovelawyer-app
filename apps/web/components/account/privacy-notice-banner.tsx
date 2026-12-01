"use client"

import { useTranslation } from "react-i18next"
import { useCurrentUserQuery, useMarkPrivacyNoticeSeen } from "@/lib/user/mutations"

export function PrivacyNoticeBanner() {
  const { t } = useTranslation("profile")
  const { data: user } = useCurrentUserQuery()
  const seen = useMarkPrivacyNoticeSeen()
  if (!user?.privacyNoticeNeedsReview) return null

  return (
    <aside aria-label={t("noticeReview.link")} className="fixed inset-x-4 bottom-4 z-(--z-sidebar) mx-auto flex max-w-xl flex-wrap items-center gap-3 rounded-xl border bg-card px-4 py-3 text-sm shadow-lg print:hidden">
      <span>{t("noticeReview.message")}</span>
      <a className="underline" href="/privacy" target="_blank" rel="noopener noreferrer">{t("noticeReview.link")}</a>
      <button type="button" className="font-semibold underline" disabled={seen.isPending} onClick={() => seen.mutate(user.id)}>
        {t("noticeReview.dismiss")}
      </button>
      {seen.isError && <span role="alert">{t("noticeReview.error")}</span>}
    </aside>
  )
}
