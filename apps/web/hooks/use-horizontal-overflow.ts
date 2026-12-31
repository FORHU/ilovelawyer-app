"use client"

import { useCallback, useEffect, useRef, useState, type WheelEvent } from "react"

export const SCROLL_STEP_PX = 240
// A wheel event in line (Firefox's mouse wheel) or page units carries a tiny delta, e.g. 3 lines;
// turn it into pixels so one notch moves the strip about as far as it does in Chrome.
const LINE_HEIGHT_PX = 16

export interface HorizontalOverflow {
  overflowing: boolean
  atStart: boolean
  atEnd: boolean
}

/** Overflow tracking for a sideways-scrolling strip whose scrollbar is hidden (the Terminal's layout
 * tabs, the Focus layout's pane tabs): whether the content overflows and whether it's scrolled to
 * either end, so the caller can show ‹ › buttons only while they're useful and disable the one
 * that has nowhere to go.
 *
 * Attach `ref`, `onScroll` and `onWheel` to the scroller. `contentKey` should change whenever the
 * strip's children change (pass the tabs array), so newly mounted children are observed too:
 * adding a tab changes scrollWidth without resizing the scroller's own box. */
export function useHorizontalOverflow<T extends HTMLElement>(contentKey: unknown) {
  const ref = useRef<T>(null)
  const [state, setState] = useState<HorizontalOverflow>({ overflowing: false, atStart: true, atEnd: true })

  const measure = useCallback(() => {
    const el = ref.current
    if (!el) return
    const next = {
      overflowing: el.scrollWidth > el.clientWidth + 1,
      atStart: el.scrollLeft <= 1,
      atEnd: el.scrollLeft + el.clientWidth >= el.scrollWidth - 1,
    }
    setState((prev) =>
      prev.overflowing === next.overflowing && prev.atStart === next.atStart && prev.atEnd === next.atEnd ? prev : next,
    )
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    for (const child of Array.from(el.children)) observer.observe(child)
    return () => observer.disconnect()
  }, [measure, contentKey])

  const scrollBy = useCallback((direction: -1 | 1) => {
    ref.current?.scrollBy({ left: direction * SCROLL_STEP_PX, behavior: "smooth" })
  }, [])

  // A plain mouse wheel only reports deltaY; map it to horizontal so the strip scrolls without the
  // hidden scrollbar. Trackpad swipes send deltaX and Shift+wheel already scrolls sideways
  // natively (some browsers still report it as deltaY), so both are left to the browser; adding
  // deltaY there too would scroll twice.
  const onWheel = useCallback((e: WheelEvent<T>) => {
    const el = ref.current
    if (!el || e.shiftKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return
    const unit = e.deltaMode === 1 ? LINE_HEIGHT_PX : e.deltaMode === 2 ? el.clientWidth : 1
    el.scrollLeft += e.deltaY * unit
  }, [])

  return { ref, ...state, measure, onScroll: measure, scrollBy, onWheel }
}
