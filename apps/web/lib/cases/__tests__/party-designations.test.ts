import i18next from "i18next"
import { describe, expect, it } from "vitest"
import en from "@/locales/en/create-case.json"
import ko from "@/locales/ko/create-case.json"
import { PARTY_DESIGNATION_OPTIONS, partyDesignationLabelKey } from "../party-designations"

// The labels each site shows for the one stored value: UK's own terms through i18next's `_UK`
// context, PH the plain key, KR its Korean one (the same lookup usePartyDesignationLabel makes).
describe("party designation labels", () => {
  const t = i18next.createInstance()
  t.init({ lng: "en", resources: { en: { "create-case": en }, ko: { "create-case": ko } }, initImmediate: false })
  const label = (value: string, lng: string, context?: "UK" | "KR") =>
    t.t(partyDesignationLabelKey(value)!, { ns: "create-case", lng, context })

  it("says Claimant and Defendant on UK", () => {
    expect(PARTY_DESIGNATION_OPTIONS.map((o) => label(o.value, "en", "UK"))).toEqual([
      "Claimant / Applicant",
      "Defendant / Respondent",
      "Third Party / Intervener",
    ])
  })

  it("keeps Petitioner / Plaintiff on PH", () => {
    expect(label("Petitioner / Plaintiff", "en")).toBe("Petitioner / Plaintiff")
  })

  it("keeps the Korean labels on KR", () => {
    expect(label("Petitioner / Plaintiff", "ko", "KR")).toBe("청구인 / 원고")
  })

  it("has no key for a free-text value, which is then shown as stored", () => {
    expect(partyDesignationLabelKey("Opposing party")).toBeNull()
  })
})
