import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { AiRedactionNote } from "../ai-redaction-note"

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      key === "aiRedactions.hiddenLine" ? `Hidden: ${options?.list}` : `${options?.count} ${key.split(".").pop()}`,
  }),
}))

describe("AiRedactionNote", () => {
  it("lists what was hidden from the turn", () => {
    const html = renderToStaticMarkup(createElement(AiRedactionNote, { counts: { TIN: 2, SSS: 1 } }))
    expect(html).toContain("Hidden: 2 TIN, 1 SSS")
  })

  it("renders nothing when nothing was hidden", () => {
    expect(renderToStaticMarkup(createElement(AiRedactionNote, { counts: {} }))).toBe("")
    expect(renderToStaticMarkup(createElement(AiRedactionNote, { counts: undefined }))).toBe("")
  })
})
