// @vitest-environment jsdom
import { createElement, act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { useScrolledPast } from "@/hooks/use-scrolled-past"
import {
  FakeIntersectionObserver,
  installFakeIntersectionObserver,
  latestObserver,
} from "./fake-intersection-observer"

// React logs "not configured to support act" without this.
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function Probe({ el }: { el: HTMLElement | null }) {
  return createElement("span", { "data-past": String(useScrolledPast(el, 112)) })
}

describe("useScrolledPast", () => {
  let container: HTMLDivElement
  let root: Root
  let el: HTMLElement

  const render = (target: HTMLElement | null) => act(() => root.render(createElement(Probe, { el: target })))
  const past = () => container.querySelector("span")!.getAttribute("data-past")
  const fire = (isIntersecting: boolean, bottom: number) => act(() => latestObserver().fire(isIntersecting, bottom))

  beforeEach(() => {
    installFakeIntersectionObserver()
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    el = document.createElement("header")
    document.body.appendChild(el)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    el.remove()
    vi.unstubAllGlobals()
  })

  it("returns false and observes nothing for a null element", () => {
    render(null)
    expect(past()).toBe("false")
    expect(FakeIntersectionObserver.instances).toHaveLength(0)
  })

  it("observes the element with the offset as a negative top root margin", () => {
    render(el)
    expect(latestObserver().observed[0]).toBe(el)
    expect(latestObserver().options.rootMargin).toBe("-112px 0px 0px 0px")
  })

  it("is false until the element has scrolled past the offset", () => {
    render(el)
    expect(past()).toBe("false")
  })

  it("turns true when the element's bottom is at or above the offset", () => {
    render(el)
    fire(false, 112)
    expect(past()).toBe("true")
    fire(false, 40)
    expect(past()).toBe("true")
  })

  it("stays false for an element out of view below the viewport", () => {
    render(el)
    fire(false, 2000)
    expect(past()).toBe("false")
  })

  it("turns false again when the element comes back into view", () => {
    render(el)
    fire(false, 40)
    expect(past()).toBe("true")
    fire(true, 300)
    expect(past()).toBe("false")
  })

  it("disconnects on unmount", () => {
    render(el)
    const observer = latestObserver()
    act(() => root.unmount())
    expect(observer.disconnected).toBe(true)
    root = createRoot(container) // afterEach unmounts again
  })
})
