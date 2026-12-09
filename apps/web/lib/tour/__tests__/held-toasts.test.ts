import { describe, expect, it } from "vitest"
import type { ToastT } from "sonner"
import { holdToasts, MAX_HELD_TOASTS } from "@workspace/ui/lib/held-toasts"

const toast = (id: number, extra: Partial<ToastT> = {}): ToastT => ({ id, type: "error", title: `Problem ${id}`, ...extra })

describe("holdToasts", () => {
  it("keeps arrivals in order", () => {
    expect(holdToasts([toast(1)], [toast(2)]).map((t) => t.id)).toEqual([1, 2])
  })

  it("doesn't queue a toast it already holds, or one saying the same thing", () => {
    const queue = holdToasts([], [toast(1)])
    expect(holdToasts(queue, [toast(1)])).toHaveLength(1)
    expect(holdToasts(queue, [toast(2, { title: "Problem 1" })])).toHaveLength(1)
    // Same words, different kind: a different toast.
    expect(holdToasts(queue, [toast(3, { title: "Problem 1", type: "success" })])).toHaveLength(2)
  })

  it("drops loading toasts and ones on their way out", () => {
    expect(holdToasts([], [toast(1, { type: "loading" }), toast(2, { delete: true })])).toEqual([])
  })

  it("keeps only the newest few", () => {
    const burst = Array.from({ length: MAX_HELD_TOASTS + 2 }, (_, i) => toast(i + 1))
    expect(holdToasts([], burst).map((t) => t.id)).toEqual(burst.slice(-MAX_HELD_TOASTS).map((t) => t.id))
  })
})
