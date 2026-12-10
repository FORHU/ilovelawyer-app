import { useQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/fetch"
import { organizationKeys, userKeys } from "@/lib/query-keys"
import type { TenantCode } from "@/lib/tenant-code/resolve-host"
import type { KrFirmType } from "@/lib/forms/field-rules"

export type OrganizationRole = "OWNER" | "ADMIN" | "MANAGER" | "MEMBER"
export type OrganizationMemberStatus = "PENDING" | "ACCEPTED"

export const PACKAGE_SKUS = ["SOLO", "PROFESSIONAL", "ENTERPRISE"] as const
export type PackageSku = (typeof PACKAGE_SKUS)[number]

export interface OrganizationRecord {
  id: string
  name: string
  slug: string
  packageSku: PackageSku
  /** Persisted, authoritative Tenant — server-resolved at creation from the signup
   * domain, never client-editable. See ilovelawyer-api's Organization.tenantId. */
  tenant: { code: TenantCode }
  /** A skipped-onboarding user's private workspace (see ilovelawyer-api's
   * Organization.isPersonal) — the app treats its owner as having no organization. */
  isPersonal: boolean
  /** Firm details, all optional. firmRegulator and its number are UK only (LAWYER_REGULATORS). */
  phone: string | null
  addressLine1: string | null
  addressLine2: string | null
  city: string | null
  postcode: string | null
  firmRegulator: "SRA" | "LSS" | "LSNI" | null
  firmRegistrationNumber: string | null
  /** KR only: KR_FIRM_TYPES and the 10-digit business registration number (사업자등록번호). Absent
   * from an API that predates them. */
  firmType?: KrFirmType | null
  businessRegistrationNumber?: string | null
  createdAt: string
  updatedAt: string
}

export interface OrganizationWithRole extends OrganizationRecord {
  role: OrganizationRole
}

export interface OrganizationMemberRecord {
  id: string
  organizationId: string
  userId: string
  role: OrganizationRole
  status: OrganizationMemberStatus
  createdAt: string
  updatedAt: string
  /** avatarUrl: null → initials. Only the members list endpoint includes it. */
  user: { id: string; name: string | null; email: string; username: string; avatarUrl?: string | null }
}

/** A members-list row for an invite sent to an address with no account yet — no user exists,
 * so there's only the email. Always PENDING. */
export interface OrganizationSignupInviteRecord extends Omit<OrganizationMemberRecord, "userId" | "status" | "user"> {
  userId: null
  status: "PENDING"
  user: { id: null; name: null; email: string; username: null; avatarUrl: null }
}

export type OrganizationMembersListRecord = OrganizationMemberRecord | OrganizationSignupInviteRecord

/** The caller's own pending invite, or null if they don't have one. */
export interface PendingInviteRecord {
  id: string
  organizationId: string
  role: OrganizationRole
  status: OrganizationMemberStatus
  organization: OrganizationRecord
}

/** A portfolio copy still being made (or that couldn't be) — finished ones are ordinary cases in
 * the portfolio, with `copiedFromCaseId` set. */
export interface CaseCopyRecord {
  id: string
  sourceCaseId: string
  caseName: string
  sourceOrganizationName: string
  status: "PENDING" | "RUNNING" | "FAILED"
  createdAt: string
}

/** The user's own workspace ("My work"), reachable from any firm. It has no organization
 * (ilovelawyer-api's docs/adr/0022), so there's no id: requests to it carry no X-Organization-Id.
 * Its site is the account's own. */
export interface PortfolioRecord {
  own: true
  tenant: { code: TenantCode }
  role: OrganizationRole
  copies: CaseCopyRecord[]
}

/** Orgs the current user belongs to, each with their role in it. */
export function useOrganizationsQuery(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: organizationKeys.lists(),
    queryFn: () => apiFetch<OrganizationWithRole[]>("/api/organizations"),
    enabled: options?.enabled,
  })
}

export function useOrganizationQuery(id: string) {
  return useQuery({
    queryKey: organizationKeys.detail(id),
    queryFn: () => apiFetch<OrganizationRecord>(`/api/organizations/${id}`),
    enabled: !!id,
  })
}

export function useOrganizationMembersQuery(id: string) {
  return useQuery({
    queryKey: organizationKeys.members(id),
    queryFn: () => apiFetch<OrganizationMembersListRecord[]>(`/api/organizations/${id}/members`),
    enabled: !!id,
  })
}

/** Polls while copies are still being made, so they turn into cases without a reload. */
export function usePortfolioQuery(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: organizationKeys.portfolio(),
    queryFn: () => apiFetch<PortfolioRecord>("/api/organizations/portfolio"),
    enabled: options?.enabled,
    refetchInterval: (query) => (query.state.data?.copies.some((c) => c.status !== "FAILED") ? 5000 : false),
  })
}

/** The current user's own pending org invite, if any. Unlike most queries here, this
 * deliberately opts out of the app's 5-minute default staleTime — a tab left open from
 * before the invite existed would otherwise sit on a cached "no invite" result and never
 * show the accept/decline prompt until the cache expired or the page was hard-refreshed.
 * staleTime 0 makes it refetch on every mount and on window focus (e.g. tabbing back in
 * after checking the invite email). */
export function useMyInviteQuery(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: userKeys.organizationInvite(),
    queryFn: () => apiFetch<PendingInviteRecord | null>("/api/organizations/invites/me"),
    enabled: options?.enabled,
    staleTime: 0,
  })
}
