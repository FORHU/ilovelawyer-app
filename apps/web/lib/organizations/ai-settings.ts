import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { apiFetch } from "@/lib/fetch"
import { organizationKeys } from "@/lib/query-keys"

/** A firm's AI settings (ilovelawyer-api OrganizationAiSettings). */
export interface OrganizationAiSettings {
  /** Hide PH ID numbers (PhilSys, TIN, SSS, PhilHealth, Pag-IBIG) before text goes to an AI model. On by default. */
  maskPhIds: boolean
  updatedAt: string | null
}

/** GET /api/organizations/:id/ai-settings. Any member can read it. */
export function useOrganizationAiSettingsQuery(organizationId: string, enabled = true) {
  return useQuery({
    queryKey: organizationKeys.aiSettings(organizationId),
    queryFn: () => apiFetch<OrganizationAiSettings>(`/api/organizations/${organizationId}/ai-settings`),
    enabled: enabled && !!organizationId,
  })
}

/** PUT /api/organizations/:id/ai-settings. Owners and Admins only; the API answers 403 otherwise. */
export function useUpdateOrganizationAiSettings(organizationId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { maskPhIds: boolean }) =>
      apiFetch<OrganizationAiSettings>(`/api/organizations/${organizationId}/ai-settings`, {
        method: "PUT",
        body: JSON.stringify(input),
      }),
    onSuccess: (data) => queryClient.setQueryData(organizationKeys.aiSettings(organizationId), data),
  })
}
