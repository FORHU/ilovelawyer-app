import { describe, it, expect, beforeEach } from "vitest"
import { promptNumberOf, useChatFocusStore } from "../chat-focus.store"

describe("promptNumberOf", () => {
  const transcript = [
    { id: "u1", role: "user" },
    { id: "a1", role: "assistant" },
    { id: "u2", role: "user" },
    { role: "assistant" },
    { id: "u3", role: "user" },
  ]

  it("counts prompts from 0, skipping replies, the way the transcript's scroll does", () => {
    expect(promptNumberOf(transcript, "u1")).toBe(0)
    expect(promptNumberOf(transcript, "u3")).toBe(2)
  })

  it("is null for a reply or a message that isn't on screen", () => {
    expect(promptNumberOf(transcript, "a1")).toBeNull()
    expect(promptNumberOf(transcript, "gone")).toBeNull()
  })
})

describe("chat focus store", () => {
  beforeEach(() => useChatFocusStore.getState().clear())

  it("holds one request until the Chat pane clears it", () => {
    const { focus } = useChatFocusStore.getState()
    focus({ caseId: "case-1", consultationId: "c1", messageId: "u1" })
    focus({ caseId: "case-1", consultationId: "c2", messageId: "u9" })
    expect(useChatFocusStore.getState().request).toEqual({
      caseId: "case-1",
      consultationId: "c2",
      messageId: "u9",
    })
    useChatFocusStore.getState().clear()
    expect(useChatFocusStore.getState().request).toBeNull()
  })
})
