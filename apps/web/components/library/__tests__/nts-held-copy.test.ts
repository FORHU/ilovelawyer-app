import { describe, expect, it } from "vitest"
import en from "@/locales/en/library.json"
import ko from "@/locales/ko/library.json"
import tl from "@/locales/tl/library.json"

// A KR decision that law.go.kr forwards to the National Tax Service shows this note and button in
// place of the "can't load" lines (laws/[id]/page.tsx, detail.full_text_publisher === "nts").
describe("NTS-held decision copy", () => {
  it.each([
    ["en", en],
    ["ko", ko],
    ["tl", tl],
  ])("has the note and the button label in %s", (_lang, library) => {
    const lawDoc = (library as { lawDoc: Record<string, string> }).lawDoc
    expect(lawDoc.ntsHeldText?.trim()).toBeTruthy()
    expect(lawDoc.openAtNts?.trim()).toBeTruthy()
  })

  it("names the NTS's own site in Korean", () => {
    expect((ko as { lawDoc: Record<string, string> }).lawDoc.openAtNts).toContain("국세법령정보시스템")
  })
})
