import { useQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/fetch"
import { caseKeys } from "@/lib/query-keys"

/** The kinds of ID number the API hides before text goes to an AI model (ilovelawyer-api
 * personal-number-mask.ts). KR_RESIDENT is Korea's resident registration number. */
export type RedactionType = "PHILSYS" | "TIN" | "SSS" | "PHILHEALTH" | "PAGIBIG" | "KR_RESIDENT"

export type RedactionCounts = Partial<Record<RedactionType, number>>

/** GET /api/my-cases/:caseId/ai-redactions: counts only, never the numbers themselves. */
export interface CaseAiRedactions {
  /** Per chat turn, keyed by the user's message id (the reply's parentMessageId). */
  messages: { messageId: string; consultationId: string | null; counts: RedactionCounts; createdAt: string }[]
  total: RedactionCounts
}

export function useCaseAiRedactionsQuery(caseId: string | undefined) {
  return useQuery({
    queryKey: caseKeys.aiRedactions(caseId ?? ""),
    queryFn: () => apiFetch<CaseAiRedactions>(`/api/my-cases/${caseId}/ai-redactions`),
    enabled: !!caseId,
    staleTime: 30_000,
  })
}
