// @vitest-environment jsdom
import { createElement, act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { UploadProgressPanel } from "@/components/uploads/upload-progress-panel"
import { useTourStore } from "@/lib/store/tour.store"
import { useUploadsStore } from "@/lib/store/uploads.store"

// The default text with its {{placeholders}} filled, so the time left and counts can be read.
vi.mock("react-i18next", () => {
  const t = (key: string, opts?: Record<string, unknown>) =>
    String(opts?.defaultValue ?? key).replace(/{{(\w+)}}/g, (_, name: string) => String(opts?.[name]))
  return { useTranslation: () => ({ t }) }
})

// React logs "not configured to support act" without this.
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe("UploadProgressPanel during a tour", () => {
  let container: HTMLDivElement
  let root: Root

  const render = () => act(() => root.render(createElement(UploadProgressPanel)))

  beforeEach(() => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    useTourStore.setState({ tourCount: 0, tourActive: false })
    useUploadsStore.setState({ batches: [] })
    // One finished upload: the "Uploads complete" panel from the bug report.
    const file = new File(["x"], "Information.pdf")
    useUploadsStore.getState().start({ id: "b1", label: "Information.pdf", isFolder: false, files: [file], cancel: () => {} })
    useUploadsStore.getState().settle("b1", file, "done")
    useUploadsStore.getState().finish("b1")
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    useTourStore.setState({ tourCount: 0, tourActive: false })
    useUploadsStore.setState({ batches: [] })
  })

  it("shows the finished uploads when no tour is running", () => {
    render()
    expect(container.textContent).toContain("Uploads complete")
  })

  it("steps aside while a tour is on screen, and comes back with the same uploads when it ends", () => {
    render()
    act(() => useTourStore.getState().beginTour())
    expect(container.querySelector("section")).toBeNull()
    expect(container.textContent).not.toContain("Uploads complete")
    // The uploads themselves are untouched.
    expect(useUploadsStore.getState().batches).toHaveLength(1)

    act(() => useTourStore.getState().endTour())
    expect(container.textContent).toContain("Uploads complete")
    expect(container.textContent).toContain("Information.pdf")
  })

  it("stays hidden until the last of two overlapping tours ends", () => {
    render()
    act(() => {
      useTourStore.getState().beginTour()
      useTourStore.getState().beginTour()
    })
    act(() => useTourStore.getState().endTour())
    expect(container.querySelector("section")).toBeNull()
    act(() => useTourStore.getState().endTour())
    expect(container.querySelector("section")).not.toBeNull()
  })
})

describe("UploadProgressPanel while uploading", () => {
  let container: HTMLDivElement
  let root: Root

  const render = () => act(() => root.render(createElement(UploadProgressPanel)))

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    useTourStore.setState({ tourCount: 0, tourActive: false })
    useUploadsStore.setState({ batches: [] })
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    useUploadsStore.setState({ batches: [] })
    vi.useRealTimers()
  })

  it("keeps the bar, bytes and time left when a lower progress arrives (a part retry)", () => {
    const file = new File(["x"], "hearing.mp4")
    Object.defineProperty(file, "size", { value: 100 * 1024 * 1024 })
    useUploadsStore.getState().start({ id: "b1", label: "hearing.mp4", isFolder: false, files: [file], cancel: () => {} })
    vi.setSystemTime(10_000)
    act(() => useUploadsStore.getState().progress("b1", file, 0.5))
    render()
    const bar = () => container.querySelector('[role="progressbar"]')!.getAttribute("aria-valuenow")
    const before = container.textContent
    expect(bar()).toBe("50")
    expect(before).toContain("10 sec left")

    act(() => useUploadsStore.getState().progress("b1", file, 0.3))
    expect(bar()).toBe("50")
    expect(container.textContent).toBe(before)
  })
})
