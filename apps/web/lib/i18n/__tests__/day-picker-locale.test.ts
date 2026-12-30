import { describe, it, expect } from "vitest"
import { dayPickerLocaleFor } from "../day-picker-locale"

describe("dayPickerLocaleFor", () => {
  it("gives the Korean locale, with Korean screen-reader labels, for ko", () => {
    const locale = dayPickerLocaleFor("ko")
    expect(locale?.code).toBe("ko")
    expect(locale?.labels?.labelNext).toBe("다음 달로 이동")
  })

  it("leaves English on the picker's default", () => {
    expect(dayPickerLocaleFor("en")).toBeUndefined()
    expect(dayPickerLocaleFor(undefined)).toBeUndefined()
  })
})
