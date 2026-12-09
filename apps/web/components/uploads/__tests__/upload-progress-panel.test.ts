// @vitest-environment jsdom
import { createElement, act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { UploadProgressPanel } from "@/components/uploads/upload-progress-panel"
import { useTourStore } from "@/lib/store/tour.store"
import { useUploadsStore } from "@/lib/store/uploads.store"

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
