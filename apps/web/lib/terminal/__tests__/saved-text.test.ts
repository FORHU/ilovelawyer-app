import { describe, expect, it } from "vitest"
import { savedText, withSavedText } from "../saved-text"

describe("edit boxes open the saved text (ilovelawyer-api#963)", () => {
  const finding = { id: "f1", label: "Duty to return the deposit", detail: "The landlord bears the burden", originalText: { label: "보증금 반환 의무", detail: "임대인이 입증 책임을 집니다" } }

  it("gives back the saved text of a translated row", () => {
    expect(savedText(finding, "detail")).toBe("임대인이 입증 책임을 집니다")
    expect(withSavedText(finding)).toMatchObject({ id: "f1", label: "보증금 반환 의무" })
  })

  it("leaves a row that wasn't translated as it is", () => {
    const row = { id: "f2", label: "Lease signed by both parties", detail: null }
    expect(withSavedText(row)).toBe(row)
    expect(savedText(row, "detail")).toBeNull()
  })
})
