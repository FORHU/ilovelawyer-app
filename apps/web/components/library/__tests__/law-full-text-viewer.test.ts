import { describe, expect, it } from "vitest"
import { articleOffset } from "../law-full-text-viewer"

// Shaped like the KR Library's stored statute text (cleanBatchArticles in ilovelawyer-api).
const TEXT = "제1조 목적\n이 법은 ...\n\n제2조 정의\n제2조(정의)\n① ...\n\n제23조 해고 등의 제한\n제23조(해고 등의 제한)\n① 사용자는 ...\n\n제23조의2 다른 조문\n..."

describe("articleOffset", () => {
  it("finds the line where the cited article starts", () => {
    expect(TEXT.slice(articleOffset(TEXT, "제23조")).startsWith("제23조 해고 등의 제한")).toBe(true)
    expect(TEXT.slice(articleOffset(TEXT, "제23조의2")).startsWith("제23조의2 다른 조문")).toBe(true)
    expect(articleOffset(TEXT, "제1조")).toBe(0)
  })

  it("never matches a longer article number, or something that isn't an article", () => {
    expect(TEXT.slice(articleOffset(TEXT, "제2조")).startsWith("제2조 정의")).toBe(true)
    expect(articleOffset(TEXT, "제99조")).toBe(-1)
    expect(articleOffset(TEXT, "49")).toBe(-1)
  })
})
