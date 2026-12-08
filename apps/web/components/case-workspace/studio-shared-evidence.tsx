"use client"

import { useInfiniteQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import { SharedEvidenceCard } from "@/components/client-requests/engagement-messages"
import type { EngagementMessage } from "@/lib/client-handoff"
import { apiFetch, isNotFoundError } from "@/lib/fetch"
import { useDateLocale } from "@/lib/i18n/date-locale"
import { useAuthStore } from "@/lib/store/auth.store"

type StudioEvidencePage = {
  items: (NonNullable<EngagementMessage["attachment"]> & {
    requestId: string
    revisionId: string
    processingState?: "PENDING" | "PROCESSING" | "READY" | "FAILED"
  })[]
  nextCursor: string | null
}

export function StudioSharedEvidence({ caseId }: { caseId: string }) {
  const { t } = useTranslation("case-portfolio")
  const locale = useDateLocale()
  const workspace = useAuthStore(state => state.workspace)
  const userId = useAuthStore(state => state.user?.id)
  const organizationId = useAuthStore(state => state.organization?.id)
  const evidence = useInfiniteQuery({
    queryKey: ["studio-evidence", userId, workspace, organizationId, caseId],
    initialPageParam: "",
    queryFn: async ({ pageParam, signal }) => {
      const path = `/api/my-cases/${caseId}/studio-evidence`
      try {
        return { ...await apiFetch<StudioEvidencePage>(pageParam ? `${path}?cursor=${pageParam}` : path, { signal }), allowed: true }
      } catch (error) {
        if (isNotFoundError(error)) return { items: [], nextCursor: null, allowed: false }
        throw error
      }
    },
    getNextPageParam: page => page.nextCursor ?? undefined,
    refetchInterval: result => result.state.data?.pages[0]?.allowed ? 5000 : false,
    staleTime: 0,
    gcTime: 0,
    retry: false,
    enabled: !!userId && workspace !== "shared",
  })
  const rows = evidence.data?.pages.flatMap(page => page.items) ?? []
  if (!userId || workspace === "shared" || evidence.isError || (!rows.length && !evidence.hasNextPage)) return null

  return (
    <section className="mt-4 space-y-2">
      <h3 className="text-sm font-semibold">{t("workspace.sharedClientEvidence")}</h3>
      {rows.map(row => (
        <div key={row.revisionId}>
          <SharedEvidenceCard attachment={row} requestId={row.requestId} locale={locale}
            onUnavailable={() => void evidence.refetch()} />
          {row.processingState && (
            <p className="px-3 pt-1 text-xs text-muted-foreground" role="status">
              {t(`workspace.sharedEvidence_${row.processingState}`)}
            </p>
          )}
        </div>
      ))}
      {evidence.hasNextPage && (
        <Button type="button" size="sm" variant="outline" disabled={evidence.isFetching} onClick={() => void evidence.fetchNextPage()}>
          {t("workspace.moreSharedClientEvidence")}
        </Button>
      )}
    </section>
  )
}
