import { useRef } from "react";

import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";

import { HeroBackdrop } from "./hero/HeroBackdrop";
import { HeroCopy } from "./hero/HeroCopy";
import { HeroScrollCue } from "./hero/HeroScrollCue";
import { useFrameSequence } from "./hero/use-frame-sequence";
import { useHeroScrollScrub } from "./hero/use-hero-scroll-scrub";

/** Where the extracted JPG sequence lives, and how many frames it has. */
const FRAME_SEQUENCE_PATH = "/hero-frames";
const FRAME_COUNT = 92;

/**
 * Immersive hero: a canvas-drawn frame sequence is the entire background, the
 * copy sits in a narrow left-hand column, and the right two thirds of the
 * frame belong to the car.
 *
 * Responsibilities are split three ways:
 * - this file owns the element refs, the scroll track, and the frame preload,
 * - `hero/*` components own markup,
 * - `use-hero-scroll-scrub` owns every animation, the pin, and the canvas's
 *   scroll coupling.
 *
 * ## The scroll track
 *
 * `<section>` renders at `100svh` here — that's the static/no-JS/
 * reduced-motion fallback. Once `use-hero-scroll-scrub` mounts, it grows the
 * section to several viewport heights via `track.style.height`; that extra
 * height *is* the scroll track, and scrolling through it is what advances the
 * sequence. `<div ref={wrapperRef}>` inside it is the layer that visually
 * holds still while the track scrolls past underneath it — the hook toggles
 * its `position` between `fixed` (mid-track) and `absolute` (flush with the
 * track's bottom, once scrolled past) by hand from the scroll listener,
 * rather than via CSS `position: sticky` (see that hook's docs for why:
 * `<main>`'s `overflow-x-hidden` makes `sticky` anchor to the wrong box here).
 *
 * The wrapper carries `relative` from the start, *before* any of that JS
 * runs — `HeroBackdrop`'s backdrop layer is `absolute inset-0` and needs a
 * positioned ancestor to size against immediately. Without it, on first
 * mount (before the hook's first `updateProgress` has set the wrapper's
 * `position`), that layer would escape up to `<section>` instead — which by
 * then already has its full multi-viewport track height — and stretch the
 * canvas's backing buffer to that height instead of the viewport's.
 *

 * `100svh` (not `100vh`) on both layers so mobile browsers don't hide the
 * bottom of the frame behind a collapsing URL bar.
 */
export function Hero() {
  const trackRef = useRef<HTMLElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const dissolveRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const cueRef = useRef<HTMLDivElement>(null);

  // `prefers-reduced-motion` renders the static poster forever (see
  // HeroBackdrop / use-hero-scroll-scrub) — don't spend bandwidth pulling
  // down a sequence nobody will see it play.
  const reducedMotion = usePrefersReducedMotion();
  const { images, loaded: framesLoaded } = useFrameSequence(
    FRAME_SEQUENCE_PATH,
    reducedMotion ? 0 : FRAME_COUNT,
  );

  useHeroScrollScrub({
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
  });

  return (
    <section ref={trackRef} id="inicio" className="relative h-[100svh] w-full bg-background">
      <div ref={wrapperRef} className="noise relative h-[100svh] w-full overflow-hidden">
        <HeroBackdrop
          canvasRef={canvasRef}
          frameRef={frameRef}
          scrimRef={scrimRef}
          dissolveRef={dissolveRef}
          framesLoaded={framesLoaded}
        />

        <div className="relative z-10 flex h-full items-center">
          <div className="mx-auto w-full max-w-7xl px-6 pt-24 md:px-10">
            <div ref={contentRef} className="will-change-transform">
              <HeroCopy />
            </div>
          </div>
        </div>

        <HeroScrollCue cueRef={cueRef} />
      </div>
    </section>
  );
}
