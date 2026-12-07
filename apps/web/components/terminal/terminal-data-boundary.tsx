"use client"

import { useState, type ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { AlertCircle, Loader2 } from "lucide-react"
import { CaseUnavailable } from "@/components/cases/case-unavailable"
import { useCaseQuery } from "@/lib/cases/mutations"
import { useAuthStore } from "@/lib/store/auth.store"
import {
  useCaseSnapshotQuery,
  useTerminalCatalogQuery,
  useTerminalWorkspacesQuery,
} from "@/lib/terminal/mutations"
import { getTerminalReadState } from "@/lib/terminal/read-state"
import type {
  CaseSnapshot,
  TerminalCatalog,
  TerminalWorkspace,
} from "@/lib/terminal/types"

export type TerminalData = {
  catalog: TerminalCatalog
  workspaces: TerminalWorkspace[]
  snapshot: CaseSnapshot
  snapshotUpdatedAt: number
}

export function TerminalLoading() {
  const { t } = useTranslation("terminal")
  return (
    <div
      role="status"
      className="flex flex-1 flex-col items-center justify-center gap-2 bg-background text-sm text-muted-foreground"
    >
      <Loader2
        className="size-4 animate-spin motion-reduce:animate-none"
        aria-hidden="true"
      />
      {t("loading")}
    </div>
  )
}

export function TerminalDataBoundary({
  caseId,
  children,
}: {
  caseId: string
  children: (
    data: TerminalData,
    caseRecord: ReturnType<typeof useCaseQuery>["data"]
  ) => ReactNode
}) {
  const { t } = useTranslation("terminal")
  const hasSession = useAuthStore((state) => !!state.accessToken)
  const caseDetail = useCaseQuery(caseId)
  const catalog = useTerminalCatalogQuery()
  const workspaces = useTerminalWorkspacesQuery(caseId)
  const snapshot = useCaseSnapshotQuery(caseId)
  const [denials, setDenials] = useState<
    ReturnType<typeof getTerminalReadState>["denials"]
  >({})
  const state = getTerminalReadState(
    { catalog, workspaces, snapshot, caseDetail },
    denials
  )

  // A later network error cannot restore access. Wait for a successful read from each endpoint
  // that denied it before remounting the case view.
  if (state.denials !== denials) setDenials(state.denials)

  // apiFetch handles an expired session with a sign-in redirect after refresh fails.
  if (!hasSession) return <TerminalLoading />
  if (state.caseDenied) return <CaseUnavailable />

  const retryButton = (
    <button
      type="button"
      onClick={state.retry}
      disabled={state.retrying}
      className="text-xs font-semibold tracking-wider text-brand-gold uppercase hover:underline disabled:opacity-50"
    >
      {t("retry")}
    </button>
  )

  if (state.blockingFailure) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-background text-sm">
        <AlertCircle className="size-6 text-destructive" aria-hidden="true" />
        <p role="status" className="text-destructive">
          {t("loadError")}
        </p>
        {retryButton}
      </div>
    )
  }

  if (!catalog.data || !workspaces.data || !snapshot.data)
    return <TerminalLoading />

  return (
    <>
      {state.hasFailure && (
        <div className="flex shrink-0 flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b bg-card px-4 py-2 text-sm">
          <p role="status" className="text-muted-foreground">
            {t("refreshError")}
          </p>
          {retryButton}
        </div>
      )}
      {children(
        {
          catalog: catalog.data,
          workspaces: workspaces.data,
          snapshot: snapshot.data,
          snapshotUpdatedAt: snapshot.dataUpdatedAt,
        },
        caseDetail.data
      )}
    </>
  )
}
