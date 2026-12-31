"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { PageShell } from "@/components/page-shell";
import EditCaseModal from "@/components/cases/edit-case-modal";
import { flattenNotes } from "@/lib/cases/notes";
import DeleteCaseModal from "@/components/cases/delete-case-modal";
import ArchiveCaseModal from "@/components/cases/archive-case-modal";
import BulkArchiveCasesModal from "@/components/cases/bulk-archive-cases-modal";
import BulkRestoreCasesModal from "@/components/cases/bulk-restore-cases-modal";
import { ShareCaseDialog } from "@/components/cases/share-case-dialog";
import { useCapabilityEnabled } from "@/components/capability-gate";
import { SharedCasesList } from "@/components/cases/shared-cases-list";
import { useSharedCasesQuery } from "@/lib/cases/shared";
import { Search, Briefcase, Archive, ArchiveRestore, ArrowDown, ArrowUp, ArrowUpDown, CheckSquare, Loader2, Pencil, Trash2, ArrowUpRight, MoreHorizontal, X, Building2, Lock, AlertTriangle, Users, Share2 } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/fetch";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@workspace/ui/components/dropdown-menu";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/ui/components/select";
import { useDelayedLoading } from "@workspace/ui/hooks/use-delayed-loading";
import { ErrorState } from "@/components/error-state";
import {
  useCasesQuery,
  useUpdateCaseMutation,
  useDeleteCaseMutation,
  useArchiveCaseMutation,
  useUnarchiveCaseMutation,
  useBulkArchiveCasesMutation,
  useBulkUnarchiveCasesMutation,
  type CaseListOrder,
  type CaseListSort,
  type CaseRecord,
  type CaseStatus,
  type UpdateCasePayload,
} from "@/lib/cases/mutations";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";
import { TooltipText } from "@/components/tooltip-text";
import { Pagination } from "@/components/ui/pagination";
import { dateLocale } from "@/lib/i18n/date-locale";
import { CaseOrigin, useInPortfolio } from "@/components/cases/case-origin";
import { useAuthStore } from "@/lib/store/auth.store";
import { useCanEditCases } from "@/lib/cases/permissions";
import { usePortfolioQuery, type CaseCopyRecord } from "@/lib/organizations/queries";
import { useSwitchWorkspace } from "@/lib/organizations/mutations";
import { caseKeys } from "@/lib/query-keys";
import { NewAccountPreview } from "@/components/onboarding/new-account-preview";
import { useIsNewAccount } from "@/lib/onboarding/use-is-new-account";

// Shared look for the page's segmented toggles (workspace, status, creator filter). bg-card/
// bg-muted collapse to the same flat --background in dark mode (see globals.css), so the track
// and active pill need explicit dark-mode fills plus a border, or the selection goes invisible.
const TOGGLE_TRACK = "flex items-center gap-1 rounded-lg border border-border bg-muted dark:bg-white/[0.06] p-1";
const toggleButton = (active: boolean) =>
  `inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3.5 h-8 text-[11px] font-semibold uppercase tracking-wider transition-colors ${
    active ? "bg-card border-border text-foreground shadow-sm dark:bg-white/15" : "border-transparent text-muted-foreground hover:text-foreground"
  }`;

/** Marks a confidential case (ilovelawyer-api #346) in the list. */
function ConfidentialLock({ label }: { label: string }) {
  return <Lock className="h-3 w-3 shrink-0 text-brand-gold" aria-label={label} role="img" />;
}

/** Copies still being made, by the organization they come from, plus any that failed. */
function CopyProgress({ copies }: { copies: CaseCopyRecord[] }) {
  const { t } = useTranslation("case-portfolio");
  const inProgress = new Map<string, number>();
  for (const c of copies) {
    if (c.status !== "FAILED") inProgress.set(c.sourceOrganizationName, (inProgress.get(c.sourceOrganizationName) ?? 0) + 1);
  }
  const failed = copies.filter((c) => c.status === "FAILED");
  if (inProgress.size === 0 && failed.length === 0) return null;
  return (
    <div className="flex flex-col gap-2" aria-live="polite">
      {[...inProgress].map(([orgName, count]) => (
        <p key={orgName} className="flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-3 text-[13px] text-foreground">
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-muted-foreground" aria-hidden="true" />
          {t("portfolioView.copying", { count, orgName })}
        </p>
      ))}
      {failed.map((c) => (
        <p key={c.id} className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/5 px-4 py-3 text-[13px] text-red-700 dark:text-red-400">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {t("portfolioView.copyFailed", { caseName: c.caseName, orgName: c.sourceOrganizationName })}
        </p>
      ))}
    </div>
  );
}

const PAGE_SIZE = 10;

// Each sort is labelled with its column's own header, so the mobile dropdown and the table agree.
const SORT_LABEL_KEYS: Record<CaseListSort, string> = {
  created: "tableCreatedHeader",
  updated: "tableUpdatedHeader",
  opened: "tableOpenedHeader",
};
const SORT_FIELDS = Object.keys(SORT_LABEL_KEYS) as CaseListSort[];

/** A date column header that sorts the list by it — same look as the Audit log's sortable headers:
 * ⇅ (faint) when another column is sorted, ↓/↑ on the sorted one. A new column starts newest
 * first; clicking the sorted one again reverses it. */
