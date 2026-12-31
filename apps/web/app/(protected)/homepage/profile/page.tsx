"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { LawyerAddendumLink } from "@/components/account/lawyer-addendum";
import { PrivacyComplaintForm } from "@/components/account/privacy-complaint-form";
import { useTenantCodeHint } from "@/components/tenant-code-provider";
import { AtSign, CalendarDays, Camera, Check, Clock, Download, KeyRound, LogOut, Mail, Pencil, ShieldCheck, Sparkles, Trash2, User } from "lucide-react";
import { useGoogleLogin } from "@react-oauth/google";
import { useTranslation } from "react-i18next";
import { PageShell } from "@/components/page-shell";
import { UserAvatar } from "@/components/user-avatar";
import DeleteAccountModal from "@/components/account/delete-account-modal";
import ChangePasswordModal from "@/components/account/change-password-modal";
import ExportDataModal from "@/components/account/export-data-modal";
import SwitchOffAiModal from "@/components/account/switch-off-ai-modal";
import { ClientRequestsSettings } from "@/components/account/client-requests-settings";
import { SubscriptionSection } from "@/components/account/subscription-section";
import { PaymentCardSection } from "@/components/organization/payment-card-section";
import { useCapabilityEnabled } from "@/components/capability-gate";
import { isFeatureEnabled } from "@/config/tenant-codes/capabilities";
import { googleOAuthClientId } from "@/config/google-oauth";
import { OWN_WORKSPACE_ID, useAuthStore } from "@/lib/store/auth.store";
import { useLogoutMutation } from "@/lib/auth/mutations";
import {
  ACCOUNT_DELETION_GRACE_PERIOD_DAYS,
  useCancelDeletionMutation,
  useChangePasswordMutation,
  useConnectGoogleCalendarMutation,
  useDisconnectGoogleCalendarMutation,
  useRemoveAvatarMutation,
  useUploadAvatarMutation,
  useCurrentUserQuery,
  useDeleteAccountMutation,
  useExportMyDataMutation,
  useConsentsQuery,
  useSetConsentMutation,
  useUpdateCurrentUserMutation,
} from "@/lib/user/mutations";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";
import { TooltipText } from "@/components/tooltip-text";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { useDelayedLoading } from "@workspace/ui/hooks/use-delayed-loading";
import { dateLocale } from "@/lib/i18n/date-locale";

function getInitials(value: string): string {
  const [first, second] = value.split(/[.\s_-]+/).filter(Boolean);
  if (!first) return "?";
  if (!second) return first.slice(0, 2).toUpperCase();
  return `${first[0]}${second[0]}`.toUpperCase();
}

// Mirrors AVATAR_MAX_BYTES and the accepted types on the API, which re-checks the actual bytes.
const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];
const GOOGLE_CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.events";

function ConnectGoogleCalendarButton({ onError }: { onError: (message: string | null) => void }) {
  const { t } = useTranslation("profile");
  const connectCalendar = useConnectGoogleCalendarMutation();
  // Separate from sign-in: asks only for Calendar access, with any Google account, and hands the
  // one-time code to the API (never a token to this page). Doesn't change how the user signs in.
  const launchCalendarConnect = useGoogleLogin({
    flow: "auth-code",
    scope: GOOGLE_CALENDAR_SCOPE,
    select_account: true,
    onSuccess: ({ code }) => {
      onError(null);
      connectCalendar.mutate(code, {
        onError: (err) => onError((err as Error).message || t("googleCalendar.genericError")),
      });
    },
    onError: () => onError(t("googleCalendar.popupError")),
    onNonOAuthError: (err) => {
      // Closing the popup isn't an error worth showing.
      if (err.type !== "popup_closed") onError(t("googleCalendar.popupError"));
    },
  });

  return (
    <button
      type="button"
      disabled={connectCalendar.isPending}
      onClick={() => {
        onError(null);
        launchCalendarConnect();
      }}
      className="ml-auto shrink-0 cursor-pointer flex items-center gap-2 bg-brand-navy-900 text-white px-6 py-2.5 text-[12px] font-semibold tracking-[1.2px] uppercase rounded-lg hover:bg-brand-navy-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy-900/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
    >
      <CalendarDays className="w-3.5 h-3.5" />
      {connectCalendar.isPending ? t("googleCalendar.connecting") : t("googleCalendar.connect")}
    </button>
  );
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s.]/g, "")
    .replace(/\s+/g, ".")
    .replace(/\.+/g, ".")
    .replace(/^\.|\.$/g, "");
}

