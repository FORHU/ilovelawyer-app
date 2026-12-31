import { describe, expect, it } from "vitest"
import { stripRelatedQueries } from "../assistant-message"

describe("stripRelatedQueries", () => {
  it("strips a closed related-queries block", () => {
    expect(stripRelatedQueries('Answer.\n\n[RELATED_QUERIES]["a","b"][/RELATED_QUERIES]')).toBe("Answer.")
  })

  it("strips an unclosed block at the end of the reply", () => {
    expect(stripRelatedQueries('Answer.\n\n[RELATED_QUERIES]["a","b"]')).toBe("Answer.")
  })

  it("leaves a reply with no block alone", () => {
    expect(stripRelatedQueries("Answer with [brackets].")).toBe("Answer with [brackets].")
  })
})
