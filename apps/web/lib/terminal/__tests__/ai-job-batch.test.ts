import { describe, it, expect } from "vitest"
import { createAiJobStatusBatcher } from "../ai-job-batch"
import type { AiJobStatus } from "../mutations"

const running: AiJobStatus = { status: "IN_PROGRESS", startedAt: "2026-12-30T00:00:00Z", finishedAt: null, error: null } as AiJobStatus

describe("job-status batching", () => {
  it("reads every kind asked for in the same tick with one request", async () => {
    const paths: string[] = []
    const fetchStatus = createAiJobStatusBatcher(async <T,>(path: string) => {
      paths.push(path)
      return { caseRefresh: running, redTeam: null } as T
    })
    const [refresh, redTeam, mindMap] = await Promise.all([
      fetchStatus("c1", "caseRefresh"),
      fetchStatus("c1", "redTeam"),
      fetchStatus("c1", "caseMindMap"),
    ])
    expect(paths).toEqual(["/api/my-cases/c1/ai-jobs?kinds=caseRefresh,redTeam,caseMindMap"])
    expect(refresh).toEqual(running)
    expect(redTeam).toBeNull()
    expect(mindMap).toBeNull()
  })

  it("keeps cases apart and uses the one-kind route for a lone read", async () => {
    const paths: string[] = []
    const fetchStatus = createAiJobStatusBatcher(async <T,>(path: string) => {
      paths.push(path)
      return (path.includes("?") ? {} : null) as T
    })
    await Promise.all([fetchStatus("c1", "redTeam"), fetchStatus("c2", "redTeam"), fetchStatus("c2", "caseRefresh")])
    expect(paths.sort()).toEqual(["/api/my-cases/c1/ai-jobs/redTeam", "/api/my-cases/c2/ai-jobs?kinds=redTeam,caseRefresh"])
  })

  it("falls back to one request a kind while the API has no batch route", async () => {
    const paths: string[] = []
    const fetchStatus = createAiJobStatusBatcher(async <T,>(path: string) => {
      paths.push(path)
      if (path.includes("?")) throw Object.assign(new Error("Not found"), { status: 404 })
      return (path.endsWith("caseRefresh") ? running : null) as T
    })
    const [refresh, redTeam] = await Promise.all([fetchStatus("c1", "caseRefresh"), fetchStatus("c1", "redTeam")])
    expect(refresh).toEqual(running)
    expect(redTeam).toBeNull()
    await Promise.all([fetchStatus("c1", "caseRefresh"), fetchStatus("c1", "redTeam")])
    // After the first 404 it stops asking for the batch route.
    expect(paths.filter((p) => p.includes("?"))).toHaveLength(1)
  })

  it("passes another failure to every kind in the batch", async () => {
    const fetchStatus = createAiJobStatusBatcher(async () => {
      throw Object.assign(new Error("Server error"), { status: 500 })
    })
    const results = await Promise.allSettled([fetchStatus("c1", "caseRefresh"), fetchStatus("c1", "redTeam")])
    expect(results.map((r) => r.status)).toEqual(["rejected", "rejected"])
  })
})
