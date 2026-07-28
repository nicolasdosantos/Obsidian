import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";

interface RevealProps {
  children: ReactNode;
  delay?: number;
  y?: number;
  blur?: boolean;
  mask?: boolean;
  className?: string;
}

// Some responsive/device-preview contexts (e.g. a scaled iframe) can make
// useInView's IntersectionObserver misreport or never fire. Since `mask`/
// `blur` start the content invisible, a stuck observer would hide it
// forever, so we cross-check with a plain getBoundingClientRect poll and
// force a reveal if the element is genuinely on screen but the observer
// missed it.
function isGeometricallyInView(el: HTMLElement) {
  const rect = el.getBoundingClientRect();
  const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
  return rect.top < viewportHeight && rect.bottom > 0 && rect.height > 0;
}

export function Reveal({
  children,
  delay = 0,
  y = 24,
  blur = false,
  mask = false,
  className = "",
}: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const observedInView = useInView(ref, { once: true, margin: "-80px" });
  const [fallbackVisible, setFallbackVisible] = useState(false);
  const inView = observedInView || fallbackVisible;
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (observedInView || fallbackVisible) return;
    // The geometric fallback below exists only to patch IntersectionObserver
    // misreporting inside scaled-iframe preview environments (e.g. visual
    // editor previews). Real visitors load the page top-level, so skip
    // registering scroll/resize listeners and
    // interval polling for every Reveal instance — with dozens mounted per page
    // that polling was a significant source of scroll jank.
    if (typeof window === "undefined" || window.self === window.top) return;
    const check = () => {
      const el = ref.current;
      if (el && isGeometricallyInView(el)) setFallbackVisible(true);
    };
    // Wait for the page to settle (images above can still shift layout while
    // loading) before trusting a geometric reading.
    let interval: ReturnType<typeof setInterval> | undefined;
    const start = () => {
      check();
      window.addEventListener("scroll", check, { passive: true });
      window.addEventListener("resize", check);
      interval = setInterval(check, 300);
    };
    let cleanupLoadListener: (() => void) | undefined;
    if (document.readyState === "complete") {
      start();
    } else {
      const onLoad = () => start();
      window.addEventListener("load", onLoad, { once: true });
      cleanupLoadListener = () => window.removeEventListener("load", onLoad);
    }
    return () => {
      cleanupLoadListener?.();
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
      clearInterval(interval);
    };
  }, [observedInView, fallbackVisible]);

  const offsetY = prefersReducedMotion ? 0 : y;
  const initialBlur = blur && !prefersReducedMotion ? "blur(8px)" : "blur(0px)";
  const clipHidden = "inset(0% 0% 100% 0%)";
  const clipVisible = "inset(0% 0% 0% 0%)";

  // The observed element and the animated element are deliberately separate.
  // Chrome factors `clip-path` into an IntersectionObserver's intersection rect,
  // so the `mask` variant's hidden state (`inset(0% 0% 100% 0%)`) collapses that
  // rect to zero height. Combined with the negative root margin below, the
  // observer then reports the target as *not* intersecting — which means the clip
  // that caused it is never lifted, and the content stays invisible forever. It
  // showed up as gallery and showcase images that loaded but never appeared,
  // intermittently, depending on whether the first observer callback happened to
  // land before the clip was committed.
  //
  // Keeping the ref on an unstyled wrapper means the geometry being measured can
  // never be altered by the animation itself. `h-full w-full` on the inner layer
  // preserves percentage heights for children (the gallery's `h-full` images
  // resolve against their grid row through both layers).
  return (
    <div ref={ref} className={className}>
      <motion.div
        className="h-full w-full"
        initial={{
          opacity: 0,
          y: offsetY,
          filter: initialBlur,
          ...(mask && !prefersReducedMotion ? { clipPath: clipHidden } : {}),
        }}
        animate={
          inView
            ? {
                opacity: 1,
                y: 0,
                filter: "blur(0px)",
                ...(mask && !prefersReducedMotion ? { clipPath: clipVisible } : {}),
              }
            : {}
        }
        transition={{
          duration: prefersReducedMotion ? 0.2 : mask ? 1.1 : 1,
          delay: prefersReducedMotion ? 0 : delay,
          ease: [0.16, 1, 0.3, 1],
        }}
      >
        {children}
      </motion.div>
    </div>
  );
}
