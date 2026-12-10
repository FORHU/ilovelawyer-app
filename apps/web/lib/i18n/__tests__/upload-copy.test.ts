import { describe, expect, it } from "vitest"
import i18n from "../i18n"

// A large upload whose parts went up but couldn't be put together (ilovelawyer-api#845).
describe("upload couldn't be finished copy", () => {
  it.each([
    ["en", "Upload couldn't be finished. Please try again or contact support."],
    ["ko", "업로드를 완료하지 못했습니다. 다시 시도하거나 고객 지원팀에 문의해 주세요."],
    ["tl", "Hindi natapos ang upload. Pakisubukang muli o makipag-ugnayan sa support."],
  ])("has %s copy", (lng, copy) => {
    const result = i18n.t("uploads.couldNotFinish", { lng, ns: "common", returnDetails: true })
    expect(result.usedLng).toBe(lng)
    expect(result.res).toBe(copy)
  })
})
