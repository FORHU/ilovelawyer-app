import { describe, it, expect } from "vitest"
import { tenantCountryName } from "../country-name"

describe("tenantCountryName", () => {
  it("names the site's country in the display language", () => {
    expect(tenantCountryName("KR", "ko")).toBe("대한민국")
    expect(tenantCountryName("KR", "en")).toBe("South Korea")
    expect(tenantCountryName("UK", "en")).toBe("United Kingdom")
  })
})
