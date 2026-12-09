import { describe, expect, it } from "vitest"
import { canGoBackInApp } from "../can-go-back"

const origin = "https://ilovelawyer.ph"

describe("canGoBackInApp", () => {
  it("trusts the Navigation API when present", () => {
    expect(canGoBackInApp({ navigationCanGoBack: true, historyLength: 1, referrer: "", origin })).toBe(true)
    expect(canGoBackInApp({ navigationCanGoBack: false, historyLength: 9, referrer: `${origin}/`, origin })).toBe(false)
  })

  it("has nowhere to go in a fresh tab", () => {
    expect(canGoBackInApp({ historyLength: 1, referrer: `${origin}/homepage`, origin })).toBe(false)
  })

  it("goes back when the tab was opened from this site", () => {
    expect(canGoBackInApp({ historyLength: 3, referrer: `${origin}/homepage/profile`, origin })).toBe(true)
  })

  it("does not go back to another site or an unknown referrer", () => {
    expect(canGoBackInApp({ historyLength: 3, referrer: "https://example.com/", origin })).toBe(false)
    expect(canGoBackInApp({ historyLength: 3, referrer: "", origin })).toBe(false)
    expect(canGoBackInApp({ historyLength: 3, referrer: `${origin}.evil.com/`, origin })).toBe(false)
  })
})
