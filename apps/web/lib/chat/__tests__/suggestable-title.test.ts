import { describe, it, expect } from "vitest"
import { isSuggestableTitle, isTitleInLanguage } from "../suggestable-title"

describe("isSuggestableTitle", () => {
  it("accepts Legal Area: Issue titles", () => {
    expect(isSuggestableTitle("Health Law: Abortion Regulations in the UK")).toBe(true)
    expect(isSuggestableTitle("UK Law: General Overview")).toBe(true)
  })

  it("rejects upstream error text saved as a title", () => {
    expect(isSuggestableTitle("[Error] Error code: 429 - {'error': {'message': 'You have no")).toBe(false)
    expect(isSuggestableTitle("Error: something failed")).toBe(false)
  })

  it("rejects off-format, non-legal titles", () => {
    expect(isSuggestableTitle("Rene bituin ng mindanao")).toBe(false)
    expect(isSuggestableTitle("hello")).toBe(false)
    expect(isSuggestableTitle("")).toBe(false)
  })
})

describe("isTitleInLanguage", () => {
  // The chip from the bug: a Korean title left among English ones after a switch (#1185).
  const korean = "형사법: 대한민국 대 한지우 사건 증거자료 검토"
  const english = "Health Law: Abortion Regulations in the UK"

  it("keeps a Korean title only while the app is in Korean", () => {
    expect(isTitleInLanguage(korean, "ko")).toBe(true)
    expect(isTitleInLanguage(korean, "ko-KR")).toBe(true)
    expect(isTitleInLanguage(korean, "en")).toBe(false)
  })

  it("keeps a title in the Latin alphabet only while the app is not in Korean", () => {
    expect(isTitleInLanguage(english, "en")).toBe(true)
    expect(isTitleInLanguage(english, "tl")).toBe(true)
    expect(isTitleInLanguage(english, "ko")).toBe(false)
  })

  it("counts a title with any Hangul in it as the Korean one", () => {
    expect(isTitleInLanguage("형사법: Evidence review", "en")).toBe(false)
    expect(isTitleInLanguage("형사법: Evidence review", "ko")).toBe(true)
  })

  it("treats an unset language as not Korean, like i18n's own fallback", () => {
    expect(isTitleInLanguage(english, undefined)).toBe(true)
    expect(isTitleInLanguage(korean, undefined)).toBe(false)
  })
})
