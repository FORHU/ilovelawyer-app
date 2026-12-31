import { afterEach, describe, expect, it } from "vitest"
import i18n from "@/lib/i18n/i18n"
import { formatRelativeTime } from "../format"

const now = Date.parse("2026-12-31T12:00:00.000Z")

describe("formatRelativeTime", () => {
  afterEach(() => i18n.changeLanguage("en"))

  it("says how long ago in Korean on a Korean page", async () => {
    await i18n.changeLanguage("ko")
    expect(formatRelativeTime("2026-12-31T11:59:30.000Z", now)).toBe("방금 전")
    expect(formatRelativeTime("2026-12-31T11:55:00.000Z", now)).toBe("5분 전")
    expect(formatRelativeTime("2026-12-31T10:00:00.000Z", now)).toBe("2시간 전")
    expect(formatRelativeTime("2026-12-28T12:00:00.000Z", now)).toBe("3일 전")
  })

  it("stays in English on an English page", async () => {
    await i18n.changeLanguage("en")
    expect(formatRelativeTime("2026-12-31T11:59:30.000Z", now)).toBe("Just now")
    expect(formatRelativeTime("2026-12-28T12:00:00.000Z", now)).toMatch(/^3 ?d(ays)? ago$/)
  })
})
