type TerminalRead = {
  data: unknown
  dataUpdatedAt: number
  error: unknown
  failureCount: number
  fetchStatus: "fetching" | "paused" | "idle"
  refetch: (options: { cancelRefetch: boolean }) => Promise<unknown>
}

type CaseDenials = Partial<Record<string, number>>

function statusOf(error: unknown) {
  return (error as { status?: number } | null)?.status
}

export function retryTerminalRead(failureCount: number, error: Error) {
  const status = statusOf(error)
  return status !== 401 && status !== 403 && status !== 404 && failureCount < 1
}

export function getTerminalReadState(
  reads: {
    catalog: TerminalRead
    workspaces: TerminalRead
    snapshot: TerminalRead
    caseDetail: TerminalRead
  },
  previousDenials: CaseDenials
) {
  let denials = previousDenials
  for (const [key, read] of Object.entries(reads)) {
    const status = statusOf(read.error)
    const previous = previousDenials[key]
    if (
      status === 401 ||
      status === 403 ||
      (status === 404 && key !== "catalog")
    ) {
      if (previous !== read.dataUpdatedAt) {
        denials = { ...denials, [key]: read.dataUpdatedAt }
      }
    } else if (
      previous !== undefined &&
      !read.error &&
      read.failureCount === 0 &&
      read.fetchStatus === "idle" &&
      read.data !== undefined &&
      read.dataUpdatedAt > previous
    ) {
      // A late mutation can patch cached data, but only a successful fetch resets its failure count.
      denials = { ...denials }
      delete denials[key]
    }
  }

  const required = [reads.catalog, reads.workspaces, reads.snapshot]
  const failed = required.filter((read) => read.error)

  return {
    denials,
    caseDenied: Object.keys(denials).length > 0,
    blockingFailure: failed.some((read) => read.data === undefined),
    hasFailure: failed.length > 0,
    retrying: failed.length > 0 && failed.every((read) => read.fetchStatus === "fetching"),
    retry: () => {
      for (const read of failed) void read.refetch({ cancelRefetch: false })
    },
  }
}
