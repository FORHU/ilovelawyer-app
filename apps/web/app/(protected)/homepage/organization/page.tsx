"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Briefcase,
  Building2,
  Check,
  ChevronDown,
  Globe,
  Loader2,
  Mail,
  Pencil,
  UserCircle2,
  UserX,
  Users,
  Users2,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { PageShell } from "@/components/page-shell";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";
import { TooltipText } from "@/components/tooltip-text";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { useDelayedLoading } from "@workspace/ui/hooks/use-delayed-loading";
import { ErrorState } from "@/components/error-state";
import { useAuthStore } from "@/lib/store/auth.store";
import { toActiveOrg } from "@/lib/auth/mutations";
import { inviteInputClass, inviteLabelClass, inviteMailIconClass, inviteOptionClass, inviteSelectClass } from "@/components/organization/invite-styles";
import { useCapabilityEnabled } from "@/components/capability-gate";
import { getTenantCodeConfig } from "@/config/tenant-codes";
import {
  useOrganizationMembersQuery,
  useMyInviteQuery,
  PACKAGE_SKUS,
  type OrganizationRole,
  type PackageSku,
  type OrganizationMemberRecord,
  type OrganizationMembersListRecord,
} from "@/lib/organizations/queries";
import { UserAvatar } from "@/components/user-avatar";
import { AuditLogSection } from "@/components/organization/audit-log-section";
import { SavedPromptsSection } from "@/components/organization/saved-prompts-section";
import { EMPTY_FIRM, FirmDetailsFields, firmDetailsPayload, hasFirmDetailsErrors, type FirmDetailsForm } from "@/components/organization/firm-details-fields";
import { FirmDetailsSection } from "@/components/organization/firm-details-section";
import { AiSettingsSection } from "@/components/organization/ai-settings-section";
import { useTenantCodeHint } from "@/components/tenant-code-provider";
import { FeeHistorySection } from "@/components/organization/fee-history-section";
import { PaymentCardSection } from "@/components/organization/payment-card-section";
import { WalletSection } from "@/components/organization/wallet-section";
import { useCardSetupReturn } from "@/lib/organizations/use-card-setup-return";
import {
  useCreateOrganizationMutation,
  useInviteMemberMutation,
  useLeaveOrganizationMutation,
  useChangeMemberRoleMutation,
  useRemoveMemberMutation,
  useUpdateOrganizationMutation,
  useAcceptInviteMutation,
  useDeclineInviteMutation,
  isInviteNoLongerValidError,
} from "@/lib/organizations/mutations";

const ROLE_RANK: Record<OrganizationRole, number> = { OWNER: 4, ADMIN: 3, MANAGER: 2, MEMBER: 1 };
const INVITABLE_ROLES: OrganizationRole[] = ["MEMBER", "MANAGER", "ADMIN"];
// OWNER is deliberately excluded — ownership only ever moves via the "Make Owner & Leave"
// transfer flow above, never as a quick role-swap on an otherwise-active member.
const GRANTABLE_ROLES: OrganizationRole[] = ["ADMIN", "MANAGER", "MEMBER"];
const PLAN_ICONS: Record<PackageSku, typeof UserCircle2> = {
  SOLO: UserCircle2,
  PROFESSIONAL: Users2,
  ENTERPRISE: Briefcase,
};

/** An invite to an address with no account yet has only the email to show. */
function memberName(member: OrganizationMembersListRecord): string {
  return member.user.name ?? member.user.username ?? member.user.email;
}

function getInitials(value: string): string {
  const [first, second] = value.split(/[.\s_-]+/).filter(Boolean);
  if (!first) return "?";
  if (!second) return first.slice(0, 2).toUpperCase();
  return `${first[0]}${second[0]}`.toUpperCase();
}

