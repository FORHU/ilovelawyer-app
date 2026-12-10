// @vitest-environment jsdom
import { createElement, act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { McleComplianceFields } from "../mcle-compliance-fields"
import type { ProfileForm } from "@/lib/client-requests/profile-form"

vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }))

// React logs "not configured to support act" without this.
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe("pasting into the MCLE number box", () => {
  let container: HTMLDivElement
  let root: Root
  const set = vi.fn()

  beforeEach(() => {
    set.mockClear()
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    const form = { mclePeriod: "", mcleNumber: "123" } as ProfileForm
    act(() => root.render(createElement(McleComplianceFields, { form, set, errors: {} })))
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  /** True when the browser's own paste, which maxLength would cut short, was stopped. */
  function paste(text: string) {
    const number = container.querySelector('input[aria-label="clientRequests.fields.mcleNumber"]')!
    const event = new Event("paste", { bubbles: true, cancelable: true })
    Object.defineProperty(event, "clipboardData", { value: { getData: () => text } })
    act(() => void number.dispatchEvent(event))
    return event.defaultPrevented
  }

  it.each(["VII-0012345", "vii – 0012345", "VII 0012345", "VII/0012345", "VII0012345"])("fills both boxes from %s", (text) => {
    expect(paste(text)).toBe(true)
    expect(set.mock.calls).toEqual([[{ mclePeriod: "VII", mcleNumber: "0012345" }]])
  })

  it("keeps every digit of anything else with other characters in it", () => {
    expect(paste("No. 001-234-5678")).toBe(true)
    expect(set.mock.calls).toEqual([[{ mcleNumber: "0012345678" }]])
  })

  it("leaves bare digits to the browser", () => {
    expect(paste("0012345")).toBe(false)
    expect(set).not.toHaveBeenCalled()
  })

  it("changes nothing when there are no digits to paste", () => {
    expect(paste("MCLE")).toBe(true)
    expect(set).not.toHaveBeenCalled()
  })
})
