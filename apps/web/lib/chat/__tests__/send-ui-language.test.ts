import { describe, it, expect, beforeEach, vi } from "vitest"

const apiFetch = vi.fn()
vi.mock("@/lib/fetch", () => ({ apiFetch: (...args: unknown[]) => apiFetch(...args), isNotFoundError: () => false }))

import { sendChatMessage } from "../mutations"
import { useLanguageStore } from "@/lib/store/language.store"

describe("sendChatMessage", () => {
  beforeEach(() => {
    apiFetch.mockReset()
    apiFetch.mockResolvedValue({ messageId: "m-1", sessionId: "s-1", replyStatus: "PENDING" })
  })

  it.each(["en", "ko", "tl"] as const)("sends the UI language (%s) so decisions are written in it", async (language) => {
    useLanguageStore.setState({ language })
    await sendChatMessage({ consultationId: "c-1", sessionId: "s-1", message: "Please review the attached document" })
    const body = JSON.parse(apiFetch.mock.calls[0]![1].body as string)
    expect(body.uiLanguage).toBe(language)
    expect(body.message).toBe("Please review the attached document")
  })
})
