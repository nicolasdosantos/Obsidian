import { useRef } from "react";

import { HeroBackdrop } from "./hero/HeroBackdrop";
import { HeroCopy } from "./hero/HeroCopy";
import { HeroScrollCue } from "./hero/HeroScrollCue";
import { useHeroCinematic } from "./hero/use-hero-cinematic";

/**
 * Immersive hero: the cinematic clip is the entire background, the copy sits in
 * a narrow left-hand column, and the right two thirds of the frame belong to the
 * car.
 *
 * Responsibilities are split three ways:
 * - this file owns the element refs and the layer stacking,
 * - `hero/*` components own markup,
 * - `use-hero-cinematic` owns every animation and the video's scroll coupling.
 *
 * The section renders at `100svh` (not `100vh`) so mobile browsers don't hide
 * the bottom of the frame behind a collapsing URL bar.
 */
export function Hero() {
  const sectionRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const dissolveRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const cueRef = useRef<HTMLDivElement>(null);

  useHeroCinematic({
    sectionRef,
    videoRef,
    frameRef,
    scrimRef,
    dissolveRef,
    contentRef,
    cueRef,
  });

  return (
    <section
      ref={sectionRef}
      id="inicio"
      className="noise relative h-[100svh] w-full overflow-hidden bg-background"
    >
      <HeroBackdrop
        videoRef={videoRef}
        frameRef={frameRef}
        scrimRef={scrimRef}
        dissolveRef={dissolveRef}
      />

      <div className="relative z-10 flex h-full items-center">
        <div className="mx-auto w-full max-w-7xl px-6 pt-24 md:px-10">
          <div ref={contentRef} className="will-change-transform">
            <HeroCopy />
          </div>
        </div>
      </div>

      <HeroScrollCue cueRef={cueRef} />
    </section>
  );
}
