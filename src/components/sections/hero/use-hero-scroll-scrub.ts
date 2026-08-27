import { useEffect, useRef, type RefObject } from "react";

import { useIsomorphicLayoutEffect } from "@/hooks/use-isomorphic-layout-effect";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { onPreloaderDone } from "@/lib/app-events";
import { EASE_PREMIUM, gsap } from "@/lib/gsap";

import { drawCoverFrame } from "./canvas-draw";

/** Pin length as a multiple of viewport height. Longer = slower cinematic. */
const PIN_VH_DESKTOP = 2.1;
const PIN_VH_MOBILE = 1.5;

/** Parallax amounts. Deliberately small; the drama comes from the footage. */
const FRAME_SCALE_END = 1.05;
const CONTENT_SHIFT_PX = -110;
const SCRIM_OPACITY_END = 0.5;
const SCRIM_OPACITY_START = 1;
const DISSOLVE_OPACITY_START = 0.55;

/** Safety net in case the intro overlay never reports in. */
const INTRO_FALLBACK_MS = 4500;

/** Canvas backing store is capped at 2x — sharper than that is wasted fill-rate. */
const MAX_DPR = 2;

/** Matches the `md:` breakpoint the rest of the layout uses. */
const DESKTOP_QUERY = "(min-width: 768px)";

/**
 * Portrait viewports crop hard, so bias the framing toward the car on the
 * right of frame rather than centring on empty workshop floor. Mirrors the
 * `object-[64%_50%] md:object-center` the old `<video>` element used.
 */
const FOCAL_MOBILE = { x: 0.64, y: 0.5 };
const FOCAL_DESKTOP = { x: 0.5, y: 0.5 };

export interface HeroScrollScrubOptions {
  /** The tall track. Its rendered height is set from here, in JS — see below. */
  trackRef: RefObject<HTMLElement | null>;
  /** The visually pinned layer. Positioned by hand (see below), not `sticky`. */
  wrapperRef: RefObject<HTMLDivElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  /** Wrapper the parallax scales; kept separate from the canvas itself so the
   *  transform never fights the manual cover-fit math. */
  frameRef: RefObject<HTMLDivElement | null>;
  scrimRef: RefObject<HTMLDivElement | null>;
  dissolveRef: RefObject<HTMLDivElement | null>;
  contentRef: RefObject<HTMLDivElement | null>;
  cueRef: RefObject<HTMLDivElement | null>;
  images: HTMLImageElement[];
  framesLoaded: boolean;
}

/**
 * Owns every piece of hero motion: the load-in, and the pinned scroll
 * sequence — video playback included, now that "playback" means drawing an
 * already-decoded `<img>` into a `<canvas>` instead of seeking a `<video>`.
 *
 * ## Why not `<video>` + `ScrollTrigger`'s scrub
 *
 * Seeking a `<video>` forces a real decode on every scroll tick; on a
 * single-keyframe clip that means walking forward from frame 0 each time,
 * which drops frames under real scroll velocity. A pre-decoded `<img>` is
 * just a `drawImage` call — effectively free — so the sequence tracks the
 * scroll position exactly instead of visibly lagging or skipping frames.
 *
 * ## Why not CSS `position: sticky`
 *
 * The obvious way to build the "tall track, pinned child" structure is a
 * plain `sticky top-0` wrapper. It doesn't work in this app: `<main>` (in
 * `routes/index.tsx`) has `overflow-x-hidden` to keep other sections' scroll
 * effects from causing horizontal scroll, and per the CSS overflow spec,
 * setting *either* axis to a non-`visible` value forces the *other* axis to
 * compute as `auto` — so `<main>` silently becomes an `overflow-y: auto`
 * scroll container. `position: sticky` then anchors to *that* container
 * instead of the viewport, and since `<main>` never actually scrolls on its
 * own (the real scrollbar is the document's), the child never appears to
 * stick at all — confirmed by inspecting its computed box: its `top` tracked
 * the page scroll offset 1:1 instead of clamping to `0`.
 *
 * So the wrapper's `position` is toggled by hand instead, from the same
 * scroll listener that drives everything else: `fixed` while the track is
 * mid-scroll, `absolute` (flush with the bottom of the track) once it's
 * scrolled past, so it hands off to the next section with no jump. This also
 * sidesteps `ScrollTrigger`'s `pin: true`, which reparents the section into a
 * `.pin-spacer` at runtime (see the README's note on the mobile-menu portal
 * bug that caused elsewhere) — nothing here ever touches the DOM structure
 * React owns.
 *
 * ## Structure
 *
 * - **Intro** — time-based GSAP timeline, played once the intro overlay
 *   clears. Unrelated to scroll.
 * - **Sequence** — a paused GSAP timeline whose `progress()` is driven by hand
 *   from a passive, `requestAnimationFrame`-throttled scroll listener, rather
 *   than by `ScrollTrigger`. GSAP is still doing the eased interpolation of
 *   the overlay/text properties; only the *driver* is manual. The same
 *   progress value also selects which decoded frame the canvas draws, and
 *   positions the pinned wrapper.
 */
