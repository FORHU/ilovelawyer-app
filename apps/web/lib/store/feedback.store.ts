import { create } from "zustand"
import type { FeedbackCategory } from "@/lib/feedback/rules"

/** What the lawyer has typed into the drawer but not sent. */
export interface FeedbackDraft {
  category: FeedbackCategory | null
  comment: string
}

const EMPTY_DRAFT: FeedbackDraft = { category: null, comment: "" }

/** Open/closed state for the header's Feedback drawer, so the desktop header pill and the mobile
 * menu entry open the exact same drawer (mounted once, in the protected layout). */
interface FeedbackState {
  open: boolean
  setOpen: (open: boolean) => void
  /** Kept while the drawer is closed, so swapping to Ask the guide and back doesn't lose it (#1048).
   * Cleared once it's sent or cancelled. */
  draft: FeedbackDraft
  setDraft: (draft: FeedbackDraft) => void
  clearDraft: () => void
}

export const useFeedbackStore = create<FeedbackState>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
  draft: EMPTY_DRAFT,
  setDraft: (draft) => set({ draft }),
  clearDraft: () => set({ draft: EMPTY_DRAFT }),
}))
