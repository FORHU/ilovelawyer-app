import { describe, expect, it } from "vitest"
import { contactSubjectKey } from "../contact-topic"
import en from "@/locales/en/landing.json"
import ko from "@/locales/ko/landing.json"
import tl from "@/locales/tl/landing.json"

describe("contactSubjectKey", () => {
  it("names the subject for the demo and pilot topics", () => {
    expect(contactSubjectKey("?topic=demo")).toBe("contact.topic.demo")
    expect(contactSubjectKey("?topic=pilot")).toBe("contact.topic.pilot")
  })

  it("ignores anything else, so a link can't write its own subject", () => {
    for (const search of ["", "?topic=", "?topic=Send+money", "?topic=toString", "?subject=demo"]) {
      expect(contactSubjectKey(search)).toBeNull()
    }
  })

  it("has both subjects in every language", () => {
    for (const { contact } of [en, ko, tl]) {
      expect(contact.topic.demo).toBeTruthy()
      expect(contact.topic.pilot).toBeTruthy()
    }
  })
})
