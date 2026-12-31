"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { revealFooterFocus } from "@/lib/landing/smooth-scroll-to";

/**
 * ScrollSmoother-safe footer reveal. CSS `position: sticky` and a GSAP ScrollTrigger pin
 * both break inside ScrollSmoother's transformed/overflow:hidden wrapper (confirmed via
 * GSAP's own docs and, the hard way, by shipping the sticky version first). This instead
 * follows the pattern GSAP's own community gives for this exact combination ("Pinning a
 * footer using scroll smoother"): no scroll-linked JS at all for the reveal itself.
 *
 * The footer renders `position: fixed` at the viewport's bottom edge, portaled OUTSIDE the
 * ScrollSmoother wrapper (fixed elements must be, same as the navbar) with a z-index below
 * the page's own opaque sections (see scroll-smoother-provider.tsx's z-10 on #smooth-wrapper).
 * A same-height, empty spacer is left in the normal scroll flow at the footer's natural
 * position, inside the smoothed content — it's the only thing reserving scroll room. Once
 * the page has scrolled past every opaque section, that spacer is all that's left on
 * screen, and the always-present fixed footer shows through underneath it — which reads as
 * the footer rising into view.
 */
export function FooterRevealPortal({ children }: { children: ReactNode }) {
  const footerRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  const [fitsViewport, setFitsViewport] = useState(false);
  const [portalTarget, setPortalTarget] = useState<Element | null>(null);
  const reveal = portalTarget !== null && fitsViewport;

  useEffect(() => {
    setPortalTarget(document.getElementById("footer-reveal-portal-target"));
  }, []);

  useEffect(() => {
    const el = footerRef.current;
    if (!el) return;
    const update = () => {
      const footerHeight = el.getBoundingClientRect().height;
      // A spacer slightly shorter than the footer avoids a seam above the reveal.
      setHeight(Math.max(0, Math.floor(footerHeight) - 1));
      // Let tall footers scroll with the page so their first links remain reachable.
      setFitsViewport(footerHeight <= window.innerHeight);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
    // Moving between the page and the portal replaces the observed DOM node.
  }, [reveal]);

  const footer = (
    <div
      ref={footerRef}
      className={reveal ? "fixed inset-x-0 bottom-0 z-0" : "pointer-events-auto"}
      onFocus={(event) => {
        const target = event.target;
        if (!target.matches(":focus-visible")) return;

        // Let the browser finish its own focus scroll before aligning the smoother.
        requestAnimationFrame(() => {
          if (document.activeElement === target) revealFooterFocus(target, reveal);
        });
      }}
    >
      {children}
    </div>
  );

  if (!reveal) return footer;

  return (
    <>
      {/* The smoother reserves scroll room while the fixed footer sits behind main. */}
      <div id="footer-spacer" aria-hidden style={{ height }} />
      {createPortal(footer, portalTarget)}
    </>
  );
}
