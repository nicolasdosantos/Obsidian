import { useEffect, useRef, useState, type RefObject } from "react";
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring } from "motion/react";

/**
 * Fixed corner readout that climbs as the visitor descends the page.
 *
 * Gloss meters report paint reflectivity in gloss units, where a factory finish
 * lands in the 80s and a corrected, coated one crosses 95 — so the number
 * doubles as a live "the deeper you go, the better it gets" gauge instead of a
 * decorative counter.
 */

const START_GU = 72;
const END_GU = 98;

/** Progress margins where the gauge fades in and back out. */
const ENTER_AT = 0.02;
const EXIT_AT = 0.97;

interface GlossHudProps {
  /**
   * The block the gauge is measured against — everything between the hero and
   * the footer. Anchoring to an element instead of the whole document is what
   * keeps the gauge out of the hero (where it would sit on top of the sound
   * toggle) and off the footer, with no hardcoded page fractions to drift as
   * sections are added.
   */
  rangeRef: RefObject<HTMLElement | null>;
}

export function GlossHud({ rangeRef }: GlossHudProps) {
  const prefersReducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: rangeRef,
    offset: ["start center", "end end"],
  });
  const smoothed = useSpring(scrollYProgress, { stiffness: 90, damping: 26, mass: 0.4 });

  const readoutRef = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);

  // Written straight to the text node instead of through state: the spring emits
  // on every frame it is settling, and a `setState` per frame would re-render
  // this component throughout the scroll for a two-digit change.
  const paint = (progress: number) => {
    const element = readoutRef.current;
    if (!element) return;
    const eased = Math.max(0, Math.min(1, progress));
    element.textContent = `${Math.round(START_GU + (END_GU - START_GU) * eased)}`;
  };

  useMotionValueEvent(smoothed, "change", paint);

  // Identical values are a no-op in React, so this only re-renders on the two
  // frames where the gauge actually enters or leaves.
  useMotionValueEvent(scrollYProgress, "change", (progress) => {
    setVisible(progress > ENTER_AT && progress < EXIT_AT);
  });

  // A spring only emits while it is settling, so a visitor who lands mid-page
  // (an #anchor, a restored scroll position) would otherwise be stuck on the
  // initial reading until they scrolled.
  useEffect(() => {
    const progress = scrollYProgress.get();
    smoothed.jump(progress);
    paint(progress);
    setVisible(progress > ENTER_AT && progress < EXIT_AT);
  }, [smoothed, scrollYProgress]);

  if (prefersReducedMotion) return null;

  return (
    <motion.div
      aria-hidden="true"
      initial={false}
      animate={{ opacity: visible ? 1 : 0, y: visible ? 0 : 12 }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      // `lg`, not `md`: at tablet widths the content column reaches the edges and
      // the gauge lands on top of the section headings.
      className="pointer-events-none fixed right-6 bottom-6 z-40 hidden select-none items-end gap-1.5 lg:flex"
      // Sits over whatever is scrolling past, including the bright before/after
      // and gallery frames, where silver on its own disappears.
      style={{ filter: "drop-shadow(0 1px 10px oklch(0.05 0.01 260 / 0.85))" }}
    >
      <div className="text-right">
        <div className="text-[0.55rem] tracking-[0.3em] text-muted-foreground/70 uppercase">
          Brilho
        </div>
        <div className="font-display text-5xl leading-none font-extralight text-silver tabular-nums">
          <span ref={readoutRef}>{START_GU}</span>
        </div>
      </div>
      <span className="mb-1 font-mono text-[0.7rem] tracking-widest text-[color:var(--electric)]">
        GU
      </span>
    </motion.div>
  );
}
