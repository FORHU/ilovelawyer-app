import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { describe, expect, it, vi } from "vitest"
import { apiFetch } from "@/lib/fetch"
import { clientRequestKeys } from "@/lib/query-keys"
import { useDirectReviewMutation } from "../detail"

vi.mock("@/lib/fetch", () => ({ apiFetch: vi.fn() }))

const detailKey = clientRequestKeys.detail("held")
const state = { mode: "SCOPED_V1", status: "VALID", generationId: "generation-1" }

function mountReview() {
  const client = new QueryClient()
  let review!: ReturnType<typeof useDirectReviewMutation>
  function Probe() {
    review = useDirectReviewMutation("held")
    return null
  }
  renderToStaticMarkup(createElement(QueryClientProvider, { client }, createElement(Probe)))
  client.setQueryData(detailKey, { approvalConsented: true, approvalConsentState: state })
  return { client, review }
}

describe("direct approval transport and recovery", () => {
  it("sends the generation the lawyer checked and exposes the returned owned matter immediately", async () => {
    const { client, review } = mountReview()
    const approved = { status: "ENGAGED", engagement: { lawyerCaseId: "owned" } }
    vi.mocked(apiFetch).mockResolvedValueOnce(approved)
    await review.mutateAsync({ outcome: "approve", expectedGenerationId: state.generationId })
    expect(apiFetch).toHaveBeenLastCalledWith("/api/client-requests/held/approve", {
      method: "POST", body: JSON.stringify({ noConflict: true, expectedGenerationId: state.generationId }),
    })
    expect(client.getQueryData(detailKey)).toEqual(approved)
  })

  it.each([
    ["generation-1", "STALE"],
    ["older-generation", "VALID"],
  ])("refreshes after a 409 for %s and marks only the rejected generation stale", async (generation, status) => {
    const { client, review } = mountReview()
    const stale = Object.assign(new Error(), { status: 409, code: "CONSULTATION_SCOPE_STALE" })
    vi.mocked(apiFetch).mockRejectedValueOnce(stale)
    await expect(review.mutateAsync({ outcome: "approve", expectedGenerationId: generation })).rejects.toBe(stale)
    expect(client.getQueryState(detailKey)?.isInvalidated).toBe(true)
    expect(client.getQueryData(detailKey)).toEqual({
      approvalConsented: status === "VALID", approvalConsentState: { ...state, status },
    })
  })

  it("keeps the existing approval body for requests without scoped consent", async () => {
    const { review } = mountReview()
    vi.mocked(apiFetch).mockResolvedValueOnce({})
    await review.mutateAsync({ outcome: "approve" })
    expect(apiFetch).toHaveBeenLastCalledWith("/api/client-requests/held/approve", {
      method: "POST", body: JSON.stringify({ noConflict: true }),
    })
  })
})
