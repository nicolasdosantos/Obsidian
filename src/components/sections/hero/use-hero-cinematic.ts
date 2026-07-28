import { useEffect, useRef, type RefObject } from "react";

import { useIsomorphicLayoutEffect } from "@/hooks/use-isomorphic-layout-effect";
import { onPreloaderDone } from "@/lib/app-events";
import { EASE_PREMIUM, ScrollTrigger, gsap } from "@/lib/gsap";

import { createVideoScrubber, primeFirstFrame } from "./video-scrubber";

/** Pin length as a multiple of viewport height. Longer = slower cinematic. */
const PIN_VH_DESKTOP = 2.1;
const PIN_VH_MOBILE = 1.5;

/**
 * ScrollTrigger's own scrub smoothing. Kept light because the video scrubber
 * adds its own inertia — stacking two heavy smoothers reads as lag.
 */
const SCRUB_SMOOTHING = 0.4;

/** Parallax amounts. Deliberately small; the drama comes from the footage. */
const VIDEO_SCALE_END = 1.05;
const CONTENT_SHIFT_PX = -110;
const SCRIM_OPACITY_END = 0.5;
const SCRIM_OPACITY_START = 1;
const DISSOLVE_OPACITY_START = 0.55;

/** Safety net in case the intro overlay never reports in. */
const INTRO_FALLBACK_MS = 4500;

export interface HeroCinematicOptions {
  sectionRef: RefObject<HTMLElement | null>;
  videoRef: RefObject<HTMLVideoElement | null>;
  frameRef: RefObject<HTMLDivElement | null>;
  scrimRef: RefObject<HTMLDivElement | null>;
  dissolveRef: RefObject<HTMLDivElement | null>;
  contentRef: RefObject<HTMLDivElement | null>;
  cueRef: RefObject<HTMLDivElement | null>;
}

/**
 * Owns every piece of hero motion: the load-in, the pinned scroll sequence, and
 * the video's coupling to scroll position.
 *
 * ## Structure
 *
 * A single `gsap.matchMedia()` block covers reduced-motion, mobile and desktop.
 * GSAP reverts everything it created when the matching conditions change, so
 * resizing across the breakpoint or flipping the OS motion setting rebuilds the
 * sequence cleanly with no stale ScrollTriggers left behind.
 *
 * ## Two timelines, deliberately
 *
 * - **Intro** — time-based, played once the intro overlay clears.
 * - **Sequence** — scroll-based, pinned and scrubbed. It animates only
 *   compositor-friendly properties (transform, opacity), and drives the video
 *   through a proxy object so the footage follows the *smoothed* playhead rather
 *   than raw scroll deltas.
 */
