import { useEffect, useState } from "react";
import { motion, useMotionValue, useReducedMotion } from "motion/react";

/**
 * Pointer replacement for fine-pointer devices (the global stylesheet hides the
 * native one, so this has to carry every affordance the OS cursor normally
 * would).
 *
 * Deliberately quiet: a small silver lens — a hairline collar around a centre
 * dot — that reacts to what is underneath it and nothing more. Over an
 * interactive target the collar opens and fills with a whisper of white, so it
 * picks up the same smoked-glass language as the panels it is hovering.
 *
 * Both the collar and the dot read the raw pointer position — no trailing
 * spring. A lagging collar looks like two unrelated elements drifting apart
 * during fast movement, so the only easing here is on the state changes (scale
 * and opacity), which happen in place.
 *
 * Colour is fixed rather than blended. `mix-blend-difference` is the usual trick
 * for a cursor that has to survive both dark and light surfaces, but it inverts
 * against whatever sits below: over the hero's teal footage the silver collar
 * came out amber, off-palette and unpredictable. Instead the collar and dot stay
 * silver and carry a 1px dark outer edge, which is what keeps them readable on
 * the white CTA pills and the bright gallery frames.
 */

type CursorTarget = "default" | "hover" | "drag";

/**
 * Collar diameter per state, animated as real layout size rather than as a
 * `scale`. Scaling up a composited layer magnifies the texture the browser
 * already rasterised at the smaller size, which made the hover state's ring and
 * its rounded edge visibly pixelated. Laying the element out at each size keeps
 * the hairline resolution-exact, and the size only animates on state changes —
 * never per mouse move — so there is no per-frame layout cost while moving.
 */
const COLLAR_SIZE = { default: 22, hover: 38, drag: 30 } as const;

/** Press feedback stays a transform: scaling *down* only ever downsamples. */
const PRESSED_SCALE = 0.86;

const STATE_SPRING = { type: "spring", stiffness: 340, damping: 28 } as const;

/**
 * A 1px dark edge so silver survives the white CTA pills and bright gallery
 * frames, plus a wide, very faint bloom that lets the lens read as lit rather
 * than drawn on the obsidian background.
 */
const COLLAR_SHADOW = [
  "0 0 0 1px oklch(0 0 0 / 0.22)",
  "0 0 14px oklch(1 0 0 / 0.09)",
  "inset 0 0 10px oklch(1 0 0 / 0.06)",
].join(", ");

const DOT_SHADOW = "0 0 0 1px oklch(0 0 0 / 0.28), 0 0 7px oklch(1 0 0 / 0.35)";

function resolveTarget(element: Element | null): CursorTarget {
  if (!element) return "default";
  const explicit = element.closest<HTMLElement>("[data-cursor]");
  if (explicit?.dataset.cursor === "drag") return "drag";
  if (explicit?.dataset.cursor === "hover") return "hover";
  return element.closest("a, button") ? "hover" : "default";
}

export function CustomCursor() {
  const prefersReducedMotion = useReducedMotion();
  const [enabled, setEnabled] = useState(false);
  const [target, setTarget] = useState<CursorTarget>("default");
  const [pressed, setPressed] = useState(false);
  // Starts hidden: a cursor parked at 0,0 before the first mouse event reads as
  // a stray dot in the corner.
  const [visible, setVisible] = useState(false);

  const x = useMotionValue(0);
  const y = useMotionValue(0);

  useEffect(() => {
    const mql = window.matchMedia("(hover: hover) and (pointer: fine)");
    setEnabled(mql.matches);
    const onChange = () => setEnabled(mql.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (!enabled || prefersReducedMotion) return;

    const onMove = (event: MouseEvent) => {
      x.set(event.clientX);
      y.set(event.clientY);
      setVisible(true);
      // `mouseover` alone misses targets that appear under a stationary pointer
      // (a carousel advancing, a reveal animation finishing), so the hit test
      // rides along with movement.
      setTarget(resolveTarget(event.target as Element | null));
    };
    const onDown = () => setPressed(true);
    const onUp = () => setPressed(false);
    // `mouseleave` on the root element, not `mouseout` on the document: the
    // latter also fires with a null relatedTarget when the element under a
    // stationary pointer is removed (an accordion collapsing, a carousel
    // advancing), which blinked the cursor out until the next movement.
    const onLeave = () => setVisible(false);
    const root = document.documentElement;

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mousedown", onDown);
    window.addEventListener("mouseup", onUp);
    root.addEventListener("mouseleave", onLeave);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("mouseup", onUp);
      root.removeEventListener("mouseleave", onLeave);
    };
  }, [enabled, prefersReducedMotion, x, y]);

  if (!enabled || prefersReducedMotion) return null;

  const hovering = target === "hover";
  const dragging = target === "drag";

  const positioned = {
    x,
    y,
    translateX: "-50%",
    translateY: "-50%",
    willChange: "transform, opacity",
  } as const;

  return (
    <>
      {/* hairline collar */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-[69] grid place-items-center rounded-full border"
        style={{ ...positioned, boxShadow: COLLAR_SHADOW }}
        animate={{
          width: dragging ? COLLAR_SIZE.drag : hovering ? COLLAR_SIZE.hover : COLLAR_SIZE.default,
          height: dragging ? COLLAR_SIZE.drag : hovering ? COLLAR_SIZE.hover : COLLAR_SIZE.default,
          scale: pressed ? PRESSED_SCALE : 1,
          opacity: visible ? 1 : 0,
          borderColor:
            hovering || dragging ? "oklch(0.93 0.008 260)" : "oklch(0.85 0.008 260 / 0.6)",
          // The faint fill only appears over something interactive, which is what
          // turns the collar into a lens instead of an outline.
          backgroundColor: hovering || dragging ? "oklch(1 0 0 / 0.07)" : "oklch(1 0 0 / 0)",
        }}
        transition={{
          opacity: { duration: 0.3 },
          borderColor: { duration: 0.3 },
          backgroundColor: { duration: 0.3 },
          default: STATE_SPRING,
        }}
      >
        {/* direction hint for the before/after slider, whose native ew-resize
            cursor is hidden site-wide */}
        <motion.svg
          viewBox="-14 -6 28 12"
          className="absolute h-3 w-7 overflow-visible"
          fill="none"
          stroke="var(--silver)"
          animate={{ opacity: dragging ? 1 : 0 }}
          transition={{ duration: 0.25 }}
        >
          <path
            d="M-6 -4 L-10 0 L-6 4 M6 -4 L10 0 L6 4"
            strokeWidth={1.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </motion.svg>
      </motion.div>

      {/* centre dot */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-[70] h-1 w-1 rounded-full bg-[color:var(--silver)]"
        style={{ ...positioned, boxShadow: DOT_SHADOW }}
        animate={{
          // Kept visible over interactive targets too, just dimmer: it is the
          // only element marking the exact click point.
          opacity: visible ? (hovering || dragging ? 0.6 : 1) : 0,
          scale: pressed ? 0.7 : 1,
        }}
        transition={{ opacity: { duration: 0.25 }, scale: STATE_SPRING }}
      />
    </>
  );
}
