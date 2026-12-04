import { useQuery } from "@tanstack/react-query"
import { apiFetch } from "@/lib/fetch"

export const storageKeys = {
  all: ["storage"] as const,
  usage: () => [...storageKeys.all, "usage"] as const,
}

/** GET /api/storage/usage — the signed-in lawyer's own storage (ilovelawyer-api StorageQuotaSvc).
 * Counted per lawyer: every document they uploaded, in any case, consultation or firm. */
export interface StorageUsage {
  usedBytes: number
  /** Presigned uploads not yet confirmed: space already held for them. */
  reservedBytes: number
  /** Their plan's limit; null = unlimited. */
  limitBytes: number | null
  byCase: { caseId: string | null; caseName: string | null; bytes: number; documentCount: number }[]
}

export function useStorageUsageQuery(enabled = true) {
  return useQuery({
    queryKey: storageKeys.usage(),
    queryFn: () => apiFetch<StorageUsage>("/api/storage/usage"),
    enabled,
    staleTime: 30_000,
  })
}

/** Bytes still free; null when the plan is unlimited or usage hasn't loaded (the server's 413
 * STORAGE_LIMIT_REACHED still has the final say). */
export function freeBytesOf(usage: StorageUsage | undefined): number | null {
  if (!usage || usage.limitBytes === null) return null
  return Math.max(0, usage.limitBytes - usage.usedBytes - usage.reservedBytes)
}

/** The pre-upload free-space figure every upload surface passes to checkUploadSelection. */
export function useFreeStorageBytes(): number | null {
  return freeBytesOf(useStorageUsageQuery().data)
}