export function useHeroCinematic({
  sectionRef,
  videoRef,
  frameRef,
  scrimRef,
  dissolveRef,
  contentRef,
  cueRef,
}: HeroCinematicOptions) {
  useIsomorphicLayoutEffect(() => {
    const section = sectionRef.current;
    const video = videoRef.current;
    const frame = frameRef.current;
    const scrim = scrimRef.current;
    const dissolve = dissolveRef.current;
    const content = contentRef.current;
    const cue = cueRef.current;
    if (!section || !video || !frame || !scrim || !dissolve || !content) return;

    const fades = gsap.utils.toArray<HTMLElement>("[data-hero-fade]", content);
    const lines = gsap.utils.toArray<HTMLElement>("[data-hero-line]", content);

    const matchMedia = gsap.matchMedia();

    matchMedia.add(
      {
        reduced: "(prefers-reduced-motion: reduce)",
        isDesktop: "(min-width: 768px)",
      },
      (context) => {
        const { reduced, isDesktop } = context.conditions as {
          reduced: boolean;
          isDesktop: boolean;
        };

        if (reduced) {
          // Show the composed hero, statically. The video stays parked on its
          // first frame and no audio is armed.
          gsap.set(frame, { autoAlpha: 1, scale: 1 });
          gsap.set(dissolve, { autoAlpha: 1 });
          gsap.set(scrim, { autoAlpha: SCRIM_OPACITY_START });
          gsap.set([...fades, ...lines], { autoAlpha: 1, y: 0, yPercent: 0 });
          if (cue) gsap.set(cue, { autoAlpha: 0 });
          return;
        }

        // ---------------------------------------------------------------
        // Pre-paint state. Runs inside a layout effect, so the browser never
        // paints the un-animated version first.
        // ---------------------------------------------------------------
        gsap.set(frame, { autoAlpha: 0, scale: 1.08 });
        gsap.set(scrim, { autoAlpha: SCRIM_OPACITY_START });
        gsap.set(dissolve, { autoAlpha: DISSOLVE_OPACITY_START });
        gsap.set(fades, { autoAlpha: 0, y: 18 });
        gsap.set(lines, { yPercent: 112 });
        if (cue) gsap.set(cue, { autoAlpha: 0, y: 8 });

        // ---------------------------------------------------------------
        // Intro
        // ---------------------------------------------------------------
        const intro = gsap.timeline({ paused: true, defaults: { ease: EASE_PREMIUM } });
        intro
          .to(frame, { autoAlpha: 1, scale: 1, duration: 2, ease: "power2.out" }, 0)
          // The eyebrow badge (first fade target) leads; the rest of the column
          // follows the headline so the reading order is never inverted.
          .to(fades[0], { autoAlpha: 1, y: 0, duration: 0.9 }, 0.15)
          .to(lines, { yPercent: 0, duration: 1.2, stagger: 0.11 }, 0.32)
          .to(fades.slice(1), { autoAlpha: 1, y: 0, duration: 1, stagger: 0.09 }, 0.75);
        if (cue) intro.to(cue, { autoAlpha: 1, y: 0, duration: 0.9 }, 1.35);

        const startIntro = () => intro.play();
        const unsubscribe = onPreloaderDone(startIntro);
        const introFallback = window.setTimeout(startIntro, INTRO_FALLBACK_MS);

        // ---------------------------------------------------------------
        // Video priming — guarantees a decoded first frame is on screen before
        // the visitor ever scrolls.
        // ---------------------------------------------------------------
        let scrubbing = false;
        const prime = () => {
          if (!scrubbing) primeFirstFrame(video);
        };
        if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) prime();
        else video.addEventListener("loadeddata", prime, { once: true });

        const scrubber = createVideoScrubber(video, {
          // Once the playhead is under scroll control, priming the first frame
          // would fight it.
          onSequenceStart: () => {
            scrubbing = true;
          },
        });

        // ---------------------------------------------------------------
        // Pinned scroll sequence
        // ---------------------------------------------------------------
        // Proxy the video's playhead through a plain object so it rides the
        // timeline's eased progress instead of raw scroll position.
        const playhead = { progress: 0 };

        const sequence = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: section,
            start: "top top",
            end: () =>
              `+=${Math.round(window.innerHeight * (isDesktop ? PIN_VH_DESKTOP : PIN_VH_MOBILE))}`,
            pin: true,
            pinSpacing: true,
            anticipatePin: 1,
            scrub: SCRUB_SMOOTHING,
            invalidateOnRefresh: true,
          },
        });

        sequence
          .to(
            playhead,
            {
              progress: 1,
              duration: 1,
              onUpdate: () => scrubber.setProgress(playhead.progress),
            },
            0,
          )
          .to(frame, { scale: VIDEO_SCALE_END, duration: 1 }, 0)
          .to(scrim, { autoAlpha: SCRIM_OPACITY_END, duration: 1 }, 0)
          // Copy lifts away and hands the frame over to the car. `autoAlpha`
          // (not `opacity`) so the faded CTAs stop being clickable and tabbable.
          .to(content, { y: CONTENT_SHIFT_PX, duration: 0.8 }, 0)
          .to(content, { autoAlpha: 0, duration: 0.5 }, 0.12)
          .to(dissolve, { autoAlpha: 1, duration: 0.45 }, 0.55);
        if (cue) sequence.to(cue, { autoAlpha: 0, y: 10, duration: 0.1 }, 0);

        return () => {
          unsubscribe();
          window.clearTimeout(introFallback);
          video.removeEventListener("loadeddata", prime);
          scrubber.destroy();
        };
      },
    );

    // Webfonts settling can change the copy column's height. Cheap insurance
    // against the pin being measured against pre-swap metrics.
    void document.fonts?.ready.then(() => ScrollTrigger.refresh());

    return () => matchMedia.revert();
  }, [sectionRef, videoRef, frameRef, scrimRef, dissolveRef, contentRef, cueRef]);
}
