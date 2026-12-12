"use client";

import gsap from "gsap";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import { ScrollSmoother } from "gsap/ScrollSmoother";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollToPlugin, ScrollTrigger);

// Clears the fixed header before the target's own top edge.
const HEADER_OFFSET = 80;

/** The navbar's "Resources" link. */
export const FOOTER_HASH = "#footer";

/** Eased scroll-to for the navbar's anchor links and the hero's scroll-cue arrow (handoff's
 * "animate scroll position" demo). When a ScrollSmoother instance is active, scrolling must
 * go through its own `.scrollTo()` — plain `gsap.to(window, {scrollTo})` doesn't coordinate
 * with ScrollSmoother's virtualized scroll position. `ScrollSmoother.get()` is a static
 * lookup, so this works from components (like the navbar) that render outside the
 * ScrollSmoother wrapper. */
export function smoothScrollToHash(hash: string) {
  const target = document.querySelector<HTMLElement>(hash);
  if (!target) return;

  const toEnd = hash === FOOTER_HASH && target.closest("#footer-reveal-portal-target") !== null;
  const animate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const smoother = ScrollSmoother.get();

  if (smoother) {
    if (toEnd) smoother.scrollTo(ScrollTrigger.maxScroll(window), animate);
    else smoother.scrollTo(target, animate, `top ${HEADER_OFFSET}px`);
    return;
  }

  gsap.to(window, {
    duration: animate ? 1 : 0,
    scrollTo: toEnd ? { y: "max" } : { y: target, offsetY: HEADER_OFFSET },
    ease: "power2.inOut",
  });
}

export function revealFooterFocus(target: HTMLElement, fixed: boolean) {
  const smoother = ScrollSmoother.get();
  const smoothing = smoother && smoother.smooth() > 0;
  const maxScroll = ScrollTrigger.maxScroll(window);
  let top = maxScroll;

  if (!fixed) {
    const bounds = target.getBoundingClientRect();
    const current = smoothing ? smoother.scrollTop() : window.scrollY;
    const visible = bounds.top >= HEADER_OFFSET && bounds.bottom <= window.innerHeight;
    top = visible ? current : current + bounds.top - (window.innerHeight - bounds.height) / 2;
    top = Math.min(maxScroll, Math.max(0, top));
  }

  // Set both positions synchronously so keyboard focus isn't covered during the scroll.
  if (smoothing) smoother.scrollTo(top, false);
  window.scrollTo({ top, behavior: "instant" });
}