export function useHeroScrollScrub({
  trackRef,
  wrapperRef,
  canvasRef,
  frameRef,
  scrimRef,
  dissolveRef,
  contentRef,
  cueRef,
  images,
  framesLoaded,
}: HeroScrollScrubOptions) {
  const reducedMotion = usePrefersReducedMotion();
  const lastDrawnIndex = useRef(-1);

  useIsomorphicLayoutEffect(() => {
    const trackEl = trackRef.current;
    const wrapperEl = wrapperRef.current;
    const canvas = canvasRef.current;
    const frame = frameRef.current;
    const scrim = scrimRef.current;
    const dissolve = dissolveRef.current;
    const content = contentRef.current;
    const cue = cueRef.current;
    if (!trackEl || !wrapperEl || !canvas || !frame || !scrim || !dissolve || !content) return;
    // Nested `function` declarations below don't retain the narrowing above
    // (TS can't prove a hoisted function isn't invoked before its closure's
    // variables are captured), so re-bind as definitely-non-null consts.
    const track: HTMLElement = trackEl;
    const wrapper: HTMLDivElement = wrapperEl;
    const canvasEl: HTMLCanvasElement = canvas;

    const fades = gsap.utils.toArray<HTMLElement>("[data-hero-fade]", content);
    const lines = gsap.utils.toArray<HTMLElement>("[data-hero-line]", content);

    if (reducedMotion) {
      // Show the composed hero, statically, at its natural `100svh` — no
      // extra scroll track, no pin, no frame sequence request (see
      // HeroBackdrop / Hero), so the canvas stays empty and the poster shows.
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
    // Intro — unchanged from the video era, purely time-based.
    // ---------------------------------------------------------------
    const intro = gsap.timeline({ paused: true, defaults: { ease: EASE_PREMIUM } });
    intro
      .to(frame, { autoAlpha: 1, scale: 1, duration: 2, ease: "power2.out" }, 0)
      .to(fades[0], { autoAlpha: 1, y: 0, duration: 0.9 }, 0.15)
      .to(lines, { yPercent: 0, duration: 1.2, stagger: 0.11 }, 0.32)
      .to(fades.slice(1), { autoAlpha: 1, y: 0, duration: 1, stagger: 0.09 }, 0.75);
    if (cue) intro.to(cue, { autoAlpha: 1, y: 0, duration: 0.9 }, 1.35);

    const startIntro = () => intro.play();
    const unsubscribeIntro = onPreloaderDone(startIntro);
    const introFallback = window.setTimeout(startIntro, INTRO_FALLBACK_MS);

    // ---------------------------------------------------------------
    // Overlay/text sequence. Paused — `updateProgress` below drives it.
    // ---------------------------------------------------------------
    const sequence = gsap.timeline({ paused: true, defaults: { ease: "none" } });
    sequence
      .to(frame, { scale: FRAME_SCALE_END, duration: 1 }, 0)
      .to(scrim, { autoAlpha: SCRIM_OPACITY_END, duration: 1 }, 0)
      // Copy lifts away and hands the frame over to the car. `autoAlpha`
      // (not `opacity`) so the faded CTAs stop being clickable and tabbable.
      .to(content, { y: CONTENT_SHIFT_PX, duration: 0.8 }, 0)
      .to(content, { autoAlpha: 0, duration: 0.5 }, 0.12)
      .to(dissolve, { autoAlpha: 1, duration: 0.45 }, 0.55);
    if (cue) sequence.to(cue, { autoAlpha: 0, y: 10, duration: 0.1 }, 0);

    // ---------------------------------------------------------------
    // Canvas sizing. Backing store is sized in device pixels so retina
    // screens stay crisp; drawCoverFrame works entirely in that space.
    // ---------------------------------------------------------------
    const ctx = canvasEl.getContext("2d");
    const desktopQuery = window.matchMedia(DESKTOP_QUERY);
    let focal = desktopQuery.matches ? FOCAL_DESKTOP : FOCAL_MOBILE;

    const resizeCanvas = () => {
      focal = desktopQuery.matches ? FOCAL_DESKTOP : FOCAL_MOBILE;
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      const rect = canvasEl.getBoundingClientRect();
      const width = Math.round(rect.width * dpr);
      const height = Math.round(rect.height * dpr);
      if (canvasEl.width !== width) canvasEl.width = width;
      if (canvasEl.height !== height) canvasEl.height = height;
      lastDrawnIndex.current = -1; // force a redraw at the new size
      drawCurrentFrame();
    };

    let currentProgress = 0;

    function drawCurrentFrame() {
      if (!ctx || !framesLoaded || images.length === 0) return;
      const index = Math.round(currentProgress * (images.length - 1));
      if (index === lastDrawnIndex.current) return;
      const img = images[index];
      if (!img || !img.complete || img.naturalWidth === 0) return;
      lastDrawnIndex.current = index;
      drawCoverFrame(ctx, canvasEl.width, canvasEl.height, img, focal);
    }

    // ---------------------------------------------------------------
    // Track height. Set from JS (not a static Tailwind class) so it can
    // depend on the breakpoint-driven pin length, and so it collapses back to
    // the wrapper's own `100svh` for any codepath that returns before this
    // runs (reduced motion, or this effect not having mounted yet).
    // ---------------------------------------------------------------
    const setTrackHeight = () => {
      const vh = 100 + 100 * (desktopQuery.matches ? PIN_VH_DESKTOP : PIN_VH_MOBILE);
      track.style.height = `${vh}vh`;
    };

    // ---------------------------------------------------------------
    // Scroll → progress, and the hand-rolled pin this progress drives.
    // `track` is the tall element; its own `top` moving through the viewport
    // is what tells us how far through the pinned sequence we are.
    // ---------------------------------------------------------------
    let rafId = 0;
    let pinned: "before" | "during" | "after" | null = null;

    function updateProgress() {
      rafId = 0;
      const rect = track.getBoundingClientRect();
      const scrollableDistance = track.offsetHeight - window.innerHeight;
      const raw = scrollableDistance > 0 ? -rect.top / scrollableDistance : 0;
      currentProgress = raw < 0 ? 0 : raw > 1 ? 1 : raw;
      sequence.progress(currentProgress);
      drawCurrentFrame();

      // Pin the wrapper by hand: fixed to the viewport while the track is
      // mid-scroll, then handed off to `absolute` (flush with the track's own
      // bottom) once scrolled past, so the next section takes over with no
      // jump. See the "Why not CSS position: sticky" note above.
      const phase = raw < 0 ? "before" : raw > 1 ? "after" : "during";
      if (phase !== pinned) {
        pinned = phase;
        wrapper.style.left = "0px";
        if (phase === "during") {
          wrapper.style.position = "fixed";
          wrapper.style.top = "0px";
        } else if (phase === "after") {
          wrapper.style.position = "absolute";
          wrapper.style.top = `${Math.max(scrollableDistance, 0)}px`;
        } else {
          wrapper.style.position = "absolute";
          wrapper.style.top = "0px";
        }
      }
    }

    function onScroll() {
      if (rafId) return;
      rafId = requestAnimationFrame(updateProgress);
    }

    function onResize() {
      setTrackHeight();
      resizeCanvas();
      pinned = null; // force the pin phase to be reapplied against new metrics
      updateProgress();
    }

    // `intro` and `sequence` are independent timelines that both touch `cue`
    // (its entrance vs. its scroll-driven exit). If the user's scroll settles
    // *before* intro finishes playing, intro's own still-ticking render can
    // overwrite sequence's last-applied value on `cue` and leave it stuck —
    // re-asserting the current scroll progress once intro completes closes
    // that window without needing another scroll event to fix it. Deferred a
    // frame so it runs after GSAP has actually committed intro's own final
    // render, not interleaved with it.
    intro.eventCallback("onComplete", () => {
      requestAnimationFrame(() => {
        updateProgress();
        // `sequence.progress()` no-ops when the value is unchanged from its
        // last call — which it usually is here, since scrolling stopped
        // before intro finished. Force a real render so `sequence`'s value
        // for `cue` actually overwrites intro's now-stale one.
        sequence.render(sequence.time(), true, true);
      });
    });

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    setTrackHeight();
    resizeCanvas();
    updateProgress();

    return () => {
      unsubscribeIntro();
      window.clearTimeout(introFallback);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      if (rafId) cancelAnimationFrame(rafId);
      intro.kill();
      sequence.kill();
      track.style.height = "";
      wrapper.style.position = "";
      wrapper.style.top = "";
      wrapper.style.left = "";
    };
  }, [
    trackRef,
    wrapperRef,
    canvasRef,
    frameRef,
    scrimRef,
    dissolveRef,
    contentRef,
    cueRef,
    images,
    framesLoaded,
    reducedMotion,
  ]);

  // Once frames finish loading mid-session (slow connection catching up),
  // repaint immediately instead of waiting for the next scroll tick.
  useEffect(() => {
    if (!framesLoaded) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || images.length === 0) return;
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const scrollableDistance = track.offsetHeight - window.innerHeight;
    const raw = scrollableDistance > 0 ? -rect.top / scrollableDistance : 0;
    const progress = raw < 0 ? 0 : raw > 1 ? 1 : raw;
    const index = Math.round(progress * (images.length - 1));
    const img = images[index];
    if (img?.complete && img.naturalWidth > 0) {
      const focal = window.matchMedia(DESKTOP_QUERY).matches ? FOCAL_DESKTOP : FOCAL_MOBILE;
      lastDrawnIndex.current = index;
      drawCoverFrame(ctx, canvas.width, canvas.height, img, focal);
    }
  }, [framesLoaded, images, canvasRef, trackRef]);
}
