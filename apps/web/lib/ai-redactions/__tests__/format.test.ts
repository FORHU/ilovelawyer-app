import { describe, expect, it } from "vitest"
import { formatRedactionCounts, redactionTotal } from "../format"

const label = (type: string, count: number) => `${count} ${type}`

describe("formatRedactionCounts", () => {
  it("lists only the kinds that were hidden, in a fixed order", () => {
    expect(formatRedactionCounts({ SSS: 1, TIN: 2, PHILSYS: 0 }, label)).toBe("2 TIN, 1 SSS")
  })

  it("is null when nothing was hidden", () => {
    expect(formatRedactionCounts({}, label)).toBeNull()
    expect(formatRedactionCounts(undefined, label)).toBeNull()
  })

  it("adds up every kind", () => {
    expect(redactionTotal({ TIN: 2, SSS: 1 })).toBe(3)
    expect(redactionTotal(null)).toBe(0)
  })
})
