import { type RefObject } from "react";

interface HeroBackdropProps {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  /**
   * Wrapper the scroll parallax scales. Kept separate from the `<canvas>` so
   * the transform never fights the canvas's own manual cover-fit drawing.
   */
  frameRef: RefObject<HTMLDivElement | null>;
  /** Readability scrim; its opacity eases off as the copy scrolls away. */
  scrimRef: RefObject<HTMLDivElement | null>;
  /** Bottom fade that dissolves the hero into the section below it. */
  dissolveRef: RefObject<HTMLDivElement | null>;
  /** Frames are ready — safe to reveal the canvas over the poster. */
  framesLoaded: boolean;
}

/**
 * Full-bleed cinematic backdrop.
 *
 * Layer order, bottom to top: poster → canvas sequence → readability scrim →
 * vignette → dissolve. The poster stays mounted underneath for the entire
 * lifetime of the component — it's what's visible before the frame sequence
 * has finished preloading (and permanently, for `prefers-reduced-motion`,
 * since no sequence is requested in that case) — and the canvas simply fades
 * in on top of it once frames are ready.
 *
 * The whole stack is `pointer-events-none` so the copy above stays
 * interactive, and only the frame wrapper carries a transform, which keeps
 * the composite cheap enough to hold 60fps while scrubbing.
 */
export function HeroBackdrop({
  canvasRef,
  frameRef,
  scrimRef,
  dissolveRef,
  framesLoaded,
}: HeroBackdropProps) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <div
        ref={frameRef}
        className="absolute inset-0 will-change-transform [backface-visibility:hidden]"
      >
        {/* Encoded from the sequence's own first frame, so there is no visual
            hand-off once the canvas takes over. */}
        <img
          src="/car-poster.jpg"
          alt=""
          aria-hidden="true"
          // Portrait viewports crop hard, so bias the framing toward the car
          // on the right of frame rather than centring on empty workshop floor.
          className="h-full w-full object-cover object-[64%_50%] md:object-center"
        />
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="absolute inset-0 h-full w-full transition-opacity duration-500 ease-out"
          style={{ opacity: framesLoaded ? 1 : 0 }}
        />
      </div>

      {/* Readability scrim: weighted to the left, where the copy sits. */}
      <div ref={scrimRef} className="absolute inset-0 hero-scrim" />

      {/* Vignette — very subtle, just enough to pull the eye toward the car. */}
      <div className="absolute inset-0 hero-vignette" />

      <div
        ref={dissolveRef}
        className="absolute inset-x-0 bottom-0 h-[38vh] bg-gradient-to-b from-transparent via-background/55 to-background"
      />
    </div>
  );
}
