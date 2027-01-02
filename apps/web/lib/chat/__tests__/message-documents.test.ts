import { describe, expect, it } from "vitest"
import { messageDocumentIds } from "../message-documents"

describe("messageDocumentIds", () => {
  it("sends the ids of every file sent with the message", () => {
    expect(messageDocumentIds([{ id: "a" }, { id: "b" }])).toEqual(["a", "b"])
  })

  it("sends nothing for a message without files", () => {
    expect(messageDocumentIds([])).toBeUndefined()
  })
})
