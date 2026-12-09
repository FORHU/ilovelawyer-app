"use client";

import { isDirectConsultation } from "@/lib/client-requests/direct-consultation";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Ban, FileText, Hourglass, ShieldAlert, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { PageShell } from "@/components/page-shell";
import { ConfirmAcceptModal } from "@/components/client-requests/confirm-accept-modal";
import { ConfirmPassModal } from "@/components/client-requests/confirm-pass-modal";
import { LAWYER_APPLICATION_SECTION_ID } from "@/components/account/client-requests-settings";
import { RequestCard } from "@/components/client-requests/request-card";
import { ErrorState } from "@/components/error-state";
import { Pagination } from "@/components/ui/pagination";
import { CONTENT_WIDTH_LG } from "@/lib/layout-constants";
import {
  useClaimClientRequestMutation,
  useClientRequestCountQuery,
  isNotVerifiedError,
  unavailableReason,
  useClientRequestInboxQuery,
  usePassClientRequestMutation,
  type ClientRequestInboxView,
} from "@/lib/client-requests/inbox";
import type { PassInput } from "@/lib/client-requests/api";
import { useClientRequestProfileQuery, useUpdateClientRequestProfileMutation } from "@/lib/client-requests/profile";
import { sortRequests, type InboxSort } from "@/lib/client-requests/request-meta";
import { PLANS_PATH, toastPassError, toastRequestError } from "@/lib/client-requests/plan-errors";
import { EmptyState } from "@workspace/ui/components/empty-state";
import { PageHeading } from "@workspace/ui/components/page-heading";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";
import { useDelayedLoading } from "@workspace/ui/hooks/use-delayed-loading";

const LIMIT = 10;
const VIEWS: ClientRequestInboxView[] = ["inbox", "mine", "history"];
const viewOf = (param: string | null): ClientRequestInboxView => VIEWS.find((v) => v === param) ?? "inbox";

/** Where an unverified lawyer stands with their Lawyer Application, as the inbox explains it. */
const NOT_VERIFIED = {
  PENDING: Hourglass,
  REJECTED: ShieldAlert,
  UNSUBMITTED: FileText,
} as const;

const TAB_TRIGGER = (active: boolean) =>
  `h-9 rounded-full border px-4 text-[11px] font-semibold tracking-[1px] uppercase transition-colors ${
    active ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground hover:border-foreground/40"
  }`;

function RequestListSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="flex flex-col gap-3 rounded-2xl border border-border p-5">
          <Skeleton className="h-5 w-1/3" />
          <Skeleton className="h-5 w-4/5" />
          <Skeleton className="h-4 w-3/5" />
        </div>
      ))}
    </div>
  );
}

