import { describe, expect, it } from "vitest"
import i18n from "@/lib/i18n/i18n"
import { addTags } from "@/lib/tag-list"
import { keepWords } from "@/lib/forms/field-rules"
import { LANGUAGES_MAX, LANGUAGE_MAX_LENGTH } from "@/lib/client-requests/profile-form"
import { openLanguageSuggestions, SUGGESTED_LANGUAGES, type SuggestedLanguage } from "@/lib/client-requests/suggested-languages"

const open = (country: "UK" | "PH" | "KR", added: string[], app = "en") =>
  openLanguageSuggestions(country, added, LANGUAGES_MAX, (language: SuggestedLanguage, lng) =>
    i18n.t(`clientRequests.languageNames.${language}`, { ns: "profile", lng: lng ?? app }),
  )

describe("suggested languages in the Lawyer Application (#1210)", () => {
  it("offers each country its own three, in the app's language", () => {
    expect(open("PH", [])).toEqual(["English", "Filipino", "Ilocano"])
    expect(open("UK", [])).toEqual(["English", "Welsh", "Scottish Gaelic"])
    expect(open("KR", [])).toEqual(["Korean", "English", "Chinese"])
    expect(open("KR", [], "ko")).toEqual(["한국어", "영어", "중국어"])
  })

  it("leaves out what the lawyer has, and offers it again once removed", () => {
    expect(open("PH", ["english", "Cebuano"])).toEqual(["Filipino", "Ilocano"])
    expect(open("PH", ["Cebuano"])).toEqual(["English", "Filipino", "Ilocano"])
    expect(open("PH", ["English", "Filipino", "Ilocano"])).toEqual([])
  })

  it("doesn't offer a language that was added under its name in the other language", () => {
    expect(open("KR", ["English"], "ko")).toEqual(["한국어", "중국어"])
    expect(open("KR", ["영어", "한국어"], "en")).toEqual(["Chinese"])
  })

  it("offers nothing to a full list", () => {
    const full = Array.from({ length: LANGUAGES_MAX }, (_, i) => `Language ${"abcdefghij"[i]}`)
    expect(open("UK", full)).toEqual([])
    expect(open("UK", full.slice(1))).toHaveLength(3)
  })

  it("has names the list takes as they are", () => {
    for (const language of Object.values(SUGGESTED_LANGUAGES).flat())
      for (const lng of ["en", "ko"]) {
        const name = i18n.t(`clientRequests.languageNames.${language}`, { ns: "profile", lng })
        expect(name).not.toContain("languageNames")
        expect(keepWords(name)).toBe(name)
        expect(addTags([], name, { max: LANGUAGES_MAX, maxLength: LANGUAGE_MAX_LENGTH })).toEqual([name])
      }
  })
})