function SortableDateHeader({
  field,
  sort,
  onSort,
}: {
  field: CaseListSort;
  sort: { field: CaseListSort; order: CaseListOrder };
  onSort: (field: CaseListSort) => void;
}) {
  const { t } = useTranslation("case-portfolio");
  const active = sort.field === field;
  const Icon = !active ? ArrowUpDown : sort.order === "asc" ? ArrowUp : ArrowDown;
  return (
    <button
      type="button"
      onClick={() => onSort(field)}
      data-tour-id={`cases-sort-${field}`}
      className={`-mx-1 inline-flex min-w-0 cursor-pointer items-center gap-1.5 justify-self-start rounded px-1 py-0.5 uppercase tracking-[1px] transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${active ? "text-foreground" : ""}`}
    >
      <span className="truncate">{t(SORT_LABEL_KEYS[field])}</span>
      <Icon className={`h-3 w-3 shrink-0 ${active ? "" : "opacity-40"}`} aria-hidden="true" />
      <span className="sr-only">
        {active ? t(sort.order === "asc" ? "sortedOldestFirst" : "sortedNewestFirst") : t("sortByColumn")}
      </span>
    </button>
  );
}

// "Sep 24, 2026" (US order), pinned to en-US so the table doesn't shift format with the browser's locale.
// Built per call, not at module load: the locale follows the tenant (en-GB on the UK site).
const noSubscription = () => () => {};

const formatCaseDate = (iso: string) =>
  new Intl.DateTimeFormat(dateLocale(), { month: "short", day: "numeric", year: "numeric" }).format(new Date(iso));

/** A case's notes as one truncated line under the parties; nothing when there are none. */
function CaseNotesLine({ notes }: { notes: string | null }) {
  const line = flattenNotes(notes)
  if (!line) return null
  return (
    <span className="text-muted-foreground/80 text-[12px] truncate" title={notes ?? undefined}>
      {line}
    </span>
  )
}

// Mirrors the real row grid below (name/parties, created/updated/opened dates, open-in links,
// action menu) so the swap from skeleton to real rows doesn't jump layout.
function CaseListSkeleton() {
  return (
    <div className="md:min-w-[750px] lg:min-w-[900px]">
      {Array.from({ length: PAGE_SIZE }).map((_, i) => (
        <div
          key={i}
          className="flex flex-col gap-3 border-b border-border pl-4 pr-6 py-4 md:grid md:grid-cols-[minmax(160px,2fr)_104px_104px_104px_108px_44px] lg:grid-cols-[minmax(180px,2fr)_108px_108px_108px_210px_56px] md:items-center md:gap-4"
        >
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-3 w-2/5" />
          </div>
          <Skeleton className="h-3 w-20" />
          <Skeleton className="hidden md:block h-3 w-20" />
          <Skeleton className="hidden md:block h-3 w-20" />
          <div className="hidden md:flex items-center gap-2">
            <Skeleton className="h-8 w-24 rounded-full" />
            <Skeleton className="h-8 w-20 rounded-full" />
          </div>
          <Skeleton className="h-8 w-8 rounded-full justify-self-end" />
        </div>
      ))}
    </div>
  );
}

