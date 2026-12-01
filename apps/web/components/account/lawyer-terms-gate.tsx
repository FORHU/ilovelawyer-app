"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"
import { TermsReviewDialog } from "@/app/(auth)/_components/terms-review-dialog"
import { TenantCodeProvider } from "@/components/tenant-code-provider"
import { apiFetch } from "@/lib/fetch"
import { userKeys } from "@/lib/query-keys"
import type { CurrentUser } from "@/lib/user/mutations"

type Review = NonNullable<CurrentUser["lawyerTerms"]>
// Bump only the market whose TermsReviewDialog text changes, together with its API version.
const displayedVersions = { UK: "2026-10", PH: "2026-10" }

export function LawyerTermsGate({ userId, review }: { userId: string; review: Review }) {
  const cache = useQueryClient()
  const { t } = useTranslation("term")
  const accept = useMutation({
    mutationFn: () => apiFetch<Review>("/api/users/me/lawyer-terms", {
      method: "POST", body: JSON.stringify({ site: review.site, version: displayedVersions[review.site] }),
    }),
    onSuccess: (status) => cache.setQueryData<CurrentUser>(userKeys.me(), (user) =>
      user?.id === userId ? { ...user, lawyerTerms: status } : user),
    onError: () => { void cache.invalidateQueries({ queryKey: userKeys.me() }) },
  })
  if (displayedVersions[review.site] !== review.version) {
    return <main className="p-6"><p>{t("renewal.changed")}</p>
      <button type="button" className="underline" onClick={() => window.location.reload()}>{t("renewal.reload")}</button></main>
  }
  return <TenantCodeProvider tenantCode={review.site}>
    <TermsReviewDialog open required onOpenChange={() => {}} saving={accept.isPending}
      error={accept.isError ? t("renewal.error") : undefined}
      onAgree={() => accept.mutate()} />
  </TenantCodeProvider>
}
