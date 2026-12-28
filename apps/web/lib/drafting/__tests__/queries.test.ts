import { describe, expect, it } from "vitest"
import en from "@/locales/en/case-portfolio.json"
import tl from "@/locales/tl/case-portfolio.json"
import ko from "@/locales/ko/case-portfolio.json"
import { DRAFTING_AREA_ORDER, filledFields, initialFieldValues, missingRequiredFields, type DraftingTemplate } from "../queries"

const demand: DraftingTemplate = {
  key: "ph-demand-letter",
  area: "lettersAndAffidavits",
  kind: "FORM",
  fields: [
    { name: "sender_name", required: true, caseField: "plaintiffs" },
    { name: "recipient_name", required: true, caseField: "defendants" },
    { name: "amount", required: true },
    { name: "reference_number", required: false },
  ],
}

describe("drafting form values", () => {
  it("prefills the fields the case can fill, from the case", () => {
    expect(initialFieldValues(demand, { plaintiffs: "Juan Dela Cruz", defendants: "Maria Santos", caseTitle: "x", court: "y" })).toEqual({
      sender_name: "Juan Dela Cruz",
      recipient_name: "Maria Santos",
      amount: "",
      reference_number: "",
    })
  })

  it("lists required fields left empty", () => {
    expect(missingRequiredFields(demand, { sender_name: "Juan", recipient_name: " ", amount: "", reference_number: "" })).toEqual(["recipient_name", "amount"])
  })

  it("sends only filled fields, trimmed", () => {
    expect(filledFields({ sender_name: " Juan ", amount: "", reference_number: "  " })).toEqual({ sender_name: "Juan" })
  })
})

// The API's PH templates (ilovelawyer-api constants/drafting-templates.ts): every name the menu shows
// has a string in each language.
const API_TEMPLATE_KEYS = [
  "ph-affidavit-of-loss", "ph-demand-letter", "ph-authorization-letter", "ph-special-power-of-attorney", "ph-promissory-note",
  "ph-lease-contract", "ph-complaint", "ph-answer", "ph-position-paper", "ph-complaint-affidavit", "ph-motion", "ph-motion-for-reconsideration",
]
const API_FIELDS = [
  "affiant_name", "affiant_address", "item_lost", "date_lost", "circumstances", "purpose", "sender_name", "sender_address", "recipient_name",
  "recipient_address", "amount", "reason", "deadline_days", "reference_number", "authorizer_name", "authorizer_address", "authorized_person",
  "authorized_person_address", "valid_until", "specific_documents", "principal_name", "principal_address", "attorney_name", "attorney_address",
  "powers_granted", "duration", "property_details", "borrower_name", "lender_name", "principal_amount", "due_date", "interest_rate",
  "payment_schedule", "collateral", "lessor_name", "lessee_name", "property_address", "monthly_rent", "lease_term", "security_deposit",
  "advance_payment", "utilities_arrangement", "restrictions", "court", "case_title", "case_number", "responding_to", "case_facts", "grounds",
  "relief_sought",
]

describe("drafting strings", () => {
  for (const [lang, file] of [["en", en], ["tl", tl], ["ko", ko]] as const) {
    it(`${lang} names every template, field and area`, () => {
      const d = (file as unknown as { drafting: { templates: Record<string, string>; fields: Record<string, string>; areas: Record<string, string> } }).drafting
      for (const key of API_TEMPLATE_KEYS) expect(d.templates[key], key).toBeTruthy()
      for (const key of API_FIELDS) expect(d.fields[key], key).toBeTruthy()
      for (const key of DRAFTING_AREA_ORDER) expect(d.areas[key], key).toBeTruthy()
    })
  }
})