// Mirrors a real member row (9x9 avatar circle + name/email 2-line + role
// badge) so the swap to real rows doesn't jump layout.
function MemberListSkeleton() {
  return (
    <div className="flex flex-col divide-y divide-border">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="px-6 md:px-8 py-4 flex items-center gap-4">
          <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
          <div className="flex-1 min-w-0 flex flex-col gap-1.5">
            <Skeleton className="h-3.5 w-1/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export default function OrganizationPage() {
  const { t } = useTranslation("organization");
  const organization = useAuthStore((s) => s.organization);
  const currentUserId = useAuthStore((s) => s.user?.id);
  const setOrganization = useAuthStore((s) => s.setOrganization);

  const tenantHint = useTenantCodeHint();
  const managementEnabled = useCapabilityEnabled("organization");
  // An actual invitation keeps its accept/decline and, for an existing owner, transfer flow.
  const myInviteQuery = useMyInviteQuery();
  const firmId = organization && !organization.isPersonal ? organization.id : "";
  const membersQuery = useOrganizationMembersQuery(firmId);
  const showMembersSkeleton = useDelayedLoading(membersQuery.isLoading);
  const inviteMutation = useInviteMemberMutation(firmId);
  const leaveMutation = useLeaveOrganizationMutation(firmId);
  const changeRoleMutation = useChangeMemberRoleMutation(firmId);
  // Separate instance from changeRoleMutation (used by the transfer-ownership-and-leave
  // flow above) so editing a row here doesn't also flip that flow's isTransferring state.
  const memberRoleMutation = useChangeMemberRoleMutation(firmId);
  const removeMemberMutation = useRemoveMemberMutation(firmId);
  const updateOrgMutation = useUpdateOrganizationMutation(firmId);
  useCardSetupReturn(managementEnabled ? firmId : undefined);
  const otherMembers = (membersQuery.data ?? []).filter(
    (m): m is OrganizationMemberRecord => m.userId !== null && m.userId !== currentUserId && m.status === "ACCEPTED",
  );
  // A solo lawyer works in their own workspace, which has no organization — they get the same
  // create/join screen as someone with none.
  const isPersonal = !!organization?.isPersonal;
  // Members of an organization can be invited to another one too — they see it as a banner over
  // their own organization and choose to leave for it or decline (see handleAcceptInvite).
  // Anyone who belongs to an organization — solo or not — sees it, its members and the invite
  // controls (inviting someone is how a solo org becomes a team). The setup screen is only for
  // users with no organization.
  const showSetup = !organization || isPersonal;
  const acceptInviteMutation = useAcceptInviteMutation();
  const declineInviteMutation = useDeclineInviteMutation();
  const createOrgMutation = useCreateOrganizationMutation();
  const [inviteActionError, setInviteActionError] = useState<string | null>(null);

  const [newOrgName, setNewOrgName] = useState("");
  // The new firm's optional details; its name is newOrgName above.
  const [newFirm, setNewFirm] = useState<FirmDetailsForm>(EMPTY_FIRM);
  const [newFirmChecked, setNewFirmChecked] = useState(false);
  const [newOrgPlan, setNewOrgPlan] = useState<PackageSku | null>(null);
  const [createOrgError, setCreateOrgError] = useState<string | null>(null);

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<OrganizationRole>("MEMBER");
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSuccess, setInviteSuccess] = useState(false);
  const [leaveError, setLeaveError] = useState<string | null>(null);
  const [showTransferPicker, setShowTransferPicker] = useState(false);
  const [successorId, setSuccessorId] = useState("");
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [updatingRoleUserId, setUpdatingRoleUserId] = useState<string | null>(null);
  const [roleChangeError, setRoleChangeError] = useState<{ userId: string; message: string } | null>(null);
  const [pendingRoleChange, setPendingRoleChange] = useState<{
    userId: string;
    fromRole: OrganizationRole;
    toRole: OrganizationRole;
    memberName: string;
  } | null>(null);
  const [pendingRemoval, setPendingRemoval] = useState<{ userId: string; memberName: string } | null>(null);
  const [removeError, setRemoveError] = useState<{ userId: string; message: string } | null>(null);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [showSwitchConfirm, setShowSwitchConfirm] = useState(false);

  const canManageOrg = managementEnabled && !!organization && ROLE_RANK[organization.role] >= ROLE_RANK.ADMIN;
  const canInvite = canManageOrg;
  const isOwner = organization?.role === "OWNER";
  const isTransferring = changeRoleMutation.isPending || leaveMutation.isPending;
  const acceptedOwnerCount = (membersQuery.data ?? []).filter(
    (m) => m.role === "OWNER" && m.status === "ACCEPTED",
  ).length;
  // Mirrors the API's leave rule, which accepting an invite elsewhere goes through: the only
  // owner can't leave teammates behind without handing ownership over first.
  const mustTransferBeforeLeaving = isOwner && otherMembers.length > 0 && acceptedOwnerCount <= 1;
  // The API archives an organization its last member leaves (by leaving, or by accepting an
  // invite elsewhere) and deletes it after 30 days — the confirmations say so.
  const isLastMember = !isPersonal && membersQuery.isSuccess && otherMembers.length === 0;
  // Nobody can select OWNER here — see GRANTABLE_ROLES. An OWNER row only appears in this
  // list at all for the (legacy/edge-case) member who is already an OWNER, so their current
  // value still renders correctly; it lets another owner demote them, never promote into it.
  function roleOptionsFor(currentRole: OrganizationRole): OrganizationRole[] {
    return currentRole === "OWNER" ? ["OWNER", ...GRANTABLE_ROLES] : GRANTABLE_ROLES;
  }

  // Mirrors the backend's changeMemberRole authorization: an ADMIN may change a MANAGER's or a
  // MEMBER's role, but only an OWNER may change an ADMIN's or another OWNER's.
  function canEditMemberRole(member: { userId: string; role: OrganizationRole; status: string }): boolean {
    if (!canManageOrg || member.userId === currentUserId || member.status !== "ACCEPTED") return false;
    if (member.role === "OWNER" && (!isOwner || acceptedOwnerCount <= 1)) return false;
    if (member.role === "ADMIN" && !isOwner) return false;
    return true;
  }

  // Mirrors the backend's removeMember authorization: an ADMIN may remove a MANAGER/MEMBER,
  // but only an OWNER may remove an ADMIN or another OWNER, and the last OWNER can't be removed.
  function canRemoveMember(member: { userId: string; role: OrganizationRole; status: string }): boolean {
    if (!canManageOrg || member.userId === currentUserId || member.status !== "ACCEPTED") return false;
    if (member.role === "OWNER" && (!isOwner || acceptedOwnerCount <= 1)) return false;
    if (member.role === "ADMIN" && !isOwner) return false;
    return true;
  }

  function applyMemberRoleChange(userId: string, role: OrganizationRole) {
    setRoleChangeError(null);
    setUpdatingRoleUserId(userId);
    memberRoleMutation.mutate(
      { userId, role },
      {
        onError: (err) => setRoleChangeError({ userId, message: (err as Error).message }),
        onSettled: () => setUpdatingRoleUserId(null),
      },
    );
  }

  function handleChangeMemberRole(userId: string, currentRole: OrganizationRole, nextRole: OrganizationRole, memberName: string) {
    if (ROLE_RANK[nextRole] < ROLE_RANK[currentRole]) {
      setPendingRoleChange({ userId, fromRole: currentRole, toRole: nextRole, memberName });
      return;
    }
    applyMemberRoleChange(userId, nextRole);
  }

  function confirmPendingRoleChange() {
    if (!pendingRoleChange) return;
    applyMemberRoleChange(pendingRoleChange.userId, pendingRoleChange.toRole);
    setPendingRoleChange(null);
  }

  function handleRemoveMemberClick(userId: string, memberName: string) {
    setRemoveError(null);
    setPendingRemoval({ userId, memberName });
  }

  function confirmPendingRemoval() {
    if (!pendingRemoval) return;
    const { userId } = pendingRemoval;
    setRemoveError(null);
    removeMemberMutation.mutate(userId, {
      onError: (err) => setRemoveError({ userId, message: (err as Error).message }),
    });
    setPendingRemoval(null);
  }

  useEffect(() => {
    if (!pendingRoleChange && !pendingRemoval && !showLeaveConfirm && !showSwitchConfirm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPendingRoleChange(null);
        setPendingRemoval(null);
        setShowLeaveConfirm(false);
        setShowSwitchConfirm(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pendingRoleChange, pendingRemoval, showLeaveConfirm, showSwitchConfirm]);

  function handleStartEditName() {
    if (!organization) return;
    setNameError(null);
    setNameDraft(organization.name);
    setIsEditingName(true);
  }

  function handleCancelEditName() {
    setIsEditingName(false);
    setNameError(null);
  }

  function handleSaveName() {
    if (!organization) return;
    const trimmed = nameDraft.trim();
    if (!trimmed) {
      setNameError(t("overview.nameRequired"));
      return;
    }
    if (trimmed === organization.name) {
      setIsEditingName(false);
      return;
    }
    setNameError(null);
    updateOrgMutation.mutate(
      { name: trimmed },
      {
        onSuccess: () => {
          setOrganization({ ...organization, name: trimmed });
          setIsEditingName(false);
        },
        onError: (err) => setNameError((err as Error).message),
      },
    );
  }

  function handleCreateOrg(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newOrgName.trim();
    setNewFirmChecked(true);
    if (hasFirmDetailsErrors(newFirm, tenantHint)) return;
    if (!trimmed) {
      setCreateOrgError(t("create.nameRequired"));
      return;
    }
    setCreateOrgError(null);

    // Only reachable with no firm (see showSetup). What they made solo stays in their own
    // workspace, as their portfolio, still theirs alone.
    createOrgMutation.mutate(
      { name: trimmed, packageSku: newOrgPlan ?? undefined, ...firmDetailsPayload(newFirm, tenantHint) },
      {
        onSuccess: (org) => {
          setOrganization(toActiveOrg({ ...org, role: "OWNER" }));
          setNewOrgName("");
          setNewOrgPlan(null);
          setNewFirm(EMPTY_FIRM);
        },
        onError: (err) => setCreateOrgError((err as Error).message),
      },
    );
  }

  function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!organization) return;
    setInviteError(null);
    setInviteSuccess(false);
    inviteMutation.mutate(
      { email: inviteEmail, role: inviteRole },
      {
        onSuccess: () => {
          setInviteEmail("");
          setInviteSuccess(true);
        },
        onError: (err) => setInviteError((err as Error).message),
      },
    );
  }

  function handleAcceptInvite() {
    // Accepting moves a member out of their current organization — the API does it in the same
    // step, so make sure that's what they mean.
    if (organization && !isPersonal) {
      setInviteActionError(null);
      setShowSwitchConfirm(true);
      return;
    }
    acceptInvite();
  }

  function confirmSwitch() {
    setShowSwitchConfirm(false);
    acceptInvite();
  }

  function acceptInvite() {
    if (!myInviteQuery.data) return;
    const invite = myInviteQuery.data;
    setInviteActionError(null);
    acceptInviteMutation.mutate(invite.organizationId, {
      onSuccess: () => {
        setOrganization(toActiveOrg({ ...invite.organization, role: invite.role }));
      },
      onError: (err) => {
        // The invite is gone (its organization is being deleted), and its card with it, so the
        // message can't sit under the card.
        if (isInviteNoLongerValidError(err)) toast.error((err as Error).message);
        else setInviteActionError((err as Error).message);
      },
    });
  }

  function handleDeclineInvite() {
    if (!myInviteQuery.data) return;
    if (!window.confirm(t("invite.declineConfirm"))) return;
    setInviteActionError(null);
    declineInviteMutation.mutate(myInviteQuery.data.organizationId, {
      onError: (err) => setInviteActionError((err as Error).message),
    });
  }

  function handleLeaveClick() {
    if (!organization) return;
    if (isOwner && otherMembers.length > 0) {
      setLeaveError(null);
      setShowTransferPicker(true);
      return;
    }
    setLeaveError(null);
    setShowLeaveConfirm(true);
  }

  function confirmLeave() {
    setShowLeaveConfirm(false);
    setLeaveError(null);
    leaveMutation.mutate(undefined, {
      onSuccess: () => setOrganization(null),
      onError: (err) => setLeaveError((err as Error).message),
    });
  }

  function handleConfirmTransferAndLeave() {
    if (!organization || !successorId) return;
    setLeaveError(null);
    changeRoleMutation.mutate(
      { userId: successorId, role: "OWNER" },
      {
        onSuccess: () => {
          leaveMutation.mutate(undefined, {
            onSuccess: () => setOrganization(null),
            onError: (err) =>
              setLeaveError(
                `${t("overview.transferSucceededLeaveFailed")} (${(err as Error).message})`,
              ),
          });
        },
        onError: (err) => setLeaveError((err as Error).message),
      },
    );
  }

  return (
    <PageShell>
      <main className="max-w-[1000px] w-full mx-auto px-6 md:px-[48px] py-16 md:py-[85px] flex flex-col gap-10">
        <div className="w-full flex flex-col gap-2">
          <h1 className="font-['Libre_Caslon_Text',serif] text-[40px] md:text-[50px] text-foreground">{t("title")}</h1>
          {managementEnabled && <p className="text-muted-foreground text-[16px] md:text-[18px] max-w-[672px] leading-relaxed">{t("subtitle")}</p>}
        </div>

        {showSetup ? (
          myInviteQuery.data ? (
            <section className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-xl shadow-black/20 ring-1 ring-black/5 dark:ring-white/[0.06]">
              <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand-gold/50 to-transparent" aria-hidden="true" />
              <div
                className="pointer-events-none absolute -top-20 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-brand-gold/10 blur-3xl"
                aria-hidden="true"
              />
              <div className="relative px-6 md:px-8 py-8 md:py-10 flex flex-col items-center gap-3 text-center border-b border-border">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-gold/20 to-brand-gold/5 text-amber-600 ring-1 ring-brand-gold/30 dark:text-brand-gold">
                  <Mail className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="font-['Libre_Caslon_Text',serif] text-[22px] text-foreground">{t("invite.pendingHeading")}</h2>
                <p className="text-[14px] text-muted-foreground max-w-[440px] leading-relaxed">
                  {t("invite.pendingPrompt", { orgName: myInviteQuery.data.organization.name })}
                </p>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground bg-foreground/5 rounded-full px-3 py-1">
                  {myInviteQuery.data.role}
                </span>
              </div>

              <div className="relative px-6 md:px-8 py-6 flex flex-col items-center gap-4">
                <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={handleAcceptInvite}
                    disabled={acceptInviteMutation.isPending || declineInviteMutation.isPending}
                    className="cursor-pointer rounded-full bg-brand-gold px-6 py-2.5 text-[12px] font-semibold uppercase tracking-wider text-brand-gold-foreground shadow-sm shadow-brand-gold/30 transition-colors hover:bg-brand-gold/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold/50 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {acceptInviteMutation.isPending ? t("invite.accepting") : t("invite.accept")}
                  </button>
                  <button
                    type="button"
                    onClick={handleDeclineInvite}
                    disabled={acceptInviteMutation.isPending || declineInviteMutation.isPending}
                    className="cursor-pointer rounded-full border border-border px-6 py-2.5 text-[12px] font-semibold uppercase tracking-wider text-foreground transition-colors hover:bg-foreground/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {declineInviteMutation.isPending ? t("invite.declining") : t("invite.decline")}
                  </button>
                </div>
                {inviteActionError && <p className="text-[12px] text-red-600 dark:text-red-400 text-center">{inviteActionError}</p>}
              </div>
            </section>
          ) : (
            <section className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-xl shadow-black/20 ring-1 ring-black/5 dark:ring-white/[0.06]">
              <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand-gold/50 to-transparent" aria-hidden="true" />
              <div
                className="pointer-events-none absolute -top-20 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-brand-gold/10 blur-3xl"
                aria-hidden="true"
              />
              <div className="relative px-6 md:px-8 py-8 md:py-10 flex flex-col items-center gap-3 text-center border-b border-border">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-gold/20 to-brand-gold/5 text-amber-600 ring-1 ring-brand-gold/30 dark:text-brand-gold">
                  <Building2 className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="font-['Libre_Caslon_Text',serif] text-[22px] text-foreground">{t("create.heading")}</h2>
                <p className="text-[14px] text-muted-foreground max-w-[440px] leading-relaxed">{t("create.subheading")}</p>
              </div>

              <form
                onSubmit={handleCreateOrg}
                className="relative px-6 md:px-8 py-6 flex flex-col gap-6 max-w-[640px] mx-auto w-full"
              >
                <div className="flex flex-col gap-2 text-left">
                  <label
                    htmlFor="new-org-name"
                    className="text-[10px] font-semibold tracking-[1.2px] text-muted-foreground uppercase inline-flex items-center gap-1"
                  >
                    {t("create.nameLabel")}
                    <span aria-hidden="true" className="text-red-500 dark:text-red-400">*</span>
                    <span className="sr-only">{t("create.requiredIndicator")}</span>
                  </label>
                  <input
                    id="new-org-name"
                    type="text"
                    value={newOrgName}
                    onChange={(e) => setNewOrgName(e.target.value)}
                    placeholder={t("create.namePlaceholder")}
                    maxLength={120}
                    required
                    aria-required="true"
                    disabled={createOrgMutation.isPending}
                    className="w-full rounded-lg border border-border bg-background/60 px-3 py-2 text-[15px] text-foreground outline-none transition-colors focus:border-brand-gold focus-visible:ring-2 focus-visible:ring-brand-gold/30 disabled:opacity-50"
                  />
                </div>

                <div className="text-left">
                  <FirmDetailsFields
                    value={newFirm}
                    onChange={(patch) => setNewFirm((f) => ({ ...f, ...patch }))}
                    tenantCode={tenantHint}
                    disabled={createOrgMutation.isPending}
                    showName={false}
                    checked={newFirmChecked}
                  />
                </div>

                <fieldset className="flex flex-col gap-3 text-left">
                  <legend className="text-[10px] font-semibold tracking-[1.2px] text-muted-foreground uppercase inline-flex items-center gap-1.5">
                    {t("create.planLabel")}
                    <span className="normal-case tracking-normal font-normal text-muted-foreground/70">
                      {t("create.optionalIndicator")}
                    </span>
                  </legend>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {PACKAGE_SKUS.map((sku) => {
                      const key = sku.toLowerCase();
                      const PlanIcon = PLAN_ICONS[sku];
                      const isRecommended = sku === "PROFESSIONAL";
                      return (
                        <label key={sku} className="relative cursor-pointer">
                          {isRecommended && (
                            <span className="absolute -top-2.5 left-1/2 z-10 -translate-x-1/2 rounded-full bg-brand-gold px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-brand-gold-foreground shadow-sm">
                              {t("create.recommendedBadge")}
                            </span>
                          )}
                          <input
                            type="radio"
                            name="new-org-plan"
                            value={sku}
                            checked={newOrgPlan === sku}
                            onChange={() => setNewOrgPlan(sku)}
                            disabled={createOrgMutation.isPending}
                            className="peer sr-only"
                          />
                          <span className="flex flex-col gap-1.5 rounded-lg border border-border bg-background/40 px-4 py-3.5 h-full transition-colors hover:border-brand-gold/50 peer-checked:border-brand-gold peer-checked:bg-brand-gold/[0.08] peer-checked:ring-1 peer-checked:ring-brand-gold/30 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-gold/40 peer-disabled:opacity-50">
                            <span className="flex items-center gap-1.5">
                              <PlanIcon className="h-3.5 w-3.5 text-muted-foreground peer-checked:text-brand-gold" aria-hidden="true" />
                              <span className="text-[13px] font-semibold text-foreground">{t(`create.plan.${key}.label`)}</span>
                            </span>
                            <span className="text-[12px] text-muted-foreground leading-snug">{t(`create.plan.${key}.description`)}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  <p className="text-[12px] text-muted-foreground">{t("create.planHint")}</p>
                </fieldset>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={createOrgMutation.isPending}
                    className="cursor-pointer w-full sm:w-auto rounded-full bg-brand-gold px-6 py-2.5 text-[12px] font-semibold uppercase tracking-wider text-brand-gold-foreground shadow-sm shadow-brand-gold/30 transition-colors hover:bg-brand-gold/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold/50 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {createOrgMutation.isPending ? t("create.creating") : t("create.submit")}
                  </button>
                </div>
              </form>
              {createOrgError && (
                <p className="relative px-6 md:px-8 pb-6 text-[12px] text-red-600 dark:text-red-400 text-center">{createOrgError}</p>
              )}

              <div className="relative px-6 md:px-8 pb-8 pt-2 border-t border-border">
                <p className="text-[13px] text-muted-foreground text-center leading-relaxed">{t("create.inviteHint")}</p>
              </div>
            </section>
          )
        ) : (
          <>
            {myInviteQuery.data && (
              <section className="relative overflow-hidden rounded-2xl border border-brand-gold/40 bg-card shadow-xl shadow-black/20 ring-1 ring-black/5 dark:ring-white/[0.06]">
                <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand-gold/50 to-transparent" aria-hidden="true" />
                <div className="px-6 md:px-8 py-5 flex gap-4">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-gold/15 text-amber-600 dark:text-brand-gold">
                    <Mail className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col gap-3">
                    <div>
                      <h2 className="font-['Libre_Caslon_Text',serif] text-[18px] text-foreground">{t("invite.pendingHeading")}</h2>
                      <p className="text-[13px] text-muted-foreground mt-1 leading-relaxed">
                        {t("invite.switchPrompt", {
                          orgName: myInviteQuery.data.organization.name,
                          role: myInviteQuery.data.role,
                          currentOrgName: organization.name,
                        })}
                      </p>
                    </div>
                    {mustTransferBeforeLeaving && (
                      <p className="text-[12px] text-amber-700 dark:text-brand-gold leading-relaxed">
                        {t("invite.switchOwnerBlocked", { currentOrgName: organization.name })}
                      </p>
                    )}
                    <div className="flex flex-col sm:flex-row gap-3">
                      <button
                        type="button"
                        onClick={handleAcceptInvite}
                        disabled={mustTransferBeforeLeaving || acceptInviteMutation.isPending || declineInviteMutation.isPending}
                        className="cursor-pointer rounded-full bg-brand-gold px-5 py-2 text-[12px] font-semibold uppercase tracking-wider text-brand-gold-foreground shadow-sm shadow-brand-gold/30 transition-colors hover:bg-brand-gold/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold/50 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {acceptInviteMutation.isPending ? t("invite.accepting") : t("invite.switchAccept")}
                      </button>
                      <button
                        type="button"
                        onClick={handleDeclineInvite}
                        disabled={acceptInviteMutation.isPending || declineInviteMutation.isPending}
                        className="cursor-pointer rounded-full border border-border px-5 py-2 text-[12px] font-semibold uppercase tracking-wider text-foreground transition-colors hover:bg-foreground/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {declineInviteMutation.isPending ? t("invite.declining") : t("invite.decline")}
                      </button>
                    </div>
                    {inviteActionError && <p className="text-[12px] text-red-600 dark:text-red-400">{inviteActionError}</p>}
                  </div>
                </div>
              </section>
            )}

            {/* Keep the ownership transfer available when required to accept an invitation. */}
            {(managementEnabled || mustTransferBeforeLeaving || showTransferPicker) && <section className="rounded-2xl border border-border bg-card shadow-xl shadow-black/20 ring-1 ring-black/5 dark:ring-white/[0.06] overflow-hidden">
              <div className="px-6 md:px-8 py-5 border-b border-border">
                <h2 className="font-['Libre_Caslon_Text',serif] text-[22px] text-foreground">{t("overview.heading")}</h2>
              </div>
              <div className="flex flex-col divide-y divide-border">
                <div className="px-6 md:px-8 py-5 flex gap-4">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                    <Users className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="text-[10px] font-semibold tracking-[1.2px] text-muted-foreground uppercase">
                      {t("overview.nameLabel")}
                    </span>
                    {isEditingName ? (
                      <div className="mt-1 flex flex-col gap-2">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={nameDraft}
                            onChange={(e) => setNameDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleSaveName();
                              if (e.key === "Escape") handleCancelEditName();
                            }}
                            autoFocus
                            maxLength={120}
                            disabled={updateOrgMutation.isPending}
                            className="flex-1 min-w-0 rounded-lg border border-border bg-background/60 px-3 py-1.5 text-[16px] text-foreground outline-none transition-colors focus:border-brand-gold focus-visible:ring-2 focus-visible:ring-brand-gold/30 disabled:opacity-50"
                          />
                          <button
                            type="button"
                            onClick={handleSaveName}
                            disabled={updateOrgMutation.isPending}
                            aria-label={t("overview.saveName")}
                            className="cursor-pointer flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-amber-600 dark:text-brand-gold transition-colors hover:bg-brand-gold/10 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {updateOrgMutation.isPending ? (
                              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            ) : (
                              <Check className="h-4 w-4" aria-hidden="true" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={handleCancelEditName}
                            disabled={updateOrgMutation.isPending}
                            aria-label={t("overview.cancelName")}
                            className="cursor-pointer flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/5 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                        {nameError && <p className="text-[12px] text-red-600 dark:text-red-400">{nameError}</p>}
                      </div>
                    ) : (
                      <div className="mt-1 flex items-center gap-2">
                        <p className="text-[16px] text-foreground truncate">{organization.name}</p>
                        {canManageOrg && (
                          <button
                            type="button"
                            onClick={handleStartEditName}
                            aria-label={t("overview.editName")}
                            className="cursor-pointer flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                <div className="px-6 md:px-8 py-5 flex gap-4">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                    <Globe className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <span className="text-[10px] font-semibold tracking-[1.2px] text-muted-foreground uppercase">
                      {t("overview.tenantCodeLabel")}
                    </span>
                    <p className="mt-1 flex items-center gap-2 text-[16px] text-foreground">
                      <span aria-hidden="true">{getTenantCodeConfig(organization.tenantCode).branding.flag}</span>
                      {getTenantCodeConfig(organization.tenantCode).displayName}
                    </p>
                  </div>
                </div>
                <div className="px-6 md:px-8 py-5 flex gap-4">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                    <UserCircle2 className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <span className="text-[10px] font-semibold tracking-[1.2px] text-muted-foreground uppercase">
                      {t("overview.yourRoleLabel")}
                    </span>
                    <p className="text-[16px] text-foreground mt-1">{organization.role}</p>
                  </div>
                </div>
              </div>
              <div className="px-6 md:px-8 py-5 border-t border-border flex flex-col gap-3">
                {!showTransferPicker ? (
                  <button
                    type="button"
                    onClick={handleLeaveClick}
                    disabled={leaveMutation.isPending}
                    className="cursor-pointer self-start rounded-full border border-border px-4 py-2 text-[12px] font-semibold uppercase tracking-wider text-red-600 dark:text-red-400 transition-colors hover:bg-red-600/5 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {leaveMutation.isPending ? t("overview.leaving") : t("overview.leaveButton")}
                  </button>
                ) : (
                  <div className="flex flex-col gap-3 rounded-lg border border-border p-4">
                    <p className="text-[13px] text-foreground">{t("overview.transferPrompt")}</p>
                    <select
                      value={successorId}
                      onChange={(e) => setSuccessorId(e.target.value)}
                      className="rounded-lg border border-border bg-background px-3 py-2 text-[15px] text-foreground outline-none transition-colors focus:border-brand-gold focus-visible:ring-2 focus-visible:ring-brand-gold/30"
                    >
                      <option value="" disabled className={inviteOptionClass}>
                        {t("overview.transferSelectPlaceholder")}
                      </option>
                      {otherMembers.map((m) => (
                        <option key={m.userId} value={m.userId} className={inviteOptionClass}>
                          {memberName(m) + ` (${m.role})`}
                        </option>
                      ))}
                    </select>
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={handleConfirmTransferAndLeave}
                        disabled={!successorId || isTransferring}
                        className="cursor-pointer rounded-full bg-brand-gold px-4 py-2 text-[12px] font-semibold uppercase tracking-wider text-brand-gold-foreground shadow-sm shadow-brand-gold/30 transition-colors hover:bg-brand-gold/90 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {isTransferring ? t("overview.leaving") : t("overview.transferConfirm")}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowTransferPicker(false);
                          setSuccessorId("");
                          setLeaveError(null);
                        }}
                        disabled={isTransferring}
                        className="cursor-pointer rounded-full border border-border px-4 py-2 text-[12px] font-semibold uppercase tracking-wider text-foreground transition-colors hover:bg-foreground/5 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {t("overview.transferCancel")}
                      </button>
                    </div>
                  </div>
                )}
                {leaveError && <p className="text-[12px] text-red-600 dark:text-red-400">{leaveError}</p>}
              </div>
            </section>}

            {/* Members */}
            {managementEnabled && <section className="rounded-2xl border border-border bg-card shadow-xl shadow-black/20 ring-1 ring-black/5 dark:ring-white/[0.06] overflow-hidden">
              <div className="px-6 md:px-8 py-5 border-b border-border">
                <h2 className="font-['Libre_Caslon_Text',serif] text-[22px] text-foreground">{t("members.heading")}</h2>
                <p className="text-[13px] text-muted-foreground mt-0.5">{t("members.subheading")}</p>
              </div>

              {showMembersSkeleton ? (
                <MemberListSkeleton />
              ) : membersQuery.isError ? (
                <ErrorState message={t("members.error")} retryLabel={t("members.retry")} onRetry={() => membersQuery.refetch()} />
              ) : (
                <div className="flex flex-col divide-y divide-border">
                  {membersQuery.data?.map((member) => (
                    <div key={member.id} className="px-6 md:px-8 py-4 flex items-center gap-4">
                      <UserAvatar
                        avatarUrl={member.user.avatarUrl}
                        initials={getInitials(memberName(member))}
                        className="h-9 w-9 bg-secondary text-secondary-foreground text-[12px] font-semibold"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-[15px] text-foreground truncate">
                          {memberName(member)}
                          {member.userId === currentUserId && (
                            <span className="ml-2 text-[11px] text-muted-foreground">({t("members.you")})</span>
                          )}
                        </p>
                        <p className="text-[13px] text-muted-foreground truncate">{member.user.email}</p>
                      </div>
                      {member.status === "PENDING" ? (
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400 bg-amber-500/10 rounded-full px-3 py-1">
                          {t("members.pending")}
                        </span>
                      ) : (
                        <div className="flex items-center gap-2">
                          {canEditMemberRole(member) ? (
                            <div className="flex flex-col items-end gap-1">
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <div className="relative">
                                    <select
                                      value={member.role}
                                      disabled={updatingRoleUserId === member.userId}
                                      onChange={(e) =>
                                        handleChangeMemberRole(
                                          member.userId,
                                          member.role,
                                          e.target.value as OrganizationRole,
                                          memberName(member),
                                        )
                                      }
                                      aria-label={t("members.changeRoleAriaLabel", { name: memberName(member) })}
                                      className="cursor-pointer appearance-none rounded-full border border-border bg-foreground/5 pl-3 pr-6 py-1 text-[10px] font-semibold uppercase tracking-wider text-foreground outline-none transition-colors hover:border-brand-gold/50 focus-visible:ring-2 focus-visible:ring-brand-gold/30 disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                      {roleOptionsFor(member.role).map((role) => (
                                        <option key={role} value={role} className={inviteOptionClass}>
                                          {role}
                                        </option>
                                      ))}
                                    </select>
                                    {updatingRoleUserId === member.userId ? (
                                      <Loader2 className="pointer-events-none absolute right-1.5 top-1/2 h-3 w-3 -translate-y-1/2 animate-spin text-muted-foreground" aria-hidden="true" />
                                    ) : (
                                      <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 h-3 w-3 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                                    )}
                                  </div>
                                </TooltipTrigger>
                                <TooltipContent>{t("members.changeRoleTooltip")}</TooltipContent>
                              </Tooltip>
                              {roleChangeError?.userId === member.userId && (
                                <p className="text-[11px] text-red-600 dark:text-red-400 max-w-[160px] text-right">{roleChangeError.message}</p>
                              )}
                            </div>
                          ) : (
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground bg-foreground/5 rounded-full px-3 py-1">
                              {member.role}
                            </span>
                          )}
                          {canRemoveMember(member) && (
                            <div className="flex flex-col items-end gap-1">
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveMemberClick(member.userId, memberName(member))}
                                    disabled={removeMemberMutation.isPending && removeMemberMutation.variables === member.userId}
                                    aria-label={t("members.removeAriaLabel", { name: memberName(member) })}
                                    className="cursor-pointer flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-red-600/10 hover:text-red-600 dark:hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {removeMemberMutation.isPending && removeMemberMutation.variables === member.userId ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                                    ) : (
                                      <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                                    )}
                                  </button>
                                </TooltipTrigger>
                                <TooltipContent>{t("members.removeTooltip")}</TooltipContent>
                              </Tooltip>
                              {removeError?.userId === member.userId && (
                                <p className="text-[11px] text-red-600 dark:text-red-400 max-w-[160px] text-right">{removeError.message}</p>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>}

            {/* Invite */}
            {managementEnabled && <section className="rounded-2xl border border-border bg-card shadow-xl shadow-black/20 ring-1 ring-black/5 dark:ring-white/[0.06] overflow-hidden">
              <div className="px-6 md:px-8 py-5 border-b border-border">
                <h2 className="font-['Libre_Caslon_Text',serif] text-[22px] text-foreground">{t("invite.heading")}</h2>
                <p className="text-[13px] text-muted-foreground mt-0.5">{t("invite.subheading")}</p>
              </div>

              {!canInvite ? (
                <div className="px-6 md:px-8 py-6 text-[14px] text-muted-foreground">{t("invite.onlyAdmins")}</div>
              ) : (
                <form onSubmit={handleInvite} className="px-6 md:px-8 py-6 flex flex-col sm:flex-row sm:items-end gap-4">
                  <div className="flex-1 flex flex-col gap-2">
                    <label htmlFor="org-invite-email" className={inviteLabelClass}>
                      {t("invite.emailLabel")}
                    </label>
                    <div className="relative">
                      <Mail className={inviteMailIconClass} aria-hidden="true" />
                      <input
                        id="org-invite-email"
                        type="email"
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        placeholder={t("invite.emailPlaceholder")}
                        required
                        className={inviteInputClass}
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <label htmlFor="org-invite-role" className={inviteLabelClass}>
                      {t("invite.roleLabel")}
                    </label>
                    <select
                      id="org-invite-role"
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value as OrganizationRole)}
                      className={inviteSelectClass}
                    >
                      {INVITABLE_ROLES.map((role) => (
                        <option key={role} value={role} className={inviteOptionClass}>
                          {role}
                        </option>
                      ))}
                    </select>
                  </div>

                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="submit"
                        disabled={inviteMutation.isPending}
                        className="cursor-pointer rounded-full bg-brand-gold px-6 py-2.5 text-[12px] font-semibold uppercase tracking-wider text-brand-gold-foreground shadow-sm shadow-brand-gold/30 transition-colors hover:bg-brand-gold/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold/50 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {inviteMutation.isPending ? t("invite.sending") : t("invite.submit")}
                      </button>
                    </TooltipTrigger>
                    <TooltipContent><TooltipText id="sendInvitation" /></TooltipContent>
                  </Tooltip>
                </form>
              )}

              {inviteError && <p className="px-6 md:px-8 pb-6 text-[12px] text-red-600 dark:text-red-400">{inviteError}</p>}
              {inviteSuccess && !inviteError && (
                <p className="px-6 md:px-8 pb-6 text-[12px] text-emerald-600 dark:text-emerald-400">{t("invite.success")}</p>
              )}
            </section>}

            {/* Saved prompts — every member uses the firm's; authors, Owners and Admins change them */}
            <SavedPromptsSection currentUserId={currentUserId} />

            {/* Firm details — Owners and Admins, who can update the organization */}
            {canManageOrg && <FirmDetailsSection organizationId={organization.id} />}

            {/* AI settings (PH firms): every member sees them, Owners and Admins change them */}
            {organization.tenantCode === "PH" && !organization.isPersonal && (
              <AiSettingsSection organizationId={organization.id} canManage={canManageOrg} />
            )}

            {/* Earnings, payment card, fee history and audit log — Owners and Admins only, same as the API's requireOrgRole(ADMIN) */}
            {canManageOrg && <WalletSection organizationId={organization.id} />}
            {canManageOrg && <PaymentCardSection organizationId={organization.id} />}
            {canManageOrg && <FeeHistorySection organizationId={organization.id} />}
            {canManageOrg && <AuditLogSection organizationId={organization.id} />}
          </>
        )}
      </main>

      {pendingRoleChange && (
        <div
          className="fixed inset-0 z-(--z-modal) flex items-center justify-center bg-black/50 px-4 py-8"
          onClick={() => setPendingRoleChange(null)}
          role="presentation"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-card rounded-2xl border border-border shadow-lg overflow-hidden"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="role-downgrade-title"
            aria-describedby="role-downgrade-desc"
          >
            <div className="flex items-center justify-between px-6 py-5 border-b border-border bg-muted/60">
              <h2 id="role-downgrade-title" className="font-['Libre_Caslon_Text',serif] text-lg text-foreground font-normal">
                {t("members.roleDowngradeTitle")}
              </h2>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => setPendingRoleChange(null)}
                    className="rounded-full p-1.5 -m-1 text-muted-foreground hover:text-foreground hover:bg-muted dark:hover:bg-overlay-hover transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                    aria-label={t("members.roleDowngradeCancel")}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>{t("members.roleDowngradeCancel")}</TooltipContent>
              </Tooltip>
            </div>

            <div className="px-6 py-6 flex gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
                <AlertTriangle className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <p id="role-downgrade-desc" className="text-sm text-foreground leading-relaxed">
                {t("members.roleDowngradeConfirm", {
                  name: pendingRoleChange.memberName,
                  fromRole: pendingRoleChange.fromRole,
                  toRole: pendingRoleChange.toRole,
                })}
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-border bg-muted/40">
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => setPendingRoleChange(null)}
                    className="text-xs font-semibold tracking-wider uppercase text-muted-foreground hover:text-foreground px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
                  >
                    {t("members.roleDowngradeCancel")}
                  </button>
                </TooltipTrigger>
                <TooltipContent><TooltipText id="keepRole" /></TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={confirmPendingRoleChange}
                    className="cursor-pointer rounded-xl bg-brand-gold px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-brand-gold-foreground shadow-sm shadow-brand-gold/30 transition-colors hover:bg-brand-gold/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold/50 focus-visible:ring-offset-2"
                  >
                    {t("members.roleDowngradeContinue")}
                  </button>
                </TooltipTrigger>
                <TooltipContent><TooltipText id="applyRoleChange" /></TooltipContent>
              </Tooltip>
            </div>
          </div>
        </div>
      )}

      {pendingRemoval && (
        <div
          className="fixed inset-0 z-(--z-modal) flex items-center justify-center bg-black/50 px-4 py-8"
          onClick={() => setPendingRemoval(null)}
          role="presentation"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-card rounded-2xl border border-border shadow-lg overflow-hidden"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="remove-member-title"
            aria-describedby="remove-member-desc"
          >
            <div className="flex items-center justify-between px-6 py-5 border-b border-border bg-muted/60">
              <h2 id="remove-member-title" className="font-['Libre_Caslon_Text',serif] text-lg text-foreground font-normal">
                {t("members.removeConfirmTitle")}
              </h2>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => setPendingRemoval(null)}
                    className="rounded-full p-1.5 -m-1 text-muted-foreground hover:text-foreground hover:bg-muted dark:hover:bg-overlay-hover transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                    aria-label={t("members.removeConfirmCancel")}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>{t("members.removeConfirmCancel")}</TooltipContent>
              </Tooltip>
            </div>

            <div className="px-6 py-6 flex gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400">
                <UserX className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <p id="remove-member-desc" className="text-sm text-foreground leading-relaxed">
                {t("members.removeConfirmBody", { name: pendingRemoval.memberName })}
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-border bg-muted/40">
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => setPendingRemoval(null)}
                    className="text-xs font-semibold tracking-wider uppercase text-muted-foreground hover:text-foreground px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
                  >
                    {t("members.removeConfirmCancel")}
                  </button>
                </TooltipTrigger>
                <TooltipContent>{t("members.removeConfirmCancelTooltip")}</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={confirmPendingRemoval}
                    className="cursor-pointer rounded-xl bg-red-600 px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-white shadow-sm shadow-red-600/30 transition-colors hover:bg-red-600/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600/50 focus-visible:ring-offset-2"
                  >
                    {t("members.removeConfirmContinue")}
                  </button>
                </TooltipTrigger>
                <TooltipContent>{t("members.removeConfirmContinueTooltip")}</TooltipContent>
              </Tooltip>
            </div>
          </div>
        </div>
      )}

      {showLeaveConfirm && (
        <div
          className="fixed inset-0 z-(--z-modal) flex items-center justify-center bg-black/50 px-4 py-8"
          onClick={() => setShowLeaveConfirm(false)}
          role="presentation"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-card rounded-2xl border border-border shadow-lg overflow-hidden"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="leave-org-title"
            aria-describedby="leave-org-desc"
          >
            <div className="flex items-center justify-between px-6 py-5 border-b border-border bg-muted/60">
              <h2 id="leave-org-title" className="font-['Libre_Caslon_Text',serif] text-lg text-foreground font-normal">
                {t("overview.leaveButton")}
              </h2>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => setShowLeaveConfirm(false)}
                    className="rounded-full p-1.5 -m-1 text-muted-foreground hover:text-foreground hover:bg-muted dark:hover:bg-overlay-hover transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                    aria-label={t("overview.leaveCancel")}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>{t("overview.leaveCancel")}</TooltipContent>
              </Tooltip>
            </div>

            <div className="px-6 py-6 flex gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400">
                <AlertTriangle className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <p id="leave-org-desc" className="text-sm text-foreground leading-relaxed">
                {isLastMember ? t("overview.leaveLastMemberConfirm") : t("overview.leaveConfirm")}
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-border bg-muted/40">
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => setShowLeaveConfirm(false)}
                    className="text-xs font-semibold tracking-wider uppercase text-muted-foreground hover:text-foreground px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
                  >
                    {t("overview.leaveCancel")}
                  </button>
                </TooltipTrigger>
                <TooltipContent><TooltipText id="stayInOrganization" /></TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={confirmLeave}
                    disabled={leaveMutation.isPending}
                    className="cursor-pointer rounded-xl bg-red-600 px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-white shadow-sm shadow-red-600/30 transition-colors hover:bg-red-600/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600/50 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {leaveMutation.isPending
                      ? t("overview.leaving")
                      : isLastMember
                        ? t("overview.leaveAndArchive")
                        : t("overview.leaveButton")}
                  </button>
                </TooltipTrigger>
                <TooltipContent>
                  {isLastMember ? t("overview.leaveAndArchiveTooltip") : "Leave this organization"}
                </TooltipContent>
              </Tooltip>
            </div>
          </div>
        </div>
      )}
      {showSwitchConfirm && organization && myInviteQuery.data && (
        <div
          className="fixed inset-0 z-(--z-modal) flex items-center justify-center bg-black/50 px-4 py-8"
          onClick={() => setShowSwitchConfirm(false)}
          role="presentation"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-card rounded-2xl border border-border shadow-lg overflow-hidden"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="switch-org-title"
            aria-describedby="switch-org-desc"
          >
            <div className="flex items-center justify-between px-6 py-5 border-b border-border bg-muted/60">
              <h2 id="switch-org-title" className="font-['Libre_Caslon_Text',serif] text-lg text-foreground font-normal">
                {t("invite.switchTitle")}
              </h2>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => setShowSwitchConfirm(false)}
                    className="rounded-full p-1.5 -m-1 text-muted-foreground hover:text-foreground hover:bg-muted dark:hover:bg-overlay-hover transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                    aria-label={t("overview.leaveCancel")}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>{t("overview.leaveCancel")}</TooltipContent>
              </Tooltip>
            </div>

            <div className="px-6 py-6 flex gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400">
                <AlertTriangle className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <p id="switch-org-desc" className="text-sm text-foreground leading-relaxed">
                {t(isLastMember ? "invite.switchLastMemberConfirm" : "invite.switchConfirm", {
                  orgName: myInviteQuery.data.organization.name,
                  currentOrgName: organization.name,
                })}
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-border bg-muted/40">
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => setShowSwitchConfirm(false)}
                    className="text-xs font-semibold tracking-wider uppercase text-muted-foreground hover:text-foreground px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
                  >
                    {t("overview.leaveCancel")}
                  </button>
                </TooltipTrigger>
                <TooltipContent>{t("invite.switchCancelTooltip", { currentOrgName: organization.name })}</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={confirmSwitch}
                    disabled={acceptInviteMutation.isPending}
                    className="cursor-pointer rounded-xl bg-red-600 px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-white shadow-sm shadow-red-600/30 transition-colors hover:bg-red-600/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600/50 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {acceptInviteMutation.isPending ? t("invite.accepting") : t("invite.switchAccept")}
                  </button>
                </TooltipTrigger>
                <TooltipContent>
                  {t("invite.switchConfirmTooltip", { orgName: myInviteQuery.data.organization.name, currentOrgName: organization.name })}
                </TooltipContent>
              </Tooltip>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}
