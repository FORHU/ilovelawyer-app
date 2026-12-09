import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { useTourStore } from "@/lib/store/tour.store"
import { useFeedbackStore } from "@/lib/store/feedback.store"

describe("tour store", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    useTourStore.getState().reset()
  })
  afterEach(() => {
    useTourStore.getState().reset()
    vi.useRealTimers()
  })

  it("swaps Feedback out when the guide opens, and leaves it alone when the guide closes (#1048)", () => {
    useFeedbackStore.getState().setOpen(true)
    useTourStore.getState().setGuideOpen(true)
    expect(useFeedbackStore.getState().open).toBe(false)
    expect(useTourStore.getState().guideOpen).toBe(true)

    useFeedbackStore.getState().setOpen(true)
    useTourStore.getState().setGuideOpen(false)
    expect(useFeedbackStore.getState().open).toBe(true)
    useFeedbackStore.getState().setOpen(false)
  })

  it("keeps an unsent feedback draft through a swap to the guide, until it's cleared (#1048)", () => {
    useFeedbackStore.getState().setOpen(true)
    useFeedbackStore.getState().setDraft({ category: null, comment: "The export button is missing" })
    useTourStore.getState().setGuideOpen(true)
    expect(useFeedbackStore.getState().draft.comment).toBe("The export button is missing")
    useFeedbackStore.getState().clearDraft()
    expect(useFeedbackStore.getState().draft).toEqual({ category: null, comment: "" })
  })

  it("adds the next step as a guide message nobody asked for, streamed in", () => {
    useTourStore.getState().ask("How do I open the Terminal?", { text: "Create a case first." })
    useTourStore.getState().follow({ text: "Your case is ready.", path: [{ key: "createCase", state: "done" }] })
    vi.runAllTimers()
    const messages = useTourStore.getState().messages
    expect(messages.map((m) => m.role)).toEqual(["user", "guide", "guide"])
    expect(messages.at(-1)).toMatchObject({ text: "Your case is ready.", done: true, path: [{ key: "createCase", state: "done" }] })
    // The earlier answer finished rather than being cut off.
    expect(messages[1]).toMatchObject({ done: true, shown: "Create a case first.".length })
  })

  it("keeps the tour flag on until every running tour has ended", () => {
    const { beginTour, endTour } = useTourStore.getState()
    expect(useTourStore.getState().tourActive).toBe(false)
    beginTour()
    beginTour()
    endTour()
    expect(useTourStore.getState().tourActive).toBe(true)
    endTour()
    expect(useTourStore.getState().tourActive).toBe(false)
    // An extra end (a tour unmounting after a reset) can't push the count below zero.
    endTour()
    beginTour()
    expect(useTourStore.getState()).toMatchObject({ tourActive: true, tourCount: 1 })
    endTour()
  })

  it("forgets a waiting next step when the guide starts over or the user signs out", () => {
    const { setPendingGoal, setGuideNudge, clearGuide, reset } = useTourStore.getState()
    setPendingGoal({ answerId: "workspace" })
    setGuideNudge(true)
    clearGuide()
    expect(useTourStore.getState()).toMatchObject({ pendingGoal: null, guideNudge: false })

    setPendingGoal({ answerId: "terminal" })
    reset()
    expect(useTourStore.getState().pendingGoal).toBeNull()
  })
})