// Client-side-only suggestions — there's no availability-check endpoint,
// so these are just alternates for the user to consider/copy.
function suggestUsernames(seed: string, count = 3): string[] {
  const root = slugify(seed).replace(/\.\d+$/, "") || "user";
  const suggestions = new Set<string>();
  while (suggestions.size < count) {
    suggestions.add(`${root}.${Math.floor(100 + Math.random() * 900)}`);
  }
  return Array.from(suggestions);
}

function formatMonthYear(iso: string): string {
  return new Intl.DateTimeFormat(dateLocale(), { month: "long", year: "numeric" }).format(new Date(iso));
}

function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat(dateLocale(), { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat(dateLocale(), { dateStyle: "long" }).format(date);
}

function addDays(iso: string, days: number): Date {
  return new Date(new Date(iso).getTime() + days * 24 * 60 * 60 * 1000);
}

// Mirrors the three real sections below (hero card, Account Information
// icon-rows, Security icon-rows) so the swap to real content doesn't jump
// layout. Rarely visible in practice — the protected-route layout already
// blocks on this same query before any tab can render — but kept for
// consistency with every other tab's loading convention.
function ProfileSkeleton() {
  return (
    <>
      <section className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-card to-brand-gold/5 p-8 md:p-10 dark:border-transparent dark:from-brand-navy-800 dark:to-brand-navy-950 shadow-sm dark:shadow-lg">
        <div className="relative flex flex-col sm:flex-row sm:items-center gap-6">
          <Skeleton className="h-20 w-20 shrink-0 rounded-full dark:bg-white/10" />
          <div className="flex-1 flex flex-col gap-2">
            <Skeleton className="h-6 w-48 dark:bg-white/10" />
            <Skeleton className="h-3.5 w-32 dark:bg-white/10" />
            <Skeleton className="h-4 w-56 dark:bg-white/10" />
          </div>
        </div>
      </section>

      <section className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="px-6 md:px-8 py-5 border-b border-border">
          <Skeleton className="h-5 w-48" />
        </div>
        <div className="flex flex-col divide-y divide-border">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="px-6 md:px-8 py-5 flex gap-4">
              <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
              <div className="flex-1 flex flex-col gap-2">
                <Skeleton className="h-2.5 w-20" />
                <Skeleton className="h-4 w-1/3" />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="px-6 md:px-8 py-5 border-b border-border">
          <Skeleton className="h-5 w-32" />
        </div>
        <div className="flex flex-col divide-y divide-border">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="px-6 md:px-8 py-5 flex items-center justify-between gap-4">
              <div className="flex gap-4 items-center">
                <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
                <div className="flex flex-col gap-2">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3 w-56" />
                </div>
              </div>
              <Skeleton className="h-9 w-32 rounded-lg" />
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

const USERNAME_PATTERN = /^[a-zA-Z0-9._-]+$/;
const USERNAME_MIN_LENGTH = 3;
const USERNAME_MAX_LENGTH = 30;

export default function ProfilePage() {
  const { t } = useTranslation("profile");
  // The auth store only ever holds {id, username, email} from login/signup — the
  // full profile (including the display name chosen at signup) lives behind its
  // own endpoint, since login/refresh don't return a user object at all.
  const storeUser = useAuthStore((s) => s.user);
  // Receiving clients from the client app is UK only.
  // The Lawyer Application: UK and PH (each with its own fields). Client requests stay UK only.
  const orgTenant = useAuthStore((s) => s.organization?.tenantCode);
  const hostTenant = useTenantCodeHint();
  const site = orgTenant ?? hostTenant;
  const showClientRequests = isFeatureEnabled(orgTenant, "lawyerApplication");
  // A solo lawyer has no organization to keep a card: the per-case fee for a client who confirms
  // them is charged to their own (a firm's is on the Organization page). Blocked here for now
  // (ilovelawyer-api#836); a card can still be added from an engagement's AI top-up.
  const solo = useAuthStore((s) => s.organization?.id === OWN_WORKSPACE_ID);
  const plansEnabled = useCapabilityEnabled("plans");
  const { data: currentUser, isLoading: isLoadingCurrentUser } = useCurrentUserQuery();
  const showSkeleton = useDelayedLoading(isLoadingCurrentUser);
  const logout = useLogoutMutation();
  const updateName = useUpdateCurrentUserMutation();
  const updateUsername = useUpdateCurrentUserMutation();
  const deleteAccount = useDeleteAccountMutation();
  const exportMyData = useExportMyDataMutation();
  const consents = useConsentsQuery();
  const setConsent = useSetConsentMutation();
  // Nothing answered counts as allowed for AI processing (the API's rule too).
  const aiProcessingOn = consents.data?.find((c) => c.purpose === "AI_PROCESSING")?.status !== "withdrawn";
  const cancelDeletion = useCancelDeletionMutation();
  const changePassword = useChangePasswordMutation();
  const uploadAvatar = useUploadAvatarMutation();
  const removeAvatar = useRemoveAvatarMutation();
  const disconnectCalendar = useDisconnectGoogleCalendarMutation();

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [calendarError, setCalendarError] = useState<string | null>(null);

  const avatarUrl = currentUser?.avatarUrl ?? null;
  const avatarBusy = uploadAvatar.isPending || removeAvatar.isPending;
  const calendarConnected = !!currentUser?.googleCalendarConnected;

  const handleAvatarFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset so picking the same file again still fires onChange.
    e.target.value = "";
    if (!file) return;
    if (!AVATAR_TYPES.includes(file.type)) {
      setAvatarError(t("avatar.wrongType"));
      return;
    }
    if (file.size > AVATAR_MAX_BYTES) {
      setAvatarError(t("avatar.tooLarge"));
      return;
    }
    setAvatarError(null);
    uploadAvatar.mutate(file, { onError: (err) => setAvatarError((err as Error).message || t("avatar.genericError")) });
  };

  const handleRemoveAvatar = () => {
    setAvatarError(null);
    removeAvatar.mutate(undefined, { onError: (err) => setAvatarError((err as Error).message || t("avatar.genericError")) });
  };

  const handleDisconnectCalendar = () => {
    setCalendarError(null);
    disconnectCalendar.mutate(undefined, {
      onError: (err) => setCalendarError((err as Error).message || t("googleCalendar.genericError")),
    });
  };

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletionSuccessDate, setDeletionSuccessDate] = useState<Date | null>(null);
  const [isChangePasswordModalOpen, setIsChangePasswordModalOpen] = useState(false);
  const [passwordJustChanged, setPasswordJustChanged] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isSwitchOffAiOpen, setIsSwitchOffAiOpen] = useState(false);
  const [dataDownloadStarted, setDataDownloadStarted] = useState(false);

  const deletionRequestedAt = currentUser?.deletionRequestedAt ?? null;
  const scheduledDeletionDate = deletionRequestedAt ? addDays(deletionRequestedAt, ACCOUNT_DELETION_GRACE_PERIOD_DAYS) : null;

  const [isEditingName, setIsEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [nameJustSaved, setNameJustSaved] = useState(false);

  const [isEditingUsername, setIsEditingUsername] = useState(false);
  const [usernameDraft, setUsernameDraft] = useState("");
  const [usernameSuggestions, setUsernameSuggestions] = useState<string[]>([]);
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [usernameJustSaved, setUsernameJustSaved] = useState(false);

  const username = currentUser?.username ?? storeUser?.username;
  const email = currentUser?.email ?? storeUser?.email;
  const fullName = currentUser?.name ?? null;
  const displayName = fullName ?? username;

  const flashSaved = (setter: (v: boolean) => void) => {
    setter(true);
    setTimeout(() => setter(false), 2000);
  };

  const startEditingName = () => {
    setNameDraft(fullName ?? "");
    setNameError(null);
    setIsEditingName(true);
  };

  const cancelEditingName = () => {
    setIsEditingName(false);
    setNameError(null);
  };

  const saveName = () => {
    const trimmed = nameDraft.trim();
    if (!trimmed) {
      setNameError(t("fullName.emptyError"));
      return;
    }
    setNameError(null);
    updateName.mutate(
      { name: trimmed },
      {
        onSuccess: () => {
          setIsEditingName(false);
          flashSaved(setNameJustSaved);
        },
        onError: (err) => setNameError((err as Error).message || t("fullName.genericError")),
      },
    );
  };

  const startEditingUsername = () => {
    if (!username) return;
    setUsernameDraft(username);
    setUsernameSuggestions(suggestUsernames(fullName ?? username));
    setUsernameError(null);
    setIsEditingUsername(true);
  };

  const cancelEditingUsername = () => {
    setIsEditingUsername(false);
    setUsernameError(null);
  };

  // The same rules as the API's updateMeSchema (FORHU/ilovelawyer-api#642): letters, numbers, dots,
  // underscores and hyphens, 3 to 30. Keep the two in sync.
  const saveUsername = () => {
    const trimmed = usernameDraft.trim();
    if (trimmed.length < USERNAME_MIN_LENGTH) {
      setUsernameError(t("username.tooShortError"));
      return;
    }
    if (trimmed.length > USERNAME_MAX_LENGTH) {
      setUsernameError(t("username.tooLongError"));
      return;
    }
    if (!USERNAME_PATTERN.test(trimmed)) {
      setUsernameError(t("username.invalidCharsError"));
      return;
    }
    setUsernameError(null);
    updateUsername.mutate(
      { username: trimmed },
      {
        onSuccess: () => {
          setIsEditingUsername(false);
          flashSaved(setUsernameJustSaved);
        },
        // Our own words, never the API's: taken, refused by its rules, or anything else.
        onError: (err) => {
          const { status, code } = err as { status?: number; code?: string };
          if (status === 409 || code === "USERNAME_TAKEN") setUsernameError(t("username.takenError"));
          else if (code === "INVALID_USERNAME") setUsernameError(t("username.rejectedError"));
          else setUsernameError(t("username.genericError"));
        },
      },
    );
  };

  return (
    <PageShell>
      <main className="max-w-[1000px] w-full mx-auto px-6 md:px-[48px] py-16 md:py-[85px] flex flex-col gap-10">
        {/* Module Title Context */}
        <div className="w-full flex flex-col gap-2">
          <h1 className="font-['Libre_Caslon_Text',serif] text-[40px] md:text-[50px] text-foreground">{t("title")}</h1>
          <p className="text-muted-foreground text-[16px] md:text-[18px] max-w-[672px] leading-relaxed">
            {t("subtitle")}
          </p>
        </div>

        {showSkeleton ? (
          <ProfileSkeleton />
        ) : (
          <>
        {/* Identity Hero Card */}
        <section className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-card to-brand-gold/5 p-8 md:p-10 dark:border-transparent dark:from-brand-navy-800 dark:to-brand-navy-950 text-foreground shadow-sm dark:text-white dark:shadow-lg">
          <div className="pointer-events-none absolute -top-16 -right-16 h-56 w-56 rounded-full bg-brand-gold/10 blur-3xl" aria-hidden="true" />
          <div className="relative flex flex-col sm:flex-row sm:items-center gap-6">
            <div className="flex shrink-0 flex-col items-start gap-2">
              <div className="relative">
                <UserAvatar
                  avatarUrl={avatarUrl}
                  initials={displayName ? getInitials(displayName) : "—"}
                  className="h-20 w-20 bg-brand-gold/10 dark:bg-white/10 text-brand-gold text-2xl font-['Libre_Caslon_Text',serif] ring-2 ring-brand-gold/40"
                />
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      disabled={avatarBusy}
                      onClick={() => avatarInputRef.current?.click()}
                      aria-label={avatarUrl ? t("avatar.change") : t("avatar.upload")}
                      className="cursor-pointer absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-brand-gold text-brand-gold-foreground shadow ring-2 ring-card dark:ring-brand-navy-900 hover:bg-brand-gold-hover dark:hover:bg-amber-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold/40 dark:focus-visible:ring-white disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <Camera className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>{avatarUrl ? t("avatar.change") : t("avatar.upload")}</TooltipContent>
                </Tooltip>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept={AVATAR_TYPES.join(",")}
                  className="hidden"
                  onChange={handleAvatarFile}
                />
              </div>
              {avatarUrl && (
                <button
                  type="button"
                  disabled={avatarBusy}
                  onClick={handleRemoveAvatar}
                  className="cursor-pointer text-[11px] text-muted-foreground dark:text-white/60 underline-offset-2 hover:text-foreground dark:hover:text-white hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {removeAvatar.isPending ? t("avatar.removing") : t("avatar.remove")}
                </button>
              )}
              {uploadAvatar.isPending && <span className="text-[11px] text-muted-foreground dark:text-white/60">{t("avatar.uploading")}</span>}
            </div>
            <div className="flex-1 min-w-0 flex flex-col gap-1.5">
              <h2 className="font-['Libre_Caslon_Text',serif] text-[26px] md:text-[28px] leading-tight truncate">
                {displayName ?? t("loadingAccount")}
              </h2>
              {fullName && username && <p className="text-muted-foreground dark:text-white/60 text-[14px]">@{username}</p>}
              <p className="text-foreground/80 dark:text-white/80 text-[15px] truncate">{email ?? "—"}</p>

              {avatarError ? (
                <p role="alert" className="text-[13px] text-red-600 dark:text-red-300">{avatarError}</p>
              ) : (
                <p className="text-[12px] text-muted-foreground/80 dark:text-white/40">{t("avatar.hint")}</p>
              )}

              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-gold/10 dark:bg-amber-400/15 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-brand-gold">
                  <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                  {t("verifiedMember")}
                </span>
                {currentUser?.createdAt && (
                  <span className="text-[11px] text-muted-foreground dark:text-white/50">
                    {t("memberSince", { date: formatMonthYear(currentUser.createdAt) })}
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Account Information */}
        <section className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
          <div className="px-6 md:px-8 py-5 border-b border-border">
            <h2 className="font-['Libre_Caslon_Text',serif] text-[22px] text-foreground">{t("accountInformation.heading")}</h2>
            <p className="text-[13px] text-muted-foreground mt-0.5">{t("accountInformation.subheading")}</p>
          </div>

          <div className="flex flex-col divide-y divide-border">
            {/* Full Name row */}
            <div className="px-6 md:px-8 py-5 flex gap-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/5 text-primary">
                <User className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="full-name-field" className="text-[10px] font-semibold tracking-[1.2px] text-muted-foreground uppercase">
                    {t("fullName.label")}
                  </label>
                  <div className="flex items-center gap-2">
                    {nameJustSaved && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                        <Check className="h-3 w-3" aria-hidden="true" />
                        {t("fullName.saved")}
                      </span>
                    )}
                    {!isEditingName && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            onClick={startEditingName}
                            aria-label={t("fullName.editAriaLabel")}
                            className="cursor-pointer rounded-full p-2 -m-1 text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent>{t("fullName.editAriaLabel")}</TooltipContent>
                      </Tooltip>
                    )}
                  </div>
                </div>

                {isEditingName ? (
                  <div className="flex flex-col gap-3 mt-2">
                    <input
                      id="full-name-field"
                      type="text"
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      placeholder={t("fullName.placeholder")}
                      autoFocus
                      className="w-full rounded-lg border border-border bg-card px-3 py-2 text-[15px] text-foreground outline-none transition-colors focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/20"
                    />
                    {nameError && <p className="text-[12px] text-red-600 dark:text-red-400">{nameError}</p>}
                    <div className="flex items-center gap-2">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            disabled={updateName.isPending}
                            onClick={saveName}
                            className="cursor-pointer rounded-lg bg-brand-navy-900 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-white transition-colors hover:bg-brand-navy-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy-900/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {updateName.isPending ? t("fullName.saving") : t("fullName.save")}
                          </button>
                        </TooltipTrigger>
                        <TooltipContent><TooltipText id="saveDisplayName" /></TooltipContent>
                      </Tooltip>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            disabled={updateName.isPending}
                            onClick={cancelEditingName}
                            className="cursor-pointer rounded-lg px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:opacity-50"
                          >
                            {t("fullName.cancel")}
                          </button>
                        </TooltipTrigger>
                        <TooltipContent><TooltipText id="discardNameChanges" /></TooltipContent>
                      </Tooltip>
                    </div>
                  </div>
                ) : (
                  <p id="full-name-field" className="text-[16px] text-foreground mt-1">{fullName ?? t("fullName.notProvided")}</p>
                )}
              </div>
            </div>

            {/* Username row */}
            <div className="px-6 md:px-8 py-5 flex gap-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/5 text-primary">
                <AtSign className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="username-field" className="text-[10px] font-semibold tracking-[1.2px] text-muted-foreground uppercase">
                    {t("username.label")}
                  </label>
                  <div className="flex items-center gap-2">
                    {usernameJustSaved && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                        <Check className="h-3 w-3" aria-hidden="true" />
                        {t("username.saved")}
                      </span>
                    )}
                    {!isEditingUsername && username && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            onClick={startEditingUsername}
                            aria-label={t("username.editAriaLabel")}
                            className="cursor-pointer rounded-full p-2 -m-1 text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent>{t("username.editAriaLabel")}</TooltipContent>
                      </Tooltip>
                    )}
                  </div>
                </div>

                {isEditingUsername ? (
                  <div className="flex flex-col gap-3 mt-2">
                    <input
                      id="username-field"
                      type="text"
                      value={usernameDraft}
                      onChange={(e) => setUsernameDraft(e.target.value)}
                      className="w-full rounded-lg border border-border bg-card px-3 py-2 text-[15px] text-foreground outline-none transition-colors focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/20"
                    />

                    {usernameSuggestions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {usernameSuggestions.map((suggestion) => (
                          <Tooltip key={suggestion}>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                onClick={() => setUsernameDraft(suggestion)}
                                className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${
                                  usernameDraft === suggestion
                                    ? "border-primary bg-primary text-primary-foreground"
                                    : "border-border text-muted-foreground hover:border-primary hover:text-primary"
                                }`}
                              >
                                {suggestion}
                              </button>
                            </TooltipTrigger>
                            <TooltipContent>Use this suggested username: {suggestion}</TooltipContent>
                          </Tooltip>
                        ))}
                      </div>
                    )}

                    {usernameError && <p className="text-[12px] text-red-600 dark:text-red-400">{usernameError}</p>}

                    <div className="flex items-center gap-2">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            disabled={updateUsername.isPending}
                            onClick={saveUsername}
                            className="cursor-pointer rounded-lg bg-brand-navy-900 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-white transition-colors hover:bg-brand-navy-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy-900/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {updateUsername.isPending ? t("username.saving") : t("username.save")}
                          </button>
                        </TooltipTrigger>
                        <TooltipContent><TooltipText id="saveUsername" /></TooltipContent>
                      </Tooltip>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            disabled={updateUsername.isPending}
                            onClick={cancelEditingUsername}
                            className="cursor-pointer rounded-lg px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:opacity-50"
                          >
                            {t("username.cancel")}
                          </button>
                        </TooltipTrigger>
                        <TooltipContent><TooltipText id="discardUsernameChanges" /></TooltipContent>
                      </Tooltip>
                    </div>
                  </div>
                ) : (
                  <p id="username-field" className="text-[16px] text-foreground mt-1">{username ?? "—"}</p>
                )}
              </div>
            </div>

            {/* Email row */}
            <div className="px-6 md:px-8 py-5 flex gap-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/5 text-primary">
                <Mail className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-[10px] font-semibold tracking-[1.2px] text-muted-foreground uppercase">{t("emailAddress")}</span>
                <p className="text-[16px] text-foreground mt-1 truncate">{email ?? "—"}</p>
              </div>
            </div>
          </div>
        </section>

        {/* Security */}
        <section className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
          <div className="px-6 md:px-8 py-5 border-b border-border">
            <h2 className="font-['Libre_Caslon_Text',serif] text-[22px] text-foreground">{t("security.heading")}</h2>
            <p className="text-[13px] text-muted-foreground mt-0.5">{t("security.subheading")}</p>
          </div>

          <div className="flex flex-col divide-y divide-border">
            {currentUser?.lastLoginAt && (
              <div className="px-6 md:px-8 py-5 flex gap-4 items-center">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/5 text-primary">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <span className="text-[10px] font-semibold tracking-[1.2px] text-muted-foreground uppercase">{t("security.lastSignedIn")}</span>
                  <p className="text-[16px] text-foreground mt-1">{formatDateTime(currentUser.lastLoginAt)}</p>
                </div>
              </div>
            )}

            {currentUser?.hasPassword && (
              <div className="px-6 md:px-8 py-5 flex items-center justify-between gap-4 flex-wrap">
                <div className="flex gap-4 items-center">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/5 text-primary">
                    <KeyRound className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-medium text-foreground text-[16px]">{t("security.changePassword.rowTitle")}</p>
                    <p className="text-muted-foreground text-[14px]">{t("security.changePassword.rowDescription")}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {passwordJustChanged && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                      <Check className="h-3 w-3" aria-hidden="true" />
                      {t("security.changePassword.saved")}
                    </span>
                  )}
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={() => setIsChangePasswordModalOpen(true)}
                        className="cursor-pointer flex items-center gap-2 bg-brand-navy-900 text-white px-6 py-2.5 text-[12px] font-semibold tracking-[1.2px] uppercase rounded-lg hover:bg-brand-navy-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy-900/40 focus-visible:ring-offset-2"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        {t("security.changePassword.rowButton")}
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>{t("security.changePassword.rowTooltip")}</TooltipContent>
                  </Tooltip>
                </div>
              </div>
            )}

            {(calendarConnected || googleOAuthClientId) && (
              <div className="px-6 md:px-8 py-5 flex items-center justify-between gap-4 flex-wrap">
                <div className="flex flex-1 min-w-[16rem] gap-4 items-center">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/5 text-primary">
                    <CalendarDays className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-medium text-foreground text-[16px]">{t("googleCalendar.title")}</p>
                    <p className="text-muted-foreground text-[14px]">
                      {calendarConnected ? t("googleCalendar.connectedDescription") : t("googleCalendar.disconnectedDescription")}
                    </p>
                    {calendarError && (
                      <p role="alert" className="mt-1 text-[13px] text-red-600 dark:text-red-400">{calendarError}</p>
                    )}
                  </div>
                </div>
                {calendarConnected ? (
                  <button
                    type="button"
                    disabled={disconnectCalendar.isPending}
                    onClick={handleDisconnectCalendar}
                    className="ml-auto shrink-0 cursor-pointer flex items-center gap-2 border border-border text-foreground px-6 py-2.5 text-[12px] font-semibold tracking-[1.2px] uppercase rounded-lg hover:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy-900/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {disconnectCalendar.isPending ? t("googleCalendar.disconnecting") : t("googleCalendar.disconnect")}
                  </button>
                ) : (
                  <ConnectGoogleCalendarButton onError={setCalendarError} />
                )}
              </div>
            )}

            <div className="px-6 md:px-8 py-5 flex items-center justify-between gap-4 flex-wrap">
              <div className="flex gap-4 items-center">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400">
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-medium text-foreground text-[16px]">{t("security.signOutTitle")}</p>
                  <p className="text-muted-foreground text-[14px]">{t("security.signOutDescription")}</p>
                </div>
              </div>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    disabled={logout.isPending}
                    onClick={() => logout.mutate()}
                    className="cursor-pointer flex items-center gap-2 bg-brand-navy-900 text-white px-6 py-2.5 text-[12px] font-semibold tracking-[1.2px] uppercase rounded-lg hover:bg-brand-navy-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy-900/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    {logout.isPending ? t("security.loggingOut") : t("security.logout")}
                  </button>
                </TooltipTrigger>
                <TooltipContent><TooltipText id="signOutDevice" /></TooltipContent>
              </Tooltip>
            </div>
          </div>
        </section>

        {showClientRequests && <ClientRequestsSettings />}

        {solo && plansEnabled && <SubscriptionSection />}
        {showClientRequests && solo && <PaymentCardSection organizationId={OWN_WORKSPACE_ID} comingSoon />}

        {/* Your data */}
        <section className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
          <div className="px-6 md:px-8 py-5 border-b border-border">
            <h2 className="font-['Libre_Caslon_Text',serif] text-[22px] text-foreground">{t("yourData.heading")}</h2>
            <p className="text-[13px] text-muted-foreground mt-0.5">
              {t("yourData.subheading")}{" "}
              <Link href="/privacy" target="_blank" className="underline underline-offset-2 hover:text-foreground">
                {t("yourData.privacyNotice")}
              </Link>{" "}
              <LawyerAddendumLink />
            </p>
          </div>

          {currentUser && (site === "UK" || site === "PH") && <PrivacyComplaintForm key={currentUser.id} site={site} />}
          <div className="flex flex-col divide-y divide-border">
            <div className="px-6 md:px-8 py-5 flex items-center justify-between gap-4 flex-wrap">
              <div className="flex flex-1 min-w-[16rem] gap-4 items-center">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/5 text-primary">
                  <Download className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-medium text-foreground text-[16px]">{t("yourData.download.title")}</p>
                  <p className="text-muted-foreground text-[14px]">{t("yourData.download.description")}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {dataDownloadStarted && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                    <Check className="h-3 w-3" aria-hidden="true" />
                    {t("yourData.download.started")}
                  </span>
                )}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={() => setIsExportModalOpen(true)}
                      className="cursor-pointer flex items-center gap-2 bg-brand-navy-900 text-white px-6 py-2.5 text-[12px] font-semibold tracking-[1.2px] uppercase rounded-lg hover:bg-brand-navy-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy-900/40 focus-visible:ring-offset-2"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {t("yourData.download.button")}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent><TooltipText id="downloadDataCopy" /></TooltipContent>
                </Tooltip>
              </div>
            </div>

            <div className="px-6 md:px-8 py-5 flex items-center justify-between gap-4 flex-wrap">
              <div className="flex flex-1 min-w-[16rem] gap-4 items-center">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/5 text-primary">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-medium text-foreground text-[16px]">{t("yourData.aiProcessing.title")}</p>
                  <p className="text-muted-foreground text-[14px]">{t("yourData.aiProcessing.description")}</p>
                  {setConsent.isError && (
                    <p className="text-[13px] text-red-600 mt-1" role="alert">{t("yourData.aiProcessing.error")}</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={aiProcessingOn}
                aria-label={t("yourData.aiProcessing.title")}
                disabled={consents.isLoading || setConsent.isPending}
                onClick={() => {
                  // Switching off asks first; switching back on needs no warning.
                  if (aiProcessingOn) setIsSwitchOffAiOpen(true);
                  else setConsent.mutate({ purpose: "AI_PROCESSING", granted: true });
                }}
                className={`cursor-pointer relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy-900/40 focus-visible:ring-offset-2 ${aiProcessingOn ? "bg-brand-gold" : "bg-muted-foreground/30"}`}
              >
                <span
                  className={`absolute left-0 top-0.5 h-5 w-5 rounded-full bg-background dark:bg-foreground shadow transition-transform ${aiProcessingOn ? "translate-x-[22px]" : "translate-x-0.5"}`}
                />
              </button>
            </div>
          </div>
        </section>
          </>
        )}

        {/* Danger Zone */}
        <section className="bg-card rounded-xl border border-red-200 dark:border-red-500/30 shadow-sm overflow-hidden">
          <div className="px-6 md:px-8 py-5 border-b border-red-200 dark:border-red-500/30">
            <h2 className="font-['Libre_Caslon_Text',serif] text-[22px] text-foreground">{t("dangerZone.heading")}</h2>
          </div>

          <div className="flex flex-col divide-y divide-border">
            {scheduledDeletionDate ? (
              <div className="px-6 md:px-8 py-5 flex items-center justify-between gap-4 flex-wrap">
                <div className="flex flex-1 min-w-[16rem] gap-4 items-center">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400">
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-medium text-foreground text-[16px]">{t("dangerZone.deleteAccount.scheduledTitle")}</p>
                    <p className="text-muted-foreground text-[14px]">
                      {t("dangerZone.deleteAccount.scheduledDescription", { date: formatDate(scheduledDeletionDate) })}
                    </p>
                  </div>
                </div>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      disabled={cancelDeletion.isPending}
                      onClick={() => cancelDeletion.mutate()}
                      className="ml-auto shrink-0 cursor-pointer flex items-center gap-2 bg-brand-navy-900 text-white px-6 py-2.5 text-[12px] font-semibold tracking-[1.2px] uppercase rounded-lg hover:bg-brand-navy-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy-900/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {cancelDeletion.isPending ? t("dangerZone.deleteAccount.cancelling") : t("dangerZone.deleteAccount.cancelButton")}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent><TooltipText id="cancelScheduledDeletion" /></TooltipContent>
                </Tooltip>
              </div>
            ) : (
              <div className="px-6 md:px-8 py-5 flex items-center justify-between gap-4 flex-wrap">
                <div className="flex flex-1 min-w-[16rem] gap-4 items-center">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400">
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-medium text-foreground text-[16px]">{t("dangerZone.deleteAccount.title")}</p>
                    <p className="text-muted-foreground text-[14px]">{t("dangerZone.deleteAccount.description")}</p>
                  </div>
                </div>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={() => setIsDeleteModalOpen(true)}
                      className="ml-auto shrink-0 cursor-pointer flex items-center gap-2 bg-red-600 text-white px-6 py-2.5 text-[12px] font-semibold tracking-[1.2px] uppercase rounded-lg hover:bg-red-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600/40 focus-visible:ring-offset-2"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {t("dangerZone.deleteAccount.button")}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent><TooltipText id="openDeleteAccount" /></TooltipContent>
                </Tooltip>
              </div>
            )}
          </div>
        </section>
      </main>

      {isChangePasswordModalOpen && (
        <ChangePasswordModal
          isPending={changePassword.isPending}
          error={changePassword.error ? (changePassword.error as Error).message : null}
          onSubmit={(currentPassword, newPassword) =>
            changePassword.mutate(
              { currentPassword, newPassword },
              {
                onSuccess: () => {
                  setIsChangePasswordModalOpen(false);
                  flashSaved(setPasswordJustChanged);
                  changePassword.reset();
                },
              },
            )
          }
          onClose={() => {
            setIsChangePasswordModalOpen(false);
            changePassword.reset();
          }}
        />
      )}

      {isSwitchOffAiOpen && (
        <SwitchOffAiModal
          isPending={setConsent.isPending}
          error={setConsent.isError ? t("yourData.aiProcessing.error") : null}
          onConfirm={() =>
            setConsent.mutate(
              { purpose: "AI_PROCESSING", granted: false },
              { onSuccess: () => setIsSwitchOffAiOpen(false) },
            )
          }
          onClose={() => {
            setConsent.reset();
            setIsSwitchOffAiOpen(false);
          }}
        />
      )}
      {isExportModalOpen && (
        <ExportDataModal
          isPending={exportMyData.isPending}
          error={exportMyData.error ? (exportMyData.error as Error).message : null}
          requiresPassword={!!currentUser?.hasPassword}
          onConfirm={(password) =>
            exportMyData.mutate(password, {
              onSuccess: () => {
                setIsExportModalOpen(false);
                flashSaved(setDataDownloadStarted);
                exportMyData.reset();
              },
            })
          }
          onClose={() => {
            setIsExportModalOpen(false);
            exportMyData.reset();
          }}
        />
      )}

      {isDeleteModalOpen && (
        <DeleteAccountModal
          isPending={deleteAccount.isPending}
          error={deleteAccount.error ? (deleteAccount.error as Error).message : null}
          requiresPassword={!!currentUser?.hasPassword}
          onConfirm={(password) =>
            deleteAccount.mutate(password, {
              onSuccess: (updated) =>
                setDeletionSuccessDate(
                  updated.deletionRequestedAt ? addDays(updated.deletionRequestedAt, ACCOUNT_DELETION_GRACE_PERIOD_DAYS) : new Date(),
                ),
            })
          }
          onClose={() => {
            setIsDeleteModalOpen(false);
            deleteAccount.reset();
          }}
          scheduledFor={deletionSuccessDate ? formatDate(deletionSuccessDate) : null}
          isLoggingOut={logout.isPending}
          onLogout={() => logout.mutate()}
        />
      )}
    </PageShell>
  );
}
