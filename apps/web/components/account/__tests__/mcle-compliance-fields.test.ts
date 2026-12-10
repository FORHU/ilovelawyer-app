import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { McleComplianceFields } from "../mcle-compliance-fields"
import type { ProfileForm, ProfileFormErrors } from "@/lib/client-requests/profile-form"

vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }))

const render = (errors: ProfileFormErrors = {}) =>
  renderToStaticMarkup(
    createElement(McleComplianceFields, { form: { mclePeriod: "VII", mcleNumber: "0012345" } as ProfileForm, set: () => {}, errors }),
  )
const inputs = (html: string) => html.match(/<input[^>]*>/g) ?? []

describe("MCLE compliance fields", () => {
  it("takes the period first, then a number of up to 10 digits, under one label and hint", () => {
    const html = render()
    const [period, number] = inputs(html)
    expect(inputs(html)).toHaveLength(2)
    expect(period).toContain('aria-label="clientRequests.fields.mclePeriod"')
    expect(period).toContain('maxLength="5"')
    expect(period).toContain('value="VII"')
    expect(number).toContain('aria-label="clientRequests.fields.mcleNumber"')
    expect(number).toContain('maxLength="10"')
    expect(number).toContain('inputMode="numeric"')
    expect(number).toContain('value="0012345"')
    expect(html.indexOf("clientRequests.fields.mcleComplianceNo")).toBeLessThan(html.indexOf("clientRequests.fields.mcleHelp"))
    expect(html.indexOf("clientRequests.fields.mcleHelp")).toBeLessThan(html.indexOf("<input"))
    // Korean wraps between words, not inside them.
    expect(html).toMatch(/<p[^>]*break-keep[^>]*>clientRequests.fields.mcleHelp/)
  })

  it("shows a field's error below the row, in place of the hint, and ties it to that box", () => {
    const html = render({ mcleNumber: "Use digits only, 10 or fewer." })
    const [period, number] = inputs(html)
    expect(html).not.toContain("clientRequests.fields.mcleHelp")
    expect(html.indexOf("Use digits only")).toBeGreaterThan(html.lastIndexOf("<input"))
    expect(number).toContain('aria-invalid="true"')
    expect(period).not.toContain('aria-invalid="true"')
    const errorId = /aria-describedby="([^"]+)"/.exec(number!)![1]
    expect(html).toContain(`id="${errorId}"`)
  })
})
