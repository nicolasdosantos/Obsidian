import { type RefObject } from "react";

interface HeroBackdropProps {
  videoRef: RefObject<HTMLVideoElement | null>;
  /**
   * Wrapper the scroll parallax scales. Kept separate from the `<video>` so the
   * transform never fights the element's own `object-fit` cropping.
   */
  frameRef: RefObject<HTMLDivElement | null>;
  /** Readability scrim; its opacity eases off as the copy scrolls away. */
  scrimRef: RefObject<HTMLDivElement | null>;
  /** Bottom fade that dissolves the hero into the section below it. */
  dissolveRef: RefObject<HTMLDivElement | null>;
}

/**
 * Full-bleed cinematic backdrop.
 *
 * Layer order, bottom to top: video → readability scrim → vignette → dissolve.
 * The whole stack is `pointer-events-none` so the copy above stays interactive,
 * and only the video frame carries a transform, which keeps the composite cheap
 * enough to hold 60fps while scrubbing.
 */
export function HeroBackdrop({ videoRef, frameRef, scrimRef, dissolveRef }: HeroBackdropProps) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <div
        ref={frameRef}
        className="absolute inset-0 will-change-transform [backface-visibility:hidden]"
      >
        <video
          ref={videoRef}
          // `autoPlay` is intentionally omitted: playback is driven from scroll
          // position, so the element is primed (played, then immediately paused
          // on the first frame) from JS instead. Muted + playsInline keeps that
          // permitted everywhere, iOS included.
          muted
          playsInline
          preload="auto"
          // Encoded from the clip's own first frame, so there is no visual
          // hand-off when the video takes over.
          poster="/car-poster.jpg"
          disablePictureInPicture
          disableRemotePlayback
          aria-hidden="true"
          tabIndex={-1}
          // Portrait viewports crop hard, so bias the framing toward the car on
          // the right of frame rather than centring on empty workshop floor.
          className="h-full w-full object-cover object-[64%_50%] md:object-center"
        >
          <source src="/Car.mp4" type="video/mp4" />
        </video>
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
