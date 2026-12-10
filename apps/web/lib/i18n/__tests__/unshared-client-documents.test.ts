import { describe, expect, it } from "vitest"
import i18n from "../i18n"

// Studio Documents' note for the client's files that couldn't be read (FORHU/ilovelawyer-client#316).
describe("unshared client documents note", () => {
  it.each(["en", "ko", "tl"])("resolves singular and plural from the %s catalog", (lng) => {
    for (const count of [1, 2]) {
      const result = i18n.t("workspace.unsharedClientDocuments", { lng, ns: "case-portfolio", count, returnDetails: true })
      expect(result.usedLng).toBe(lng)
      expect(result.res).toContain(String(count))
      expect(result.res).not.toContain("workspace.")
    }
  })

  it("agrees the verb with the count in English", () => {
    const t = (count: number) => i18n.t("workspace.unsharedClientDocuments", { lng: "en", ns: "case-portfolio", count })
    expect(t(1)).toBe("1 of the client’s files couldn’t be read and wasn’t shared.")
    expect(t(2)).toBe("2 of the client’s files couldn’t be read and weren’t shared.")
  })

  it("has Korean copy", () => {
    expect(i18n.t("workspace.unsharedClientDocuments", { lng: "ko", ns: "case-portfolio", count: 2 }))
      .toBe("의뢰인 파일 2개를 읽을 수 없어 공유되지 않았습니다.")
  })
})
