"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useTranslation } from "react-i18next";
import { getTenantCodeConfig, tenantI18nContext } from "@/config/tenant-codes";
import { EASE_EXPO_OUT, LANDING_DURATIONS, LANDING_STAGGERS } from "@/lib/landing/motion-tokens";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { smoothScrollToHash } from "@/lib/landing/smooth-scroll-to";
import type { TenantCode } from "@/lib/tenant-code/resolve-host";

// PH, UK and KR render identical hero markup/motion, differing only in tenant asset paths and
// the i18next context suffix on copy keys — kept as one component (per redesign handoff
// §2 Hero) rather than duplicated across ph/ and uk/, since the kinetic-type animation and
// slide-progression logic below is exactly the kind of thing that drifts out of sync between
// two hand-copied files.

const SLIDE_KEYS = ["slideOne", "slideTwo", "slideThree"] as const;
// How long a still-image slide (a tenant with no hero videos) stays up before the next one.
const IMAGE_SLIDE_MS = 7000;
const FOCUS_RING = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#221f1a]";

const lineVariants = {
  hidden: { y: "110%", opacity: 0 },
  visible: (i: number) => ({
    y: 0,
    opacity: 1,
    transition: {
      y: { duration: LANDING_DURATIONS.heroLineInTransform, ease: EASE_EXPO_OUT, delay: i * LANDING_STAGGERS.heroLineIn },
      opacity: { duration: LANDING_DURATIONS.heroLineInOpacity, delay: i * LANDING_STAGGERS.heroLineIn },
    },
  }),
  exit: (i: number) => ({
    y: "-110%",
    opacity: 0,
    transition: {
      y: { duration: LANDING_DURATIONS.heroLineOutTransform, ease: EASE_EXPO_OUT, delay: i * LANDING_STAGGERS.heroLineOut },
      opacity: { duration: LANDING_DURATIONS.heroLineOutOpacity, delay: i * LANDING_STAGGERS.heroLineOut },
    },
  }),
};

