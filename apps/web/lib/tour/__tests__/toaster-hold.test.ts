// @vitest-environment jsdom
import { act, createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { Toaster } from "@workspace/ui/components/sonner"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe("Toaster hold (toasts during a tour)", () => {
  let container: HTMLDivElement
  let root: Root

  const render = (hold: boolean) => act(() => root.render(createElement(Toaster, { hold })))
  // What a person would see: toasts not on their way out, in a toaster that isn't hidden. (jsdom
  // never finishes sonner's exit animation, so a dismissed toast's element lingers, marked removed.)
  const shown = () =>
    [...document.querySelectorAll<HTMLElement>("[data-sonner-toast]:not([data-removed='true'])")]
      .filter((el) => (el.closest("[data-sonner-toaster]") as HTMLElement | null)?.style.display !== "none")
      .map((el) => el.textContent ?? "")
  const flush = () => act(async () => void (await vi.advanceTimersByTimeAsync(400)))

  beforeEach(() => {
    vi.useFakeTimers()
    // jsdom has no matchMedia; the Toaster asks it which side of the screen to sit on.
    window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as typeof window.matchMedia
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    toast.dismiss()
    vi.useRealTimers()
  })

  it("shows a toast straight away when no tour is on screen", async () => {
    render(false)
    act(() => void toast.error("Upload failed"))
    await flush()
    expect(shown().join()).toContain("Upload failed")
  })

  it("keeps a toast off the screen during a tour and shows it, once, after", async () => {
    render(true)
    act(() => void toast.error("Upload failed"))
    await flush()
    expect(shown()).toEqual([])

    // Even long after its own timer would have run out.
    await act(async () => void (await vi.advanceTimersByTimeAsync(10_000)))
    render(false)
    await flush()
    expect(shown().filter((t) => t.includes("Upload failed"))).toHaveLength(1)
  })

  it("holds the tour's own closing toast and shows it when the tour ends", async () => {
    render(true)
    act(() => void toast("You skipped the tour"))
    await flush()
    expect(shown()).toEqual([])
    render(false)
    await flush()
    expect(shown().join()).toContain("You skipped the tour")
  })
})
