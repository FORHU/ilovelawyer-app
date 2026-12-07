import { QueryClient, QueryObserver } from "@tanstack/react-query"
import { describe, expect, it, vi } from "vitest"
import { getTerminalReadState, retryTerminalRead } from "../read-state"

const initial = {
  catalog: { panels: [{ id: "command" }] },
  workspaces: [
    {
      id: "workspace-1",
      layoutJson: { panels: [{ id: "command", visible: true }] },
    },
  ],
  snapshot: { case: { caseName: "Synthetic Korean case" } },
  caseDetail: { id: "case-1" },
}

const httpError = (status: number) =>
  Object.assign(new Error(`HTTP ${status}`), { status })

function fixture() {
  const client = new QueryClient({
    defaultOptions: { queries: { retryDelay: 0 } },
  })
  function observe<T>(name: string, data: T) {
    const fetch = vi.fn<() => Promise<T>>().mockResolvedValue(data)
    const query = new QueryObserver(client, {
      queryKey: [name],
      queryFn: fetch,
      retry: retryTerminalRead,
    })
    return { fetch, query }
  }
  const catalog = observe("catalog", initial.catalog)
  const workspaces = observe("workspaces", initial.workspaces)
  const snapshot = observe("snapshot", initial.snapshot)
  const caseDetail = observe("caseDetail", initial.caseDetail)
  const load = () =>
    Promise.all(
      [catalog, workspaces, snapshot, caseDetail].map(({ query }) =>
        query.refetch()
      )
    )
  let denials = {}
  const read = () => {
    const state = getTerminalReadState(
      {
        catalog: catalog.query.getCurrentResult(),
        workspaces: workspaces.query.getCurrentResult(),
        snapshot: snapshot.query.getCurrentResult(),
        caseDetail: caseDetail.query.getCurrentResult(),
      },
      denials
    )
    denials = state.denials
    return state
  }
  return { client, catalog, workspaces, snapshot, caseDetail, load, read }
}

describe("Terminal and companion canvas reads", () => {
  it.each(["catalog", "workspaces", "snapshot"] as const)(
    "retries a first-load %s 5xx and gets populated data",
    async (name) => {
      const f = fixture()
      f[name].fetch
        .mockRejectedValueOnce(httpError(503))
        .mockRejectedValueOnce(httpError(503))
      await f.load()

      expect(f.read()).toMatchObject({
        blockingFailure: true,
        caseDenied: false,
      })
      expect(f[name].query.getCurrentResult().data).toBeUndefined()
      f.read().retry()

      await vi.waitFor(() =>
        expect(f.read()).toMatchObject({
          blockingFailure: false,
          hasFailure: false,
        })
      )
      expect(f[name].query.getCurrentResult().data).toEqual(initial[name])
      for (const other of [
        "catalog",
        "workspaces",
        "snapshot",
        "caseDetail",
      ] as const) {
        expect(f[other].fetch).toHaveBeenCalledTimes(other === name ? 3 : 1)
      }
    }
  )

  it("accepts a successful empty layout list", async () => {
    const f = fixture()
    f.workspaces.fetch.mockResolvedValue([])
    await f.load()

    expect(f.read()).toMatchObject({
      blockingFailure: false,
      hasFailure: false,
      caseDenied: false,
    })
    expect(f.workspaces.query.getCurrentResult().data).toEqual([])
  })

  it("keeps loaded data during simultaneous polling failures and retries both reads", async () => {
    const f = fixture()
    await f.load()
    f.workspaces.fetch
      .mockRejectedValueOnce(httpError(500))
      .mockRejectedValueOnce(httpError(500))
    f.snapshot.fetch
      .mockRejectedValueOnce(new TypeError("Network unavailable"))
      .mockRejectedValueOnce(new TypeError("Network unavailable"))
    await Promise.all([
      f.workspaces.query.refetch(),
      f.snapshot.query.refetch(),
    ])

    expect(f.read()).toMatchObject({
      blockingFailure: false,
      hasFailure: true,
      caseDenied: false,
    })
    expect(f.workspaces.query.getCurrentResult().data).toEqual(
      initial.workspaces
    )
    expect(f.snapshot.query.getCurrentResult().data).toEqual(initial.snapshot)

    const updated = { case: { caseName: "Updated synthetic case" } }
    f.snapshot.fetch.mockResolvedValue(updated)
    f.read().retry()
    await vi.waitFor(() =>
      expect(f.read()).toMatchObject({ hasFailure: false, caseDenied: false })
    )
    expect(f.snapshot.query.getCurrentResult().data).toEqual(updated)
    expect(f.workspaces.fetch).toHaveBeenCalledTimes(4)
    expect(f.catalog.fetch).toHaveBeenCalledTimes(1)
  })

  it.each([
    ["catalog", 401],
    ["catalog", 403],
    ["workspaces", 403],
    ["workspaces", 404],
    ["snapshot", 403],
    ["snapshot", 404],
    ["caseDetail", 404],
  ] as const)(
    "blocks cached case data when %s returns %s after a successful load",
    async (name, status) => {
      const f = fixture()
      await f.load()
      f[name].fetch.mockRejectedValueOnce(httpError(status))
      await f[name].query.refetch()

      expect(f[name].fetch).toHaveBeenCalledTimes(2)
      expect(f[name].query.getCurrentResult().data).toEqual(initial[name])
      expect(f.read().caseDenied).toBe(true)

      f[name].fetch
        .mockRejectedValueOnce(httpError(503))
        .mockRejectedValueOnce(httpError(503))
      await f[name].query.refetch()
      expect(f.read().caseDenied).toBe(true)

      await f[name].query.refetch()
      expect(f.read().caseDenied).toBe(false)
    }
  )

  it("uses the access state for a first-load 404 even while the other reads are pending", async () => {
    const f = fixture()
    f.workspaces.fetch.mockRejectedValueOnce(httpError(404))
    await f.workspaces.query.refetch()

    expect(f.read().caseDenied).toBe(true)
    expect(f.workspaces.fetch).toHaveBeenCalledTimes(1)
  })

  it("keeps the case hidden when a late mutation patches a denied snapshot", async () => {
    const f = fixture()
    await f.load()
    f.snapshot.fetch.mockRejectedValueOnce(httpError(403))
    await f.snapshot.query.refetch()
    expect(f.read().caseDenied).toBe(true)

    const updated = { case: { caseName: "Cache update from an earlier mutation" } }
    const previousUpdatedAt = f.snapshot.query.getCurrentResult().dataUpdatedAt
    f.client.setQueryData(["snapshot"], updated, { updatedAt: previousUpdatedAt + 1 })
    f.snapshot.query.updateResult()
    expect(f.snapshot.query.getCurrentResult()).toMatchObject({ data: updated, error: null })
    expect(f.read().caseDenied).toBe(true)
  })
})
