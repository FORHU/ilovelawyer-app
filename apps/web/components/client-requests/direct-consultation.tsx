"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useTranslation } from "react-i18next"
import { Info } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog"
import { toast } from "sonner"
import { ClientFile } from "./client-file"
import {
  ClosedEngagementReason,
  CloseEngagementControl,
  CompletionBanner,
} from "./engagement-completion"
import { EngagementMessages } from "./engagement-messages"
import { RequestTags } from "./request-tags"
import { ConfirmAcceptModal } from "./confirm-accept-modal"
import {
  directConsultationStage,
  directMatterTarget,
  directReviewErrorKey,
  isConsultationScopeStale,
} from "@/lib/client-requests/direct-consultation"
import {
  useDirectReviewMutation,
  useRequestPartiesQuery,
} from "@/lib/client-requests/detail"
import { useClaimClientRequestMutation } from "@/lib/client-requests/inbox"
import type { ClientRequestForLawyer } from "@/lib/client-requests/types"
import { useNow } from "@/lib/client-requests/use-countdown"
import { useSwitchWorkspace } from "@/lib/organizations/mutations"
import { useAuthStore } from "@/lib/store/auth.store"

const panel =
  "flex flex-col items-start gap-3 rounded-2xl border border-border bg-card p-5"

type DirectReview = ReturnType<typeof useDirectReviewMutation>