export function HeroSectionBase({ tenantCode }: { tenantCode: TenantCode }) {
  const { t } = useTranslation("landing");
  const tCtx = tenantI18nContext(tenantCode);
  const { t: copy } = useTranslation("landing", { keyPrefix: `casePreparation.${tenantCode}` });
  const reduce = usePrefersReducedMotion();
  const [index, setIndex] = useState(0);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const { heroVideos, heroPosters, heroAlts } = getTenantCodeConfig(tenantCode).landingAssets;
  const hasVideos = !!heroVideos;
  // The hero videos are several MB each, so none downloads while the page itself is loading: the
  // posters show straight away and the active slide's video starts once the page has loaded.
  // With the browser's data saver on they never load, and the slides advance like image slides.
  const [videoMode, setVideoMode] = useState<"waiting" | "play" | "off">("waiting");
  const playVideos = hasVideos && videoMode === "play";

  useEffect(() => {
    if (!hasVideos) return;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const start = () => setVideoMode(connection?.saveData ? "off" : "play");
    if (document.readyState === "complete") {
      const timer = setTimeout(start, 0);
      return () => clearTimeout(timer);
    }
    window.addEventListener("load", start, { once: true });
    return () => window.removeEventListener("load", start);
  }, [hasVideos]);

  // Loads/restarts the active slide's video. With reduced motion on, nothing autoplays, so
  // nothing is downloaded either: the poster is what shows.
  useEffect(() => {
    if (!playVideos || reduce) return;
    const active = videoRefs.current[index];
    if (!active) return;
    videoRefs.current.forEach((v, i) => {
      if (v && i !== index) v.pause();
    });
    if (active.preload !== "auto") active.preload = "auto";
    active.currentTime = 0;
    // The browser may refuse or interrupt autoplay (power saving, a background tab, autoplay
    // policy) — the slide's poster stays up, so that's not an error worth surfacing.
    active.play().catch(() => {});
  }, [index, reduce, playVideos]);

  // Image slides (and video slides with data saver on, showing only their posters) have no
  // "ended" event to advance on, so they move on a timer instead (not at all with reduced motion,
  // where the visitor uses the next button).
  const timedSlides = !hasVideos || videoMode === "off";
  useEffect(() => {
    if (!timedSlides || reduce) return;
    const timer = setTimeout(() => setIndex((i) => (i + 1) % SLIDE_KEYS.length), IMAGE_SLIDE_MS);
    return () => clearTimeout(timer);
  }, [index, timedSlides, reduce]);

  const advance = () => setIndex((i) => (i + 1) % SLIDE_KEYS.length);

  return (
    <section id="hero" className="relative h-[92dvh] min-h-[620px] flex items-end overflow-hidden bg-[#221f1a]">
      {heroVideos
        ? heroVideos.map((src, i) => (
            <motion.div
              key={src}
              className="absolute inset-0"
              animate={{ opacity: index === i ? 1 : 0 }}
              transition={{ duration: reduce ? 0 : LANDING_DURATIONS.heroBgCrossfade, ease: "easeInOut" }}
            >
              <video
                ref={(el) => {
                  videoRefs.current[i] = el;
                }}
                src={src}
                poster={heroPosters[i]}
                muted
                playsInline
                preload="none"
                onEnded={reduce ? undefined : advance}
                className="absolute inset-0 w-full h-full object-cover"
              />
            </motion.div>
          ))
        : heroPosters.map((src, i) => (
            <motion.div
              key={src}
              className="absolute inset-0"
              animate={{ opacity: index === i ? 1 : 0 }}
              transition={{ duration: reduce ? 0 : LANDING_DURATIONS.heroBgCrossfade, ease: "easeInOut" }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- a full-bleed hero still; next/image would add a layout wrapper */}
              <img
                src={src}
                alt={heroAlts?.[i] ?? ""}
                fetchPriority={i === 0 ? "high" : "auto"}
                loading={i === 0 ? "eager" : "lazy"}
                className="absolute inset-0 w-full h-full object-cover"
              />
            </motion.div>
          ))}

      {/* Two scrims (handoff §2): a full-bleed gradient for text legibility, plus a bottom
          fade that melts the hero into the black section below with no visible seam. */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/32 via-black/5 to-black/42" />
      <div className="absolute inset-x-0 bottom-0 h-[180px] bg-gradient-to-t from-[#0b0b0b] to-transparent" />

      <div className="absolute left-6 md:left-16 top-[18%] z-20 max-w-[min(420px,calc(100%-7rem))] text-white">
        <h1 className="text-xl md:text-2xl font-medium leading-tight">{copy("heading")}</h1>
        <p className="mt-1 text-[13px] leading-[1.4] text-white/80">{copy("lede")}</p>
        <a
          href="#case-workflow"
          onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            const hash = event.currentTarget.hash;
            if (window.location.hash !== hash) window.history.pushState(null, "", hash);
            document.getElementById(hash.slice(1))?.focus({ preventScroll: true });
            smoothScrollToHash(hash);
          }}
          className={`mt-3 inline-block rounded-sm text-sm font-semibold underline underline-offset-4 ${FOCUS_RING}`}
        >
          {copy("cta")} <span aria-hidden="true">↓</span>
        </a>
      </div>

      <div className="relative z-10 w-full px-6 pb-16 pt-24">
        <div className="flex flex-col">
          {reduce ? (
            <div className="flex flex-col">
              {(["line1", "line2"] as const).map((lineKey, i) => (
                <p
                  key={lineKey}
                  className={`font-display text-white text-[clamp(72px,13.5vw,200px)] font-light leading-[0.95] tracking-[-0.03em] ${
                    i === 0 ? "text-left" : "text-right"
                  }`}
                >
                  {t(`hero.${SLIDE_KEYS[index]}.${lineKey}`, tCtx)}
                </p>
              ))}
            </div>
          ) : (
            // The line mask's em-based padding must resolve against the headline's own font size (set on
            // the mask too), otherwise it's computed from the 16px body size and clips descenders (g, y).
            <AnimatePresence mode="popLayout">
              <div key={index} className="flex flex-col">
                {(["line1", "line2"] as const).map((lineKey, i) => (
                  <div key={lineKey} className="overflow-hidden pt-[0.2em] pb-[0.6em] -mt-[0.2em] -mb-[0.6em] text-[clamp(72px,13.5vw,200px)]">
                    <motion.p
                      custom={i}
                      initial="hidden"
                      animate="visible"
                      exit="exit"
                      variants={lineVariants}
                      className={`font-display text-white text-[clamp(72px,13.5vw,200px)] font-light leading-[0.95] tracking-[-0.03em] ${
                        i === 0 ? "text-left" : "text-right"
                      }`}
                    >
                      {t(`hero.${SLIDE_KEYS[index]}.${lineKey}`, tCtx)}
                    </motion.p>
                  </div>
                ))}
              </div>
            </AnimatePresence>
          )}

          <AnimatePresence mode="wait">
            <motion.p
              key={index}
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: LANDING_DURATIONS.captionCrossfade }}
              className={`absolute z-10 text-white text-sm leading-[1.35] ${
                index === 1
                  ? "left-[84px] bottom-[26px] w-[380px] max-w-[calc(100%-108px)]"
                  : "right-6 bottom-[calc(64px+clamp(130px,18vw,250px))] w-[380px] max-w-[calc(100%-3rem)] text-right"
              }`}
            >
              {t(`hero.${SLIDE_KEYS[index]}.subtext`, tCtx)}
              <span aria-hidden className="ml-2">→</span>
            </motion.p>
          </AnimatePresence>

        </div>
      </div>

      <button
        type="button"
        aria-label={t("hero.nextSlide")}
        onClick={advance}
        className="absolute right-6 md:right-16 top-[18%] z-10 text-white text-3xl font-thin opacity-90 hover:opacity-60 transition-opacity duration-200 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
      >
        &rsaquo;
      </button>

      <motion.button
        type="button"
        aria-label={t("hero.scrollDown")}
        onClick={() => smoothScrollToHash("#capabilities")}
        className={`absolute left-8 bottom-7 z-10 text-white text-3xl font-thin rounded-full ${FOCUS_RING}`}
        animate={reduce ? {} : { y: [0, -6, 0] }}
        transition={reduce ? {} : { duration: 3.9, repeat: Infinity, ease: "easeInOut" }}
      >
        &darr;
      </motion.button>
    </section>
  );
}
