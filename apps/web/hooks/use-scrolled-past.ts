"use client"

import { useEffect, useState } from "react"

/** True once `el`'s bottom edge has scrolled up to `offsetPx` from the viewport top or above it
 * (e.g. behind a fixed header of that height), false otherwise, including while `el` is null.
 *
 * Takes the element, not a ref object: the caller's element often mounts late (after a query
 * resolves), and a ref object changing wouldn't re-run the effect. Pass a `useState` callback ref
 * instead. An element out of view *below* the viewport doesn't intersect either, so the
 * `bottom <= offsetPx` check tells "scrolled past" apart from "not reached yet". */
export function useScrolledPast(el: HTMLElement | null, offsetPx: number): boolean {
  const [past, setPast] = useState(false)

  useEffect(() => {
    if (!el) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry) setPast(!entry.isIntersecting && entry.boundingClientRect.bottom <= offsetPx)
      },
      { rootMargin: `-${offsetPx}px 0px 0px 0px`, threshold: 0 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [el, offsetPx])

  // A null element reads as false whatever the last observer said; a new element's observer
  // reports its first entry as soon as it starts observing, which corrects `past` for it.
  return el !== null && past
}
