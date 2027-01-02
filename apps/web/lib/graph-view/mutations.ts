import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { apiFetch, apiFetchRaw } from "@/lib/fetch"
import { useLanguageStore } from "@/lib/store/language.store"
import { whileSwitchingLanguage } from "@/lib/terminal/trace-queries"
import type { CreateCaseEdgePayload, GraphViewResponse, GraphViewType } from "./types"

export const graphViewKeys = {
  all: (caseId: string) => ["graph-view", caseId] as const,
  /** By the app's language too: on a KR case the API shows the AI-written text in it (#963). */
  view: (caseId: string, viewType: GraphViewType, language: string) => [...graphViewKeys.all(caseId), viewType, language] as const,
}

/** One shared projection of CaseGraphNode/CaseEdge per view_type — Timeline/Witnesses/
 * Contradictions/Issues all read this instead of slicing the CaseSnapshot payload, so any
 * mutation that invalidates graphViewKeys.all(caseId) refreshes every mounted panel at once. */
export function useGraphViewQuery(caseId: string, viewType: GraphViewType) {
  const language = useLanguageStore((s) => s.language)
  const queryKey = graphViewKeys.view(caseId, viewType, language)
  return useQuery({
    queryKey,
    queryFn: () =>
      apiFetch<GraphViewResponse>(`/api/my-cases/${caseId}/graph-view?view_type=${viewType}`, { headers: { "X-App-Language": language } }),
    enabled: !!caseId,
    // Switching the language keeps the pane as it is until the view comes back in the new one.
    placeholderData: whileSwitchingLanguage(queryKey),
  })
}

export function useCreateCaseEdgeMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateCaseEdgePayload) =>
      apiFetch(`/api/my-cases/${caseId}/edges`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      // A prefix match — an edge can be relevant to more than one view_type, so every mounted
      // graph-view query for this case refetches, not just the one the mutating panel reads.
      queryClient.invalidateQueries({ queryKey: graphViewKeys.all(caseId) })
    },
  })
}

export function useDeleteCaseEdgeMutation(caseId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await apiFetchRaw(`/api/my-cases/${caseId}/edges/${id}`, { method: "DELETE" })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: graphViewKeys.all(caseId) })
    },
  })
}