export default function CaseManagerDashboard() {
  const { t } = useTranslation("case-portfolio");
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<CaseStatus>("ACTIVE");
  const [sort, setSort] = useState<{ field: CaseListSort; order: CaseListOrder }>({ field: "updated", order: "desc" });
  // Organization view only: every case, or just the ones the user created.
  const [createdByMe, setCreatedByMe] = useState(false);
  const organization = useAuthStore((s) => s.organization);
  const currentUserId = useAuthStore((s) => s.user?.id);
  const workspace = useAuthStore((s) => s.workspace);
  const switchWorkspace = useSwitchWorkspace();
  // A member of a real organization also has a portfolio to switch to; someone in their
  // personal workspace is already looking at it.
  const hasPortfolioTab = !!organization && !organization.isPersonal;
  const inPortfolio = useInPortfolio();
  // Rename/archive/restore follow each case's own edit access, which the list returns per row: an
  // org OWNER/ADMIN, or an EDIT/ADMIN grant — a MANAGER/MEMBER gets one on the cases they create.
  // Until a row says, fall back to the role rule. Deleting stays with the OWNER/ADMIN (or the
  // portfolio's owner) even with edit access — see ilovelawyer-api's CaseAccess.assertCanDelete.
  const canEditByRole = useCanEditCases();
  const canEditCase = (c: CaseRecord) => c.canEdit ?? canEditByRole;
  const canDeleteCase = (c: CaseRecord) => canEditByRole && canEditCase(c);
  const portfolioQuery = usePortfolioQuery({ enabled: !!organization });
  const copies = portfolioQuery.data?.copies ?? [];
  const [editingCase, setEditingCase] = useState<CaseRecord | null>(null);
  const [deletingCase, setDeletingCase] = useState<CaseRecord | null>(null);
  const [archivingCase, setArchivingCase] = useState<CaseRecord | null>(null);
  const [sharingCase, setSharingCase] = useState<CaseRecord | null>(null);
  // An organization case is shared among that organization's members. A portfolio case is shared
  // with individual registered users, read-only — except a copy kept from an organization the
  // user has left, whose client material stays with that organization. Archived cases can't be
  // shared until restored. A site without case sharing (config/tenant-codes) offers none of it.
  const sharingEnabled = useCapabilityEnabled("caseSharing");
  const canShareCase = (c: CaseRecord) =>
    sharingEnabled && c.status !== "ARCHIVED" && (inPortfolio ? !c.copiedFromCaseId : hasPortfolioTab);
  // "Shared with me": portfolio cases other people shared with this user. Shown once there are
  // any, or when a share notification links here with ?view=shared.
  // Until the user picks a view themselves, the link decides. Read through useSyncExternalStore so
  // the server render (no query string) and hydration agree.
  const linkedToShared = React.useSyncExternalStore(
    noSubscription,
    () => new URLSearchParams(window.location.search).get("view") === "shared",
    () => false,
  );
  const [pickedShared, setShowShared] = useState<boolean | null>(null);
  const showShared = pickedShared ?? linkedToShared;
  const sharedCases = useSharedCasesQuery();
  const hasSharedTab = showShared || (sharedCases.data?.length ?? 0) > 0;
  // Bulk selection — available on both tabs (Active gets bulk archive, Archived gets bulk
  // restore), scoped to the current page of results (same "select what's on screen" scope as
  // DocumentFolderBrowser's bulk selection), so it's cleared whenever the page, tab, or search
  // changes out from under it rather than silently acting on ids no longer visible.
  const [selectMode, setSelectMode] = useState(false);
  const [selectedCaseIds, setSelectedCaseIds] = useState<Set<string>>(new Set());
  const [confirmingBulkArchive, setConfirmingBulkArchive] = useState(false);
  const [confirmingBulkRestore, setConfirmingBulkRestore] = useState(false);

  const exitSelectMode = () => {
    setSelectMode(false);
    setSelectedCaseIds(new Set());
  };

  const switchStatusFilter = (next: CaseStatus) => {
    setStatusFilter(next);
    setPage(1);
    exitSelectMode();
  };

  const switchCreatedByMe = (next: boolean) => {
    setCreatedByMe(next);
    setPage(1);
    exitSelectMode();
  };

  // Clicking the sorted column reverses it; any other column starts newest first.
  const switchSort = (field: CaseListSort) => {
    setSort((current) =>
      current.field === field ? { field, order: current.order === "asc" ? "desc" : "asc" } : { field, order: "desc" },
    );
    setPage(1);
    exitSelectMode();
  };

  const openWorkspace = (next: "organization" | "portfolio") => {
    setShowShared(false);
    switchWorkspace(next);
    setPage(1);
    exitSelectMode();
  };

  // Debounce so we don't fire a request on every keystroke while searching across
  // the user's full case set (not just the cases already loaded on this page). Resetting
  // the page here too (rather than in a separate effect keyed off debouncedSearch) keeps
  // both updates inside the same async callback instead of a synchronous effect body.
  React.useEffect(() => {
    const handle = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(handle);
  }, [searchQuery]);

  const { data, isLoading: isFetching, isError, refetch } = useCasesQuery(
    page,
    PAGE_SIZE,
    debouncedSearch,
    statusFilter,
    !inPortfolio && createdByMe ? (currentUserId ?? undefined) : undefined,
    { sort: sort.field, order: sort.order },
  );
  const isLoading = useDelayedLoading(isFetching);
  const cases = data?.data ?? [];
  const editableCases = cases.filter(canEditCase);
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));

  // The current page can outlive the data that justified it — e.g. archiving/deleting the
  // last case on the last page shrinks totalPages out from under `page`. Snap back to the
  // new last page rather than rendering a blank result with no cases and no empty-state copy.
  React.useEffect(() => {
    if (data && page > totalPages) {
      setPage(totalPages);
    }
  }, [data, page, totalPages]);

  // A selection is scoped to the current page's ids — paging away (or a new search/page of
  // results replacing them) makes it stale, so drop it rather than let "Select all" silently
  // point at cases no longer on screen.
  React.useEffect(() => {
    exitSelectMode();
  }, [page, debouncedSearch]);

  // A copy finishing turns it into a real case in the portfolio — refetch the list when the
  // number still in progress drops.
  const queryClient = useQueryClient();
  const copiesInProgress = copies.filter((c) => c.status !== "FAILED").length;
  const previousInProgress = React.useRef(copiesInProgress);
  React.useEffect(() => {
    if (copiesInProgress < previousInProgress.current) queryClient.invalidateQueries({ queryKey: caseKeys.lists() });
    previousInProgress.current = copiesInProgress;
  }, [copiesInProgress, queryClient]);

  const { mutateAsync: updateCase, isPending: isUpdating } = useUpdateCaseMutation();
  const { mutateAsync: deleteCase, isPending: isDeleting } = useDeleteCaseMutation();
  const { mutateAsync: archiveCase, isPending: isArchiving } = useArchiveCaseMutation();
  const { mutate: unarchiveCase } = useUnarchiveCaseMutation();
  const { mutateAsync: bulkArchiveCases, isPending: isBulkArchiving } = useBulkArchiveCasesMutation();
  const { mutateAsync: bulkUnarchiveCases, isPending: isBulkRestoring } = useBulkUnarchiveCasesMutation();

  const toggleCaseSelected = (id: string) => {
    setSelectedCaseIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Only cases the user can change are selectable, so a bulk action never includes one it can't.
  const allCasesSelected = editableCases.length > 0 && selectedCaseIds.size === editableCases.length;

  const toggleSelectAllCases = () => {
    setSelectedCaseIds(allCasesSelected ? new Set() : new Set(editableCases.map((c) => c.id)));
  };

  const handleBulkArchive = async () => {
    const ids = [...selectedCaseIds];
    const result = await bulkArchiveCases(ids);
    setConfirmingBulkArchive(false);
    exitSelectMode();
    if (result.failed.length > 0) {
      toast.error(t("archiveCasesError", { count: result.failed.length }));
    }
  };

  const handleBulkRestore = async () => {
    const ids = [...selectedCaseIds];
    const result = await bulkUnarchiveCases(ids);
    setConfirmingBulkRestore(false);
    exitSelectMode();
    if (result.failed.length > 0) {
      toast.error(t("restoreCasesError", { count: result.failed.length }));
    }
  };

  const handleSaveEdit = async (payload: UpdateCasePayload) => {
    if (!editingCase) return;
    await updateCase({ id: editingCase.id, payload });
    setEditingCase(null);
  };

  const handleConfirmDelete = async () => {
    if (!deletingCase) return;
    await deleteCase(deletingCase.id);
    setDeletingCase(null);
  };

  const handleConfirmArchive = async () => {
    if (!archivingCase) return;
    await archiveCase(archivingCase.id);
    setArchivingCase(null);
  };

  // A new case lands in whichever workspace is open. For a member of a real organization the
  // button names it, so an organization case and a private portfolio case can't be confused;
  // someone with only a personal workspace gets the plain button.
  const newCaseTarget: "organization" | "portfolio" | null = hasPortfolioTab
    ? inPortfolio
      ? "portfolio"
      : "organization"
    : null;

  const handleNewFiling = () => {
    router.push("/homepage/create-case");
  };

  // A truly empty portfolio (no cases at all, no search in progress) gets the richer
  // onboarding empty state; a search that simply came up empty gets the plainer one below.
  // The onboarding state only makes sense for the Active tab — the Archived tab gets its
  // own empty state further below instead.
  const isPortfolioEmpty =
    !isLoading && !isError && statusFilter === "ACTIVE" && debouncedSearch === "" && !(createdByMe && !inPortfolio) && data?.total === 0;
  // No cases and no consultations either: show what the account will look like instead of the
  // three-step card, and move the steps under the call to action.
  // A firm founder invited by a client lands in the empty firm while that client's case was copied
  // into "My work" (#735): point there instead of showing the sample account.
  const ownCases = useQuery({
    enabled: isPortfolioEmpty && hasPortfolioTab && !inPortfolio && !!currentUserId,
    queryKey: [...caseKeys.all, "own-total", currentUserId],
    queryFn: () =>
      apiFetch<{ total: number }>("/api/my-cases?page=1&limit=1&status=ACTIVE", {
        headers: { "X-Organization-Id": `user:${currentUserId}` },
      }),
  });
  const hasOwnCases = (ownCases.data?.total ?? 0) > 0;
  // Waits for the count, so the sample doesn't flash before the card replaces it.
  const isNewAccount = useIsNewAccount(isPortfolioEmpty) && !hasOwnCases && !ownCases.isLoading;
  const emptySteps = [
    { n: "I", title: t("emptyState.step1Title"), body: t("emptyState.step1Body") },
    { n: "II", title: t("emptyState.step2Title"), body: t("emptyState.step2Body") },
    { n: "III", title: t("emptyState.step3Title"), body: t("emptyState.step3Body") },
  ];
  const isArchivedEmpty = !isLoading && !isError && statusFilter === "ARCHIVED" && debouncedSearch === "" && data?.total === 0;
  const isSearchEmpty =
    !isLoading && !isError && (debouncedSearch !== "" || (createdByMe && !inPortfolio && statusFilter === "ACTIVE")) && cases.length === 0;

  return (
    <PageShell>
      <main className="max-w-[1280px] w-full mx-auto px-6 md:px-12 pt-24 pb-16 relative z-10 flex flex-col gap-8">
        <div className="flex items-end justify-between gap-6 flex-wrap">
          <div className="flex flex-col gap-3.5">
            <span className="flex items-center gap-2 text-[10px] font-semibold tracking-[1.2px] uppercase text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-gold" aria-hidden="true" />
              {t("caseCountBadge", { count: showShared ? (sharedCases.data?.length ?? 0) : (data?.total ?? cases.length) })}
            </span>
            <h1 className="font-['Libre_Caslon_Text'] text-[23px] sm:text-[clamp(34px,3.6vw,48px)] font-light leading-none tracking-[-0.02em] text-foreground">
              {t("title")}
            </h1>
            <p className="text-muted-foreground text-[13px] sm:text-[15px] leading-relaxed max-w-[520px]">
              {showShared ? t("portfolioView.sharedSubtitle") : inPortfolio ? t(sharingEnabled ? "portfolioView.portfolioSubtitle" : "portfolioView.portfolioSubtitleNoSharing") : t("listSubtitle")}
            </p>
          </div>

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={handleNewFiling}
                data-tour-id="cases-new"
                className={`flex items-center gap-2.5 font-semibold text-[11px] tracking-[1.2px] uppercase px-6 h-[42px] max-w-full rounded-full transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold/50 ${
                  newCaseTarget === "portfolio"
                    ? "border border-foreground/80 text-foreground bg-transparent hover:bg-foreground/5"
                    : "bg-brand-gold text-brand-gold-foreground hover:opacity-85"
                }`}
              >
                {newCaseTarget === "organization" && <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                {newCaseTarget === "portfolio" && <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                <span className="truncate max-w-[260px]">
                  {newCaseTarget === "organization"
                    ? t("portfolioView.newOrgCase", { orgName: organization?.name ?? "" })
                    : newCaseTarget === "portfolio"
                      ? t("portfolioView.newPortfolioCase")
                      : t("newCase")}
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
            </TooltipTrigger>
            <TooltipContent>
              {newCaseTarget === "organization"
                ? t("portfolioView.newOrgCaseTooltip", { orgName: organization?.name ?? "" })
                : newCaseTarget === "portfolio"
                  ? t("portfolioView.newPortfolioCaseTooltip")
                  : "Start a new case intake form"}
            </TooltipContent>
          </Tooltip>
        </div>

        {(hasPortfolioTab || hasSharedTab) && (
          <div className={`${TOGGLE_TRACK} self-start flex-wrap`} role="group" aria-label={t("portfolioView.switchLabel")}>
            {hasPortfolioTab && (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => openWorkspace("organization")}
                  aria-pressed={!showShared && workspace === "organization"}
                  className={`${toggleButton(!showShared && workspace === "organization")} max-w-[220px] normal-case tracking-normal text-[12px]`}
                >
                  <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{organization.name}</span>
                </button>
              </TooltipTrigger>
              <TooltipContent>{t("portfolioView.orgTabTooltip", { orgName: organization?.name ?? "" })}</TooltipContent>
            </Tooltip>
            )}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  // In a personal workspace this is already the portfolio; it just leaves "Shared with me".
                  onClick={() => (hasPortfolioTab ? openWorkspace("portfolio") : setShowShared(false))}
                  aria-pressed={!showShared && inPortfolio}
                  className={`${toggleButton(!showShared && inPortfolio)} normal-case tracking-normal text-[12px]`}
                >
                  <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {t("portfolioView.portfolioTab")}
                </button>
              </TooltipTrigger>
              <TooltipContent>{t("portfolioView.portfolioTabTooltip")}</TooltipContent>
            </Tooltip>
            {hasSharedTab && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => {
                      setShowShared(true);
                      exitSelectMode();
                    }}
                    aria-pressed={showShared}
                    className={`${toggleButton(showShared)} normal-case tracking-normal text-[12px]`}
                  >
                    <Share2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {t("portfolioView.sharedTab")}
                  </button>
                </TooltipTrigger>
                <TooltipContent>{t("portfolioView.sharedTabTooltip")}</TooltipContent>
              </Tooltip>
            )}
          </div>
        )}

        {showShared && <SharedCasesList />}

        {!showShared && inPortfolio && <CopyProgress copies={copies} />}

        {!showShared && (
        <>

        <div className="flex flex-wrap items-center gap-4">
            <div data-tour-id="cases-search" className="relative w-full sm:max-w-80 flex items-center">
            <span className="absolute left-4 text-muted-foreground">
              <Search className="w-4 h-4" />
            </span>
            {/* text-base (16px) on mobile avoids iOS Safari's auto-zoom-on-focus; sm:text-[13px]
             * restores the original compact desktop size once that's no longer a risk. */}
            <input
              type="text"
              className="w-full bg-card border border-border rounded-full h-11 sm:h-10 pl-11 pr-9 outline-none font-['Inter'] text-base sm:text-[13px] hover:border-foreground/30 focus:border-foreground focus:ring-2 focus:ring-foreground/5 transition-colors"
              placeholder={t("searchPlaceholder")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-3 flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={t("clearSearch")}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>{t("clearSearch")}</TooltipContent>
              </Tooltip>
            )}
          </div>

          <div data-tour-id="cases-filters" className={TOGGLE_TRACK}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => switchStatusFilter("ACTIVE")}
                  aria-pressed={statusFilter === "ACTIVE"}
                  className={toggleButton(statusFilter === "ACTIVE")}
                >
                  {t("statusToggle.active")}
                </button>
              </TooltipTrigger>
              <TooltipContent><TooltipText id="showActiveCases" /></TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => switchStatusFilter("ARCHIVED")}
                  aria-pressed={statusFilter === "ARCHIVED"}
                  className={toggleButton(statusFilter === "ARCHIVED")}
                >
                  {t("statusToggle.archived")}
                </button>
              </TooltipTrigger>
              <TooltipContent><TooltipText id="showArchivedCases" /></TooltipContent>
            </Tooltip>
          </div>

          {!inPortfolio && (
            <div className={TOGGLE_TRACK} role="group" aria-label={t("portfolioView.creatorFilterLabel")}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button type="button" onClick={() => switchCreatedByMe(false)} aria-pressed={!createdByMe} className={toggleButton(!createdByMe)}>
                    {t("portfolioView.filterAll")}
                  </button>
                </TooltipTrigger>
                <TooltipContent>{t("portfolioView.filterAllTooltip")}</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button type="button" onClick={() => switchCreatedByMe(true)} aria-pressed={createdByMe} className={toggleButton(createdByMe)}>
                    {t("portfolioView.filterMine")}
                  </button>
                </TooltipTrigger>
                <TooltipContent>{t("portfolioView.filterMineTooltip")}</TooltipContent>
              </Tooltip>
            </div>
          )}

          {/* Mobile only: the stacked cards have no column headers to click (md+ sorts from those).
           * Picking the option that's already selected doesn't fire onValueChange, so reversing
           * the order gets its own button. */}
          <div data-tour-id="cases-sort-menu" className="flex shrink-0 items-center gap-2 md:hidden">
            <Select value={sort.field} onValueChange={(v) => switchSort(v as CaseListSort)}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <SelectTrigger
                    aria-label={t("sortBy")}
                    className="h-10 w-auto shrink-0 gap-2 rounded-full bg-card px-4 text-[13px] hover:border-foreground/30 focus:border-foreground focus:ring-2 focus:ring-foreground/5"
                  >
                    <span className="text-muted-foreground">{t("sortBy")}</span>
                    <SelectValue />
                  </SelectTrigger>
                </TooltipTrigger>
                <TooltipContent>{t("sortBy")}</TooltipContent>
              </Tooltip>
              <SelectContent align="end" className="w-auto">
                {SORT_FIELDS.map((value) => (
                  <SelectItem key={value} value={value}>
                    {t(SORT_LABEL_KEYS[value])}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => switchSort(sort.field)}
                  aria-label={t(sort.order === "asc" ? "sortedOldestFirst" : "sortedNewestFirst")}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-[13px] transition-colors hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/5"
                >
                  {sort.order === "asc" ? <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" /> : <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />}
                  {t(sort.order === "asc" ? "sortOldest" : "sortNewest")}
                </button>
              </TooltipTrigger>
              <TooltipContent>{t("reverseOrder")}</TooltipContent>
            </Tooltip>
          </div>

          {/* Grouped with the status toggle as a sibling, not off on its own — both are
           * compact enough to wrap onto the same line together once the (full-width-on-
           * mobile) search box above has taken its own line. The full bulk-action bar below
           * (checkbox/count/archive/cancel) is different enough — and wide enough — that it
           * still expands into its own row instead of joining this cluster. */}
          {!isLoading && !isError && editableCases.length > 0 && !selectMode && (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => setSelectMode(true)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap text-muted-foreground transition-colors hover:border-primary/30 hover:bg-muted hover:text-foreground dark:hover:bg-overlay-hover"
                >
                  <CheckSquare className="h-3 w-3 shrink-0" aria-hidden="true" />
                  {t("selectCases")}
                </button>
              </TooltipTrigger>
              <TooltipContent>{t("selectCases")}</TooltipContent>
            </Tooltip>
          )}
        </div>

        {/* Bulk-action bar — select-all checkbox + count, action button, Cancel. Active gets
         * bulk archive, Archived gets bulk restore — see the action button branch below.
         * No separate "Deselect all" — the select-all checkbox already does that (unchecking
         * it clears the selection), so a second control for the same thing was redundant; the
         * archive/restore button now sits in the space that freed up, back on the one row.
         * Cancel (X) is pinned to the card's own top-right corner rather than sitting inline. */}
        {!isLoading && !isError && editableCases.length > 0 && selectMode && (
          <div className="relative flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2.5 pr-9 dark:bg-overlay-hover/40">
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={exitSelectMode}
                  disabled={isBulkArchiving || isBulkRestoring}
                  aria-label={t("editModal.cancel")}
                  className="absolute top-2 right-2 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-overlay-hover"
                >
                  <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </button>
              </TooltipTrigger>
              <TooltipContent>{t("editModal.cancel")}</TooltipContent>
            </Tooltip>

            <label className="flex shrink-0 cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
              <input
                type="checkbox"
                checked={allCasesSelected}
                onChange={toggleSelectAllCases}
                className="h-4 w-4 shrink-0 cursor-pointer rounded border-border accent-brand-gold"
              />
              {t("selectAllCases")}
              <span className="rounded-full bg-background px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                {t("selectedCasesCount", { count: selectedCaseIds.size })}
              </span>
            </label>
            <div className="flex shrink-0 items-center">
              {statusFilter === "ARCHIVED" ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      disabled={selectedCaseIds.size === 0 || isBulkRestoring}
                      onClick={() => setConfirmingBulkRestore(true)}
                      className="inline-flex items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/10 py-1.5 pr-3.5 pl-3 text-xs font-semibold whitespace-nowrap text-blue-600 transition-colors hover:border-blue-500/50 hover:bg-blue-500/15 disabled:cursor-not-allowed disabled:opacity-40 dark:text-blue-400"
                    >
                      {isBulkRestoring ? (
                        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
                      ) : (
                        <ArchiveRestore className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      )}
                      {t("restoreSelectedCases")}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>{t("restoreSelectedCases")}</TooltipContent>
                </Tooltip>
              ) : (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      disabled={selectedCaseIds.size === 0 || isBulkArchiving}
                      onClick={() => setConfirmingBulkArchive(true)}
                      className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 py-1.5 pr-3.5 pl-3 text-xs font-semibold whitespace-nowrap text-amber-600 transition-colors hover:border-amber-500/50 hover:bg-amber-500/15 disabled:cursor-not-allowed disabled:opacity-40 dark:text-amber-400"
                    >
                      {isBulkArchiving ? (
                        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
                      ) : (
                        <Archive className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      )}
                      {t("archiveSelectedCases")}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>{t("archiveSelectedCases")}</TooltipContent>
                </Tooltip>
              )}
            </div>
          </div>
        )}

        {isLoading && <CaseListSkeleton />}

        {isError && <ErrorState message={t("loadError")} retryLabel={t("retry")} onRetry={() => refetch()} />}

        {!isLoading && !isError && cases.length > 0 && (
          <div className="md:overflow-x-auto lg:overflow-visible">
            {/* Column header only makes sense once the row below is actually a grid (md+) —
             * the stacked mobile card has no columns to label. */}
            <div className="hidden md:grid md:grid-cols-[minmax(160px,2fr)_104px_104px_104px_108px_44px] lg:grid-cols-[minmax(180px,2fr)_108px_108px_108px_210px_56px] gap-4 md:min-w-[750px] lg:min-w-[900px] pl-4 pr-6 py-3 border-b border-border text-[10px] font-semibold tracking-[1px] uppercase text-muted-foreground">
              <span>{t("tableCaseHeader")}</span>
              {SORT_FIELDS.map((field) => (
                <SortableDateHeader key={field} field={field} sort={sort} onSort={switchSort} />
              ))}
              <span className="pl-[17px]">{t("tableOpenInHeader")}</span>
              {/* Kept as an empty cell without actions, so the grid columns still line up. */}
              <span className="text-right">{editableCases.length > 0 ? t("tableActionHeader") : null}</span>
            </div>
            <div className="md:min-w-[750px] lg:min-w-[900px]">
              {cases.map((c) => (
                <div
                  key={c.id}
                  className="group/row flex flex-col gap-3 border-b border-border pl-4 pr-6 py-4 transition-colors md:grid md:grid-cols-[minmax(160px,2fr)_104px_104px_104px_108px_44px] lg:grid-cols-[minmax(180px,2fr)_108px_108px_108px_210px_56px] md:items-center md:gap-4 md:rounded-lg md:hover:bg-card dark:md:hover:bg-overlay-hover"
                >
                  {selectMode && canEditCase(c) ? (
                    <div
                      role="checkbox"
                      aria-checked={selectedCaseIds.has(c.id)}
                      aria-label={t("selectCase", { caseName: c.caseName })}
                      tabIndex={0}
                      onClick={() => toggleCaseSelected(c.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          toggleCaseSelected(c.id);
                        }
                      }}
                      className="min-w-0 flex cursor-pointer items-center gap-3 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                    >
                      <input
                        type="checkbox"
                        checked={selectedCaseIds.has(c.id)}
                        readOnly
                        tabIndex={-1}
                        aria-hidden="true"
                        className="h-4 w-4 shrink-0 rounded border-border accent-brand-gold"
                      />
                      <div className="min-w-0 flex flex-col gap-1">
                        <span className="flex min-w-0 items-center gap-1.5 font-['Libre_Caslon_Text'] text-[15px] sm:text-[16px] leading-tight text-foreground">
                          <span className="truncate">{c.caseName}</span>
                          {c.confidential && <ConfidentialLock label={t("confidentialTooltip")} />}
                        </span>
                        <span className="text-muted-foreground text-[12px] truncate">
                          {c.parties.length > 0 ? c.parties.map((p) => p.name).join(" · ") : t("noPartyListed")}
                        </span>
                        <CaseNotesLine notes={c.notes} />
                        <CaseOrigin caseRecord={c} />
                      </div>
                    </div>
                  ) : (
                    <Link href={`/homepage/case-portfolio/${c.id}`} className="min-w-0 flex flex-col gap-1">
                      <span className="flex min-w-0 items-center gap-1.5 font-['Libre_Caslon_Text'] text-[15px] sm:text-[16px] leading-tight text-foreground">
                        <span className="truncate">{c.caseName}</span>
                        {c.confidential && <ConfidentialLock label={t("confidentialTooltip")} />}
                      </span>
                      <span className="text-muted-foreground text-[12px] truncate">
                        {c.parties.length > 0 ? c.parties.map((p) => p.name).join(" · ") : t("noPartyListed")}
                      </span>
                      <CaseNotesLine notes={c.notes} />
                      <CaseOrigin caseRecord={c} />
                    </Link>
                  )}

                  {/* Below md this becomes the card's second row (date, links, and the action
                   * menu on one line); at md+ each `contents` wrapper drops out so date, links,
                   * and the action menu resume being their own grid columns, matching the header
                   * row above. */}
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 md:contents">
                    {/* Below md the three dates share one full-width line above the links (labelled,
                     * since there's no column header there); at md+ this wrapper drops out so each
                     * date becomes its own grid column under the header row. */}
                    <div className="flex basis-full flex-wrap gap-x-4 gap-y-0.5 text-[12px] text-muted-foreground md:contents">
                      <span className="md:text-[13px] md:text-foreground">
                        <span className="md:hidden">{t("tableCreatedHeader")} </span>
                        {formatCaseDate(c.createdAt)}
                      </span>
                      <span className="md:text-[13px] md:text-foreground">
                        <span className="md:hidden">{t("tableUpdatedHeader")} </span>
                        {formatCaseDate(c.updatedAt)}
                      </span>
                      <span className="md:text-[13px] md:text-foreground">
                        <span className="md:hidden">{t("tableOpenedHeader")} </span>
                        {c.lastOpenedAt ? formatCaseDate(c.lastOpenedAt) : t("neverOpened")}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 md:contents">
                      <div className="flex items-center gap-2">
                        {/* Hidden below lg — the case name/party block above is already a link
                         * to this same Workspace route, so on mobile (where every button is
                         * competing for the same ~300px row) this would just be a second,
                         * redundant way to do what tapping the row already does. Desktop keeps
                         * it for parity with the "Open in" column header. */}
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Link
                              href={`/homepage/case-portfolio/${c.id}`}
                              data-tour-id="case-row-workspace"
                              className="hidden lg:flex h-8 items-center px-4 rounded-full border border-border text-[10px] font-semibold tracking-[1.2px] uppercase text-foreground hover:border-foreground/40 transition-colors"
                            >
                              {t("overview.tabWorkspace")}
                            </Link>
                          </TooltipTrigger>
                          <TooltipContent>{t("row.openInWorkspace", { caseName: c.caseName })}</TooltipContent>
                        </Tooltip>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Link
                              href={`/homepage/terminal/${c.id}`}
                              data-tour-id="case-row-terminal"
                              className="flex h-11 md:h-8 items-center px-4 rounded-full border border-border text-[10px] font-semibold tracking-[1.2px] uppercase text-foreground hover:border-brand-gold hover:text-brand-gold transition-colors"
                            >
                              {t("openTerminalShort")}
                            </Link>
                          </TooltipTrigger>
                          <TooltipContent>{t("row.openInTerminal", { caseName: c.caseName })}</TooltipContent>
                        </Tooltip>
                      </div>

                      {canEditCase(c) && (
                        <div className="flex justify-end">
                          <DropdownMenu>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <DropdownMenuTrigger asChild>
                                  <button
                                    type="button"
                                    className="flex h-11 w-11 md:h-8 md:w-8 items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-background transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 data-[state=open]:bg-background data-[state=open]:text-foreground"
                                    aria-label={t("rowActions", { caseName: c.caseName })}
                                  >
                                    <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
                                  </button>
                                </DropdownMenuTrigger>
                              </TooltipTrigger>
                              <TooltipContent>{t("rowActions", { caseName: c.caseName })}</TooltipContent>
                            </Tooltip>
                            <DropdownMenuContent>
                              {c.status === "ARCHIVED" ? (
                                <>
                                  <DropdownMenuItem onSelect={() => unarchiveCase(c.id)}>
                                    <ArchiveRestore className="w-3.5 h-3.5" aria-hidden="true" />
                                    {t("unarchiveCaseCta")}
                                  </DropdownMenuItem>
                                  {canDeleteCase(c) && (
                                    <>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem variant="destructive" onSelect={() => setDeletingCase(c)}>
                                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                        {t("editModal.deleteCase")}
                                      </DropdownMenuItem>
                                    </>
                                  )}
                                </>
                              ) : (
                                <>
                                  <DropdownMenuItem onSelect={() => setEditingCase(c)}>
                                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                    {t("editModal.editCase")}
                                  </DropdownMenuItem>
                                  {canShareCase(c) && (
                                    <DropdownMenuItem onSelect={() => setSharingCase(c)}>
                                      <Users className="w-3.5 h-3.5" aria-hidden="true" />
                                      {t("share.button")}
                                    </DropdownMenuItem>
                                  )}
                                  <DropdownMenuItem onSelect={() => setArchivingCase(c)}>
                                    <Archive className="w-3.5 h-3.5" aria-hidden="true" />
                                    {t("archiveCaseCta")}
                                  </DropdownMenuItem>
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {!isLoading && !isError && cases.length > 0 && totalPages > 1 && (
          <Pagination
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            labels={{
              previous: t("pagination.previous"),
              next: t("pagination.next"),
            }}
            className="justify-center pt-2"
          />
        )}

        {isSearchEmpty && (
          <div className="flex flex-col items-center justify-center text-center py-16 -mt-4">
            <div className="w-16 h-16 bg-card rounded-full flex items-center justify-center mb-4 text-muted-foreground">
              <Briefcase className="h-6 w-6" aria-hidden="true" />
            </div>
            <h4 className="font-['Libre_Caslon_Text'] text-[22px] text-foreground mb-2">{t("noMatchingCases")}</h4>
            <p className="text-muted-foreground text-[15px] max-w-[320px]">
              {t("noMatchingCasesHint")}
            </p>
          </div>
        )}

        {isArchivedEmpty && (
          <div className="flex flex-col items-center justify-center text-center py-16 -mt-4">
            <div className="w-16 h-16 bg-card rounded-full flex items-center justify-center mb-4 text-muted-foreground">
              <Archive className="h-6 w-6" aria-hidden="true" />
            </div>
            <h4 className="font-['Libre_Caslon_Text'] text-[22px] text-foreground mb-2">{t("noArchivedCases")}</h4>
            <p className="text-muted-foreground text-[15px] max-w-[320px]">
              {t("noArchivedCasesHint")}
            </p>
          </div>
        )}

        {isPortfolioEmpty && hasOwnCases && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-gold/40 bg-card px-5 py-4">
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium text-foreground">{t("portfolioView.ownCasesTitle")}</span>
              <span className="text-[13px] text-muted-foreground">{t("portfolioView.ownCasesBody")}</span>
            </div>
            <button
              type="button"
              onClick={() => openWorkspace("portfolio")}
              className="flex items-center gap-2 rounded-full bg-brand-gold px-5 h-10 text-[11px] font-semibold uppercase tracking-[1.2px] text-brand-gold-foreground transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold/50"
            >
              {t("portfolioView.ownCasesOpen")}
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {isPortfolioEmpty && (
          <div className="flex-1 flex items-center justify-center py-12">
            <div className="w-full max-w-[880px] grid grid-cols-1 md:grid-cols-[1.1fr_0.9fr] gap-12 md:gap-16 items-center">
              <div className="flex flex-col gap-5">
                <h2 className="font-['Libre_Caslon_Text'] text-[clamp(30px,4vw,44px)] font-light leading-[0.98] tracking-[-0.02em] text-foreground">
                  {t("emptyState.heading1")}<br />{t("emptyState.heading2")}
                </h2>
                <p className="text-muted-foreground text-[15px] leading-relaxed max-w-[440px]">
                  {t("emptyState.body")}
                </p>
                {isNewAccount && (
                  <ol className="flex flex-col gap-2">
                    {emptySteps.map((s) => (
                      <li key={s.n} className="grid grid-cols-[24px_1fr] gap-2 text-[13px] leading-relaxed">
                        <span className="font-['Libre_Caslon_Text'] text-brand-gold">{s.n}</span>
                        <span>
                          <span className="font-medium text-foreground">{s.title}</span>
                          <span className="text-muted-foreground"> · {s.body}</span>
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={handleNewFiling}
                      data-tour-id="cases-create-first"
                      className="self-start flex items-center gap-2.5 bg-brand-gold text-brand-gold-foreground font-semibold text-[11px] tracking-[1.2px] uppercase px-6 h-11 rounded-full hover:opacity-85 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold/50"
                    >
                      {t("emptyState.cta")}
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent><TooltipText id="newCaseIntake" /></TooltipContent>
                </Tooltip>
              </div>

              {isNewAccount ? (
                <NewAccountPreview className="min-w-0" />
              ) : (
                <div className="flex flex-col border border-border rounded-2xl bg-card overflow-hidden">
                  {emptySteps.map((s) => (
                    <div key={s.n} className="flex gap-4 px-5 py-4.5 border-b border-border last:border-b-0">
                      <span className="font-['Libre_Caslon_Text'] text-sm text-brand-gold w-6 shrink-0">{s.n}</span>
                      <div className="flex flex-col gap-1">
                        <span className="text-sm font-medium text-foreground">{s.title}</span>
                        <span className="text-[12.5px] text-muted-foreground leading-relaxed">{s.body}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
        </>
        )}
      </main>

      {editingCase && (
        <EditCaseModal
          key={editingCase.id}
          caseRecord={editingCase}
          isSubmitting={isUpdating}
          onSubmit={handleSaveEdit}
          onClose={() => setEditingCase(null)}
        />
      )}

      {deletingCase && (
        <DeleteCaseModal
          key={deletingCase.id}
          caseRecord={deletingCase}
          isDeleting={isDeleting}
          onConfirm={() => void handleConfirmDelete()}
          onClose={() => setDeletingCase(null)}
        />
      )}

      {archivingCase && (
        <ArchiveCaseModal
          key={archivingCase.id}
          caseRecord={archivingCase}
          isArchiving={isArchiving}
          onConfirm={() => void handleConfirmArchive()}
          onClose={() => setArchivingCase(null)}
        />
      )}

      {sharingCase && (
        <ShareCaseDialog key={sharingCase.id} caseId={sharingCase.id} caseName={sharingCase.caseName} onClose={() => setSharingCase(null)} />
      )}

      {confirmingBulkArchive && (
        <BulkArchiveCasesModal
          count={selectedCaseIds.size}
          isArchiving={isBulkArchiving}
          onConfirm={() => void handleBulkArchive()}
          onClose={() => setConfirmingBulkArchive(false)}
        />
      )}

      {confirmingBulkRestore && (
        <BulkRestoreCasesModal
          count={selectedCaseIds.size}
          isRestoring={isBulkRestoring}
          onConfirm={() => void handleBulkRestore()}
          onClose={() => setConfirmingBulkRestore(false)}
        />
      )}
    </PageShell>
  );
}
