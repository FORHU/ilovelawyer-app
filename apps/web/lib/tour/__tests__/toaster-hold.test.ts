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

  it("respects updates and dismissals by the original ID during and after a hold", async () => {
    render(true)
    act(() => {
      toast.error("First failure", { id: "upload", duration: Infinity })
      toast.info("Pending invitation", { id: "invite", duration: Infinity })
    })
    await flush()
    act(() => {
      toast.dismiss("invite")
      toast.success("Upload recovered", { id: "upload", duration: Infinity })
    })
    await flush()
    render(false)
    await flush()
    expect(shown()).toEqual(["Upload recovered"])
    act(() => void toast.dismiss("upload"))
    await flush()
    expect(shown()).toEqual([])
  })

  it("releases the latest consultation error and action for the same ID", async () => {
    const oldAction = vi.fn()
    const latestAction = vi.fn()
    render(true)
    const id = "consultation-gone"
    act(() => void toast.error("Consultation unavailable", { id, action: { label: "Retry", onClick: oldAction } }))
    await flush()
    act(() => void toast.error("Consultation not found", { id, action: { label: "Go back", onClick: latestAction } }))
    await flush()
    expect(shown()).toEqual([])
    render(false)
    await flush()
    expect(shown()).toEqual(["Consultation not foundGo back"])
    act(() => container.querySelector<HTMLButtonElement>("[data-action]")!.click())
    expect(latestAction).toHaveBeenCalledOnce()
    expect(oldAction).not.toHaveBeenCalled()
  })

  it("applies the queue policy to a burst and a closing toast in the same turn", async () => {
    render(true)
    act(() => {
      toast.info("Oldest")
      toast.info("Still relevant")
      toast.error("Upload failed")
      toast.error("Upload failed")
      toast.loading("Uploading")
      toast("Tour complete")
      root.render(createElement(Toaster, { hold: false }))
    })
    await flush()
    // Sonner renders newest first.
    expect(shown()).toEqual(["Tour complete", "Upload failed", "Still relevant"])
  })

  it("lets a held loading toast resolve to an error and expire after release", async () => {
    render(true)
    act(() => void toast.loading("Uploading", { id: "file" }))
    await flush()
    act(() => void toast.error("Upload failed", { id: "file", duration: 1000 }))
    await flush()
    await act(async () => void (await vi.advanceTimersByTimeAsync(5000)))
    render(false)
    await flush()
    expect(shown()).toEqual(["Upload failed"])
    await act(async () => void (await vi.advanceTimersByTimeAsync(5000)))
    expect(shown()).toEqual([])
    render(true)
    render(false)
    await flush()
    expect(shown()).toEqual([])
  })
})
