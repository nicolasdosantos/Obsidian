import { type RefObject } from "react";

interface HeroScrollCueProps {
  cueRef: RefObject<HTMLDivElement | null>;
}

/**
 * Scroll invitation. Hidden below `md` — the copy column already fills a phone
 * screen, and stacking a cue under it just crowds the frame.
 *
 * The travelling dot is a CSS animation rather than a GSAP tween so it costs
 * nothing on the scroll thread; the cue's own fade-out is scrubbed by the
 * cinematic timeline via `cueRef`.
 */
export function HeroScrollCue({ cueRef }: HeroScrollCueProps) {
  return (
    <div
      ref={cueRef}
      aria-hidden="true"
      className="pointer-events-none absolute bottom-8 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-3 md:flex"
    >
      <span className="text-[0.6rem] tracking-[0.35em] text-muted-foreground uppercase">
        Scroll
      </span>
      <span className="relative block h-14 w-px overflow-hidden bg-white/12">
        <span className="absolute inset-x-0 top-0 h-4 animate-scroll-cue bg-gradient-to-b from-transparent via-[color:var(--electric)] to-transparent" />
      </span>
    </div>
  );
}