export default function ClientRequestsPage() {
  const { t } = useTranslation("client-request");
  const router = useRouter();

  // A notification can open a tab with ?view=history (#1046), also while the page is already open.
  const viewParam = useSearchParams().get("view");
  const [view, setView] = useState<ClientRequestInboxView>(() => viewOf(viewParam));
  const [page, setPage] = useState(1);
  const [seenViewParam, setSeenViewParam] = useState(viewParam);
  if (viewParam !== seenViewParam) {
    setSeenViewParam(viewParam);
    if (viewParam) {
      setView(viewOf(viewParam));
      setPage(1);
    }
  }
  // Newest first is the API's own order, so the list doesn't reshuffle until the lawyer asks.
  const [sort, setSort] = useState<InboxSort>("newest");
  // The tab the lawyer is on already knows its total; only the other tab needs its own request.
  const inboxCount = useClientRequestCountQuery("inbox", view !== "inbox");
  const mineCount = useClientRequestCountQuery("mine", view !== "mine");
  const requestsQuery = useClientRequestInboxQuery(view, page, LIMIT);
  const showSkeleton = useDelayedLoading(requestsQuery.isLoading);

  const profileQuery = useClientRequestProfileQuery(true);
  const updateProfile = useUpdateClientRequestProfileMutation();

  const claim = useClaimClientRequestMutation();
  const pass = usePassClientRequestMutation();
  /** The request whose Accept is waiting on the confirmation dialog. */
  const [confirmAcceptFor, setConfirmAcceptFor] = useState<string | null>(null);
  /** The request whose Pass is waiting on the confirmation dialog. */
  const [confirmPassFor, setConfirmPassFor] = useState<string | null>(null);

  // A refusal from the lawyer's plan (trial over, month's client requests taken) offers the Plans page.
  const showError = (err: unknown) => toastRequestError(err, { fallback: t("loadError"), choosePlan: t("choosePlan"), onChoosePlan: () => router.push(PLANS_PATH) });

  function switchView(next: ClientRequestInboxView) {
    setView(next);
    setPage(1);
  }

  function onPass(id: string) {
    setConfirmPassFor(id);
  }

  function confirmPass(id: string, said: PassInput) {
    pass.mutate({ id, ...said }, {
      onSuccess: () => setConfirmPassFor(null),
      onError: (err) => {
        setConfirmPassFor(null);
        toastPassError(err, { gone: t("card.passGone"), fallback: t("card.passError"), choosePlan: t("choosePlan"), onChoosePlan: () => router.push(PLANS_PATH) });
      },
    });
  }

  function onAccept(id: string) {
    setConfirmAcceptFor(id);
  }

  function confirmAccept(id: string) {
    claim.mutate(id, {
      onSuccess: (updated) => {
        setConfirmAcceptFor(null);
        router.push(`/homepage/client-requests/${updated.id}`);
      },
      onError: (err) => {
        setConfirmAcceptFor(null);
        showError(err);
      },
    });
  }

  const total = requestsQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / LIMIT));
  const counts: Partial<Record<ClientRequestInboxView, number>> = { inbox: view === "inbox" ? total : inboxCount, mine: view === "mine" ? total : mineCount };
  // The sort reorders the page in hand: the API has no sort of its own yet, so a long inbox says so.
  const requests = view === "inbox" ? sortRequests(requestsQuery.data?.data ?? [], sort) : (requestsQuery.data?.data ?? []);
  const isEmpty = !requestsQuery.isLoading && !requestsQuery.isError && requests.length === 0;
  // The API shows no client requests until the Lawyer Application is verified: say where it
  // stands, not that loading failed. A just-verified profile the API hasn't caught up with reads
  // as still under review.
  const notVerified = isNotVerifiedError(requestsQuery.error);
  const verificationStatus = profileQuery.data?.verification.status;
  const notVerifiedKey = verificationStatus === "REJECTED" || verificationStatus === "UNSUBMITTED" ? verificationStatus : "PENDING";
  const NotVerifiedIcon = NOT_VERIFIED[notVerifiedKey];
  // Not a lawyer account, or client requests aren't open on this site: nothing to retry.
  const unavailable = unavailableReason(requestsQuery.error);

  const accepting = profileQuery.data?.acceptingRequests ?? false;
  const capacity = profileQuery.data?.capacityLimit;
  const slotsUsed = profileQuery.data?.openEngagements ?? 0;
  const acceptingPill = useMemo(
    () => (
      <div className="flex items-center gap-3">
        <span className="flex items-center gap-2 rounded-full bg-muted px-4 py-2.5 text-[10px] font-semibold tracking-[1.2px] uppercase text-foreground">
          <span className={`size-1.5 rounded-full ${accepting ? "bg-emerald-500" : "bg-muted-foreground"}`} aria-hidden="true" />
          {accepting ? (capacity ? t("accepting.onSlots", { used: slotsUsed, limit: capacity }) : t("accepting.on")) : t("accepting.paused")}
        </span>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              disabled={updateProfile.isPending || !profileQuery.data}
              onClick={() =>
                updateProfile.mutate(
                  { acceptingRequests: !accepting },
                  { onError: (err) => toast.error(err instanceof Error ? err.message : t("loadError")) }
                )
              }
              className="cursor-pointer text-[10px] font-semibold tracking-[1.2px] uppercase text-foreground underline underline-offset-4 disabled:opacity-50"
            >
              {accepting ? t("accepting.pause") : t("accepting.resume")}
            </button>
          </TooltipTrigger>
          <TooltipContent>{accepting ? t("accepting.pauseTooltip") : t("accepting.resumeTooltip")}</TooltipContent>
        </Tooltip>
      </div>
    ),
    [accepting, capacity, slotsUsed, profileQuery.data, t, updateProfile]
  );

  return (
    <PageShell>
      <main className={`mx-auto w-full ${CONTENT_WIDTH_LG} flex-1 px-6 pb-16 pt-[calc(4rem+2rem+var(--ph-notice-h,0px))] md:px-16`}>
        {/* Accepting can't be turned on before verification (the API refuses it), so it isn't offered. */}
        <PageHeading eyebrow={t("eyebrow")} title={t("title")} subtitle={t("direct.inbox")} action={notVerified || unavailable ? undefined : acceptingPill} />

        <div className="mt-6 flex gap-2">
          {VIEWS.map((v) => (
            <button key={v} type="button" className={TAB_TRIGGER(view === v)} onClick={() => switchView(v)}>
              {counts[v] ? t("tabs.count", { label: t(`tabs.${v}`), count: counts[v] }) : t(`tabs.${v}`)}
            </button>
          ))}
        </div>

        <div className="mt-6">
          {notVerified ? (
            <EmptyState
              className="py-24"
              icon={<NotVerifiedIcon />}
              title={t(`notVerified.${notVerifiedKey}.title`)}
              description={t(`notVerified.${notVerifiedKey}.description`)}
              action={
                <Link
                  href={`/homepage/profile#${LAWYER_APPLICATION_SECTION_ID}`}
                  className="text-[10px] font-semibold tracking-[1.2px] uppercase text-foreground underline underline-offset-4"
                >
                  {t(`notVerified.${notVerifiedKey}.action`)}
                </Link>
              }
            />
          ) : unavailable ? (
            <EmptyState className="py-24" icon={<Ban />} title={t(`unavailable.${unavailable}.title`)} description={t(`unavailable.${unavailable}.description`)} />
          ) : requestsQuery.isError ? (
            <ErrorState message={t("loadError")} retryLabel={t("retry")} onRetry={() => requestsQuery.refetch()} />
          ) : showSkeleton ? (
            <RequestListSkeleton />
          ) : isEmpty ? (
            <EmptyState
              className="py-24"
              icon={<Users />}
              title={t(`empty.${view}.title`)}
              description={t(`empty.${view}.description`)}
              action={
                view === "inbox" ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Link
                        href="/homepage/profile"
                        className="text-[10px] font-semibold tracking-[1.2px] uppercase text-foreground underline underline-offset-4"
                      >
                        {t("empty.editPracticeAreas")}
                      </Link>
                    </TooltipTrigger>
                    <TooltipContent>{t("empty.editPracticeAreas")}</TooltipContent>
                  </Tooltip>
                ) : undefined
              }
            />
          ) : (
            <>
              {view === "inbox" && (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                  <h2 className="text-[15px] font-semibold text-foreground">
                    {t("openRequests.title")} <span className="ml-1.5 text-[13px] font-normal text-muted-foreground">{t("direct.inboxHint")}</span>
                  </h2>
                  {requests.length > 0 && (
                    <label className="flex items-center gap-2 text-[13px] text-muted-foreground">
                      {t("openRequests.sort")}
                      <select
                        value={sort}
                        onChange={(e) => setSort(e.target.value as InboxSort)}
                        className="h-9 cursor-pointer rounded-full border border-border bg-background px-3 text-[13px] text-foreground"
                      >
                        <option value="closing">{t("openRequests.closing")}</option>
                        <option value="newest">{t("openRequests.newest")}</option>
                      </select>
                    </label>
                  )}
                  {totalPages > 1 && <p className="basis-full text-xs text-muted-foreground">{t("openRequests.pageOnly")}</p>}
                </div>
              )}
              <div className="flex flex-col gap-3">
                {requests.map((request) =>
                  view === "inbox" ? (
                    // Tapping the card opens the request (its intake and the same Pass/Accept);
                    // Pass and Accept on the card still act right here.
                    <RequestCard
                      key={request.id}
                      request={request}
                      href={`/homepage/client-requests/${request.id}`}
                      onPass={onPass}
                      onAccept={onAccept}
                      passPending={pass.isPending && pass.variables?.id === request.id}
                      acceptPending={claim.isPending && claim.variables === request.id}
                    />
                  ) : (
                    <Link key={request.id} href={`/homepage/client-requests/${request.id}`} className="no-underline">
                      <RequestCard request={request} />
                    </Link>
                  )
                )}
              </div>
              <Pagination page={page} totalPages={totalPages} onPageChange={setPage} labels={{ previous: t("pagination.previous"), next: t("pagination.next") }} className="mt-6" />
            </>
          )}
        </div>
      </main>

      <ConfirmAcceptModal
        direct={requests.some((r) => r.id === confirmAcceptFor && isDirectConsultation(r))}
        open={!!confirmAcceptFor}
        isPending={claim.isPending}
        onConfirm={() => confirmAcceptFor && confirmAccept(confirmAcceptFor)}
        onClose={() => setConfirmAcceptFor(null)}
      />

      <ConfirmPassModal
        direct={requests.some((r) => r.id === confirmPassFor && isDirectConsultation(r))}
        open={!!confirmPassFor}
        isPending={pass.isPending}
        onConfirm={(said) => confirmPassFor && confirmPass(confirmPassFor, said)}
        onClose={() => setConfirmPassFor(null)}
      />
    </PageShell>
  );
}
