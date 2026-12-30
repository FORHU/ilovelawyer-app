import { apiFetch, isNotFoundError } from "@/lib/fetch"
import type { AiGenerationKind, AiJobStatus } from "@/lib/terminal/mutations"

type Fetcher = <T>(path: string) => Promise<T>
type Waiter = { resolve: (status: AiJobStatus | null) => void; reject: (error: unknown) => void }

/** Job-status reads for one case asked for in the same tick become one request. On open the
 * Terminal reads about 22 kinds at once (useLoadingPanes, useRunningPaneRegenerate and every
 * mounted pane's useAiJobStatus), which used to be 22 requests, each with its own access check on
 * the API. Each kind keeps its own React Query cache entry, so socket pushes and the 5-second
 * re-read of a running job work as before. */
export function createAiJobStatusBatcher(fetcher: Fetcher = apiFetch) {
  const pending = new Map<string, Map<AiGenerationKind, Waiter[]>>()
  // Until the API has the batch route (ilovelawyer-api perf/batch-ai-job-status): one request a kind.
  let batchRouteMissing = false

  const one = (caseId: string, kind: AiGenerationKind) =>
    fetcher<AiJobStatus | null>(`/api/my-cases/${caseId}/ai-jobs/${kind}`)

  async function flush(caseId: string) {
    const waiters = pending.get(caseId)
    pending.delete(caseId)
    if (!waiters) return
    const kinds = [...waiters.keys()]
    const settle = (kind: AiGenerationKind, result: Promise<AiJobStatus | null>) =>
      result.then(
        (status) => waiters.get(kind)!.forEach((w) => w.resolve(status ?? null)),
        (error) => waiters.get(kind)!.forEach((w) => w.reject(error))
      )
    if (kinds.length === 1 || batchRouteMissing) {
      await Promise.all(kinds.map((kind) => settle(kind, one(caseId, kind))))
      return
    }
    try {
      const statuses = await fetcher<Partial<Record<AiGenerationKind, AiJobStatus | null>>>(
        `/api/my-cases/${caseId}/ai-jobs?kinds=${kinds.join(",")}`
      )
      for (const kind of kinds) settle(kind, Promise.resolve(statuses?.[kind] ?? null))
    } catch (error) {
      if (!isNotFoundError(error)) {
        for (const kind of kinds) settle(kind, Promise.reject(error))
        return
      }
      batchRouteMissing = true
      await Promise.all(kinds.map((kind) => settle(kind, one(caseId, kind))))
    }
  }

  return function fetchAiJobStatus(caseId: string, kind: AiGenerationKind): Promise<AiJobStatus | null> {
    return new Promise((resolve, reject) => {
      let waiters = pending.get(caseId)
      if (!waiters) {
        waiters = new Map()
        pending.set(caseId, waiters)
        setTimeout(() => void flush(caseId), 0)
      }
      waiters.set(kind, [...(waiters.get(kind) ?? []), { resolve, reject }])
    })
  }
}

export const fetchAiJobStatus = createAiJobStatusBatcher()
