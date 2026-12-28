import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { apiFetch } from "@/lib/fetch"
import { caseKeys, chatKeys } from "@/lib/query-keys"

/** ilovelawyer-api constants/drafting-templates.ts. */
export type DraftingArea = "lettersAndAffidavits" | "contracts" | "civilPleadings" | "criminal" | "motions"
export type DraftingCaseField = "caseTitle" | "court" | "plaintiffs" | "defendants"

export interface DraftingField {
  name: string
  required: boolean
  multiline?: boolean
  caseField?: DraftingCaseField
}

export interface DraftingTemplate {
  key: string
  area: DraftingArea
  kind: "FORM" | "PLEADING"
  fields: DraftingField[]
}

export interface DraftingTemplatesResponse {
  templates: DraftingTemplate[]
  /** What the form starts from, taken from the case. */
  caseValues: Record<DraftingCaseField, string>
}

/** GET /api/my-cases/:caseId/drafts/templates. Empty outside PH for now. */
export function useDraftingTemplatesQuery(caseId: string, enabled = true) {
  return useQuery({
    queryKey: [...caseKeys.detail(caseId), "drafting-templates"] as const,
    queryFn: () => apiFetch<DraftingTemplatesResponse>(`/api/my-cases/${caseId}/drafts/templates`),
    enabled: enabled && !!caseId,
    staleTime: 60_000,
  })
}

export interface DraftRequestInput {
  templateKey: string
  fields: Record<string, string>
  documentIds?: string[]
  consultationId?: string
  uiLanguage?: string
}

/** POST /api/my-cases/:caseId/drafts: the request runs as a chat turn in a new consultation on the
 * case (or the one named), whose reply carries the generated document. */
export function useRequestDraftMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: DraftRequestInput) =>
      apiFetch<{ consultationId: string; messageId: string }>(`/api/my-cases/${caseId}/drafts`, {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: ({ consultationId }) => {
      void queryClient.invalidateQueries({ queryKey: chatKeys.consultationsAll() })
      void queryClient.invalidateQueries({ queryKey: chatKeys.messages(consultationId) })
    },
  })
}

/** The form's starting values: each field the case can fill, from the case. */
export function initialFieldValues(template: DraftingTemplate, caseValues: Partial<Record<DraftingCaseField, string>>): Record<string, string> {
  return Object.fromEntries(template.fields.map((f) => [f.name, f.caseField ? (caseValues[f.caseField] ?? "") : ""]))
}

/** Required fields left empty. */
export function missingRequiredFields(template: DraftingTemplate, values: Record<string, string>): string[] {
  return template.fields.filter((f) => f.required && !values[f.name]?.trim()).map((f) => f.name)
}

/** Only the fields that hold something, trimmed, as the API takes them. */
export function filledFields(values: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(values)
      .map(([k, v]) => [k, v.trim()] as const)
      .filter(([, v]) => v)
  )
}

export const DRAFTING_AREA_ORDER: DraftingArea[] = ["lettersAndAffidavits", "contracts", "civilPleadings", "criminal", "motions"]
