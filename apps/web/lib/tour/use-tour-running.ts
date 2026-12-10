"use client"

import { useEffect } from "react"
import { useTourStore } from "@/lib/store/tour.store"

/** Marks a tour as on screen for as long as the calling component is mounted (or `running` is
 * true), so floating UI steps aside and toasts wait — see `tourActive` in the tour store. */
export function useTourRunning(running = true) {
  useEffect(() => {
    if (!running) return
    const { beginTour, endTour } = useTourStore.getState()
    beginTour()
    return endTour
  }, [running])
}