function ConflictReview({
  id,
  approvalConsented,
  scopeStale,
  generationId,
  onRefresh,
  review,
}: {
  id: string
  approvalConsented: boolean
  scopeStale: boolean
  generationId?: string
  onRefresh: () => void
  review: DirectReview
}) {
  const { t } = useTranslation("client-request")
  const names = useRequestPartiesQuery(id, generationId)
  const [checked, setChecked] = useState(false)
  const [confirmRelease, setConfirmRelease] = useState(false)
  const parties = names.data?.parties ?? []
  const ready = names.isSuccess
  function submit(outcome: "approve" | "conflict") {
    if (outcome === "approve" && (!approvalConsented || !ready || !checked))
      return
    review.mutate(outcome === "approve" ? { outcome, expectedGenerationId: generationId } : { outcome })
  }
  return (
    <section className={panel}>
      <h2 className="text-lg font-semibold">{t("direct.parties")}</h2>
      <p>{t("direct.purpose")}</p>
      {names.isPending ? (
        <p role="status">{t("direct.loading")}</p>
      ) : ready ? (
        parties.length === 0 ? (
          <p>{t("direct.noNames")}</p>
        ) : (
          <ul className="list-disc pl-6">
            {parties.map((p, i) => (
              <li key={`${i}-${p.name}`}>{p.name}</li>
            ))}
          </ul>
        )
      ) : (
        <div role="alert">
          <p>{t("direct.namesError")}</p>
          <Button variant="outline" onClick={() => names.refetch()}>
            {t("retry")}
          </Button>
        </div>
      )}
      {!approvalConsented && (
        <p
          id={`consent-wait-${id}`}
          role="status"
          className="flex w-full items-start gap-3 rounded-xl border border-warn/50 bg-warn/10 px-4 py-3 font-medium text-foreground"
        >
          <Info aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-warn" />
          {t(scopeStale ? "direct.waitingForUpdatedConsent" : "direct.waitingForConsent")}
        </p>
      )}
      {scopeStale && (
        <Button variant="outline" onClick={onRefresh}>{t("direct.refresh")}</Button>
      )}
      {approvalConsented && (
        <label className="flex items-start gap-3">
          <input
            className="mt-1"
            type="checkbox"
            checked={checked}
            disabled={!ready || review.isPending}
            onChange={(event) => setChecked(event.target.checked)}
          />
          {t("direct.consent")}
        </label>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="accent"
          aria-describedby={approvalConsented ? undefined : `consent-wait-${id}`}
          disabled={
            !approvalConsented ||
            !checked ||
            !ready ||
            review.isPending ||
            confirmRelease
          }
          onClick={() => submit("approve")}
        >
          {t("direct.approve")}
        </Button>
        <Button
          variant="outline"
          disabled={review.isPending}
          onClick={() => setConfirmRelease(!confirmRelease)}
        >
          {t(confirmRelease ? "confirmAccept.cancel" : "direct.conflict")}
        </Button>
      </div>
      {confirmRelease && (
        <div>
          <p>{t("direct.releaseInfo")}</p>
          <Button
            variant="outline"
            disabled={review.isPending}
            onClick={() => submit("conflict")}
          >
            {t("direct.release")}
          </Button>
        </div>
      )}
    </section>
  )
}

export function DirectConsultation({
  request,
  onRefresh,
}: {
  request: ClientRequestForLawyer
  onRefresh: () => void
}) {
  const { t } = useTranslation("client-request")
  const router = useRouter()
  const review = useDirectReviewMutation(request.id)
  const claim = useClaimClientRequestMutation()
  const [confirm, setConfirm] = useState(false)
  const switchWorkspace = useSwitchWorkspace()
  const organizationId = useAuthStore((state) => state.organization?.id)
  const now = useNow(1000)
  const stage = directConsultationStage(request, now)
  const engagement = request.engagement
  const target = directMatterTarget(engagement, organizationId)
  const closed = stage === "closed"
  const scope = request.workflow === "KR_DIRECT" ? request.approvalConsentState : undefined
  const staleResponse = !!scope && isConsultationScopeStale(review.error)
  const scopeStale = scope?.status === "STALE"
  const canConfirm = scope
    ? scope.status === "VALID" && !!scope.generationId
    : request.workflow === "DIRECT" || request.approvalConsented === true
  return (
    <div className="flex flex-col gap-5">
      <h1 className="font-display text-3xl">{t(`direct.stages.${stage}`)}</h1>
      {stage !== "ended" && (
        <section className={panel}>
          <h2 className="text-lg font-semibold">{t("direct.summary")}</h2>
          <RequestTags brief={request.brief} />
          <p>{request.brief?.summary ?? t("noBrief")}</p>
        </section>
      )}
      {stage === "open" && (
        <section className={panel}>
          <p>{t("direct.reviewInfo")}</p>
          <Button variant="accent" onClick={() => setConfirm(true)}>
            {t("card.accept")}
          </Button>
          <ConfirmAcceptModal
            direct
            open={confirm}
            isPending={claim.isPending}
            onClose={() => setConfirm(false)}
            onConfirm={() =>
              claim.mutate(request.id, {
                onSettled: () => setConfirm(false),
                onError: () => toast.error(t("direct.error")),
              })
            }
          />
        </section>
      )}
      {stage === "review" && (
        <ConflictReview
          key={`${request.id}/${scope?.generationId ?? ""}/${canConfirm}`}
          id={request.id}
          approvalConsented={canConfirm}
          scopeStale={scopeStale}
          generationId={scope?.generationId}
          onRefresh={onRefresh}
          review={review}
        />
      )}
      {/* The mutation and its alert live here, not in ConflictReview: the refetch after a refused approve can end
          the review stage and unmount it first. Nothing is left to do on the page, so any dismissal goes back to the list. */}
      <Dialog
        open={review.isError && !staleResponse}
        onOpenChange={(open) =>
          !open && router.push("/homepage/client-requests")
        }
      >
        {/* One way out, taken on purpose: no X (it would take first focus) and no closing on a stray outside click. */}
        <DialogContent
          role="alertdialog"
          showCloseButton={false}
          onInteractOutside={(event) => event.preventDefault()}
          className="w-[calc(100%-2rem)] max-w-md"
        >
          <DialogHeader>
            <DialogTitle>{t("direct.errorTitle")}</DialogTitle>
            <DialogDescription>
              {review.isError && t(directReviewErrorKey(review.error))}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="accent"
              onClick={() => router.push("/homepage/client-requests")}
            >
              {t("detail.back")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {stage === "approved" && !engagement && (
        <p role="status">{t("direct.matterUnavailable")}</p>
      )}
      {(stage === "approved" || closed) && engagement && (
        <>
          <section className={panel}>
            <p>
              {closed ? (
                <ClosedEngagementReason direct engagement={engagement} />
              ) : (
                t("direct.approvedInfo")
              )}
            </p>
            {!closed && engagement.completion && (
              <CompletionBanner direct completion={engagement.completion} />
            )}
            <EngagementMessages
              requestId={request.id}
              clientName={engagement.clientName}
              closed={closed}
            />
            {target ? (
              <Button
                variant="accent"
                onClick={() => {
                  switchWorkspace(target.workspace)
                  router.push(target.href)
                }}
              >
                {t("direct.openMatter")}
              </Button>
            ) : (
              <p role="status">{t("direct.matterUnavailable")}</p>
            )}
            {!closed && <CloseEngagementControl request={request} />}
          </section>
          {!closed && <ClientFile requestId={request.id} />}
        </>
      )}
    </div>
  )
}
