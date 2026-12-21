import { create } from "zustand"

/** A request for the Terminal's Chat pane to open a consultation at one of its prompts. Something
 * outside the pane asks (the History modal's "via chat" link on an edit applied from the chat). The
 * pane may not be mounted yet: the Terminal adds it when it was hidden, and it picks the request up
 * when it mounts. */
export interface ChatFocusRequest {
  caseId: string
  consultationId: string
  /** The user prompt to land on. */
  messageId: string
}

interface ChatFocusState {
  request: ChatFocusRequest | null
  focus: (request: ChatFocusRequest) => void
  clear: () => void
}

export const useChatFocusStore = create<ChatFocusState>((set) => ({
  request: null,
  focus: (request) => set({ request }),
  clear: () => set({ request: null }),
}))

/** Which of the transcript's prompts `messageId` is, counted from 0 the way ConsultationChat's
 * scrollToPromptNumber counts them; null when it isn't one. */
export function promptNumberOf(
  messages: readonly { id?: string; role: string }[],
  messageId: string
): number | null {
  let seen = -1
  for (const m of messages) {
    if (m.role !== "user") continue
    seen++
    if (m.id === messageId) return seen
  }
  return null
}
