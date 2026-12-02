import { describe, it, expect } from "vitest"
import { previewErrorKey } from "../preview-error"

describe("previewErrorKey", () => {
  it("maps each enumerated startPreview failure to its own key", () => {
    expect(previewErrorKey("INVITE_NOT_FOUND")).toBe("invitePreview.notFound")
    expect(previewErrorKey("CASE_NOT_FOUND")).toBe("invitePreview.notFound")
    expect(previewErrorKey("INVITE_ALREADY_USED")).toBe("invitePreview.unavailable")
    expect(previewErrorKey("INVITE_EXPIRED")).toBe("invitePreview.unavailable")
    expect(previewErrorKey("INVITE_REVOKED")).toBe("invitePreview.unavailable")
    expect(previewErrorKey("INVITE_EMAIL_MISMATCH")).toBe("invitePreview.emailMismatch")
  })

  it("falls back to the generic unavailable message for an unrecognized or missing code", () => {
    expect(previewErrorKey("SOMETHING_NEW")).toBe("invitePreview.unavailable")
    expect(previewErrorKey(undefined)).toBe("invitePreview.unavailable")
  })
})
