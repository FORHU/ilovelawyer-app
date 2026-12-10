import { describe, expect, it } from "vitest"
import { appointmentSaveErrorKind, isValidNotifyEmail } from "../validation"

const apiError = (status: number, message: string, code?: string) => Object.assign(new Error(message), { status, code })

describe("isValidNotifyEmail", () => {
  it.each(["", "   ", "name@example.com", " name@example.com ", "a.b+tag@sub.example.co", "josé@exämple.com"])("accepts %j", (value) => {
    expect(isValidNotifyEmail(value)).toBe(true)
  })
  it.each(["mamamamma", "a@b", "a@", "@b.com", "a b@c.com", "a@@b.com", "a@b..com", ".a@b.com", "a.@b.com", "a..b@c.com", "a@-b.com", "a@b-.com"])("rejects %j", (value) => {
    expect(isValidNotifyEmail(value)).toBe(false)
  })
})

describe("appointmentSaveErrorKind", () => {
  it("recognises Joi's clientEmail complaint", () => {
    expect(appointmentSaveErrorKind(apiError(400, '"clientEmail" must be a valid email'))).toBe("invalidEmail")
  })
  it("recognises the snake_case field name too", () => {
    expect(appointmentSaveErrorKind(apiError(400, '"client_email" must be a valid email'))).toBe("invalidEmail")
  })
  it("recognises the API's INVALID_EMAIL code whatever the message says", () => {
    expect(appointmentSaveErrorKind(apiError(400, "anything", "INVALID_EMAIL"))).toBe("invalidEmail")
  })
  it("treats any other 400 as generic", () => {
    expect(appointmentSaveErrorKind(apiError(400, '"title" is not allowed to be empty'))).toBe("generic")
  })
  it("only trusts a 400", () => {
    expect(appointmentSaveErrorKind(apiError(500, '"clientEmail" must be a valid email'))).toBe("generic")
  })
  it.each([new Error("Failed to fetch"), null, "boom"])("treats %j as generic", (err) => {
    expect(appointmentSaveErrorKind(err)).toBe("generic")
  })
})
