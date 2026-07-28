import { useMemo, useRef, useState } from "react";

import { useIsomorphicLayoutEffect } from "@/hooks/use-isomorphic-layout-effect";
import { onPreloaderDone } from "@/lib/app-events";
import { gsap } from "@/lib/gsap";

/**
 * A single continuous line that runs behind the whole page and draws itself as
 * the visitor scrolls.
 *
 * The geometry is one serpentine cubic path spanning the full height of the
 * wrapping section: each "sweep" carries the line from one edge of the viewport
 * to the other, so the eye keeps catching it between sections instead of it
 * reading as a static decoration. Two copies of the path are stacked — a nearly
 * invisible one that shows the whole route ahead, and the lit one on top whose
 * `stroke-dashoffset` is scrubbed from "fully hidden" to "fully drawn". A gem
 * rides the leading edge and waypoint nodes light up as it passes them.
 *
 * Everything is painted in a `pointer-events-none` layer at `z-0`; the page
 * sections are all `position: relative`, so they paint above it in DOM order
 * without needing their own z-index. Wide viewports have margins for the line
 * to sweep through, so it stays a backdrop there; narrow ones don't, and it has
 * to cross the copy, which is why the whole layer is dimmed below `md`.
 */

interface ScrollTrailProps {
  /**
   * Vertical distance covered by one full edge-to-edge sweep. Smaller values
   * mean a tighter, more restless line; larger values a calmer one.
   */
  sweepHeight?: number;
  /** Horizontal breathing room between the line's apex and the viewport edge. */
  inset?: number;
  className?: string;
}

/**
 * Where the leading edge of the trail rides on screen, as a fraction of the
 * viewport height. Slightly below centre so the line always arrives *before*
 * the content it introduces.
 */
const HEAD_VIEWPORT_ANCHOR = 0.78;

/** Sharpness of the fade applied to the head gem and the waypoint nodes. */
const FADE_GAIN = 14;

/** A point where the line touches an edge, i.e. the join between two sweeps. */
interface Waypoint {
  x: number;
  y: number;
  /** Progress along the path at which this waypoint lights up. */
  t: number;
}

function buildTrailPath(width: number, height: number, segments: number, inset: number) {
  const left = inset;
  const right = width - inset;
  const sweep = height / segments;

  let d = `M ${left} 0`;
  for (let i = 0; i < segments; i += 1) {
    const from = i % 2 === 0 ? left : right;
    const to = i % 2 === 0 ? right : left;
    const midY = i * sweep + sweep / 2;
    // Both control points sit on the sweep's midline, which gives the same
    // S-curve on every segment and a perfectly smooth join at the edges.
    d += ` C ${from} ${midY}, ${to} ${midY}, ${to} ${(i + 1) * sweep}`;
  }
  return d;
}

export function ScrollTrail({ sweepHeight = 1500, inset, className = "" }: ScrollTrailProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const drawRef = useRef<SVGPathElement>(null);
  const headRef = useRef<SVGGElement>(null);
  const nodesRef = useRef<(SVGGElement | null)[]>([]);
  const [box, setBox] = useState({ w: 0, h: 0 });

  useIsomorphicLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.round(rect.width);
      const h = Math.round(rect.height);
      // Sub-pixel churn from image loads and font swaps would otherwise rebuild
      // the path (and the ScrollTrigger) on every frame of a resize.
      setBox((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const { d, segments, edgeInset } = useMemo(() => {
    if (!box.w || !box.h) return { d: "", segments: 0, edgeInset: 0 };
    const count = Math.min(24, Math.max(2, Math.round(box.h / sweepHeight)));
    const gap = inset ?? Math.max(24, Math.min(120, box.w * 0.055));
    return { d: buildTrailPath(box.w, box.h, count, gap), segments: count, edgeInset: gap };
  }, [box.w, box.h, sweepHeight, inset]);

  const waypoints = useMemo<Waypoint[]>(() => {
    if (!segments) return [];
    const sweep = box.h / segments;
    return Array.from({ length: segments - 1 }, (_, i) => ({
      x: i % 2 === 0 ? box.w - edgeInset : edgeInset,
      y: (i + 1) * sweep,
      // Every sweep has the same arc length, so progress along the path is
      // simply the segment index over the segment count.
      t: (i + 1) / segments,
    }));
  }, [segments, box.w, box.h, edgeInset]);

  useIsomorphicLayoutEffect(() => {
    const draw = drawRef.current;
    const wrap = wrapRef.current;
    if (!draw || !wrap || !d) return;

    const length = draw.getTotalLength();
    draw.style.strokeDasharray = `${length}`;

    const head = headRef.current;
    // Paired with their waypoint rather than filtered into a parallel array: a
    // changing sweep count remounts every node, and pairing by index here means
    // the render loop can never read a waypoint that no longer has an element.
    nodesRef.current.length = waypoints.length;
    const litNodes = waypoints
      .map((waypoint, i) => ({ waypoint, node: nodesRef.current[i] }))
      .filter((entry): entry is { waypoint: Waypoint; node: SVGGElement } => !!entry.node);

    const render = (progress: number) => {
      draw.style.strokeDashoffset = `${length * (1 - progress)}`;

      if (head) {
        const point = draw.getPointAtLength(length * progress);
        head.setAttribute("transform", `translate(${point.x} ${point.y})`);
        head.style.opacity = `${Math.min(1, progress * FADE_GAIN, (1 - progress) * FADE_GAIN)}`;
      }

      litNodes.forEach(({ waypoint, node }) => {
        const lit = Math.max(0, Math.min(1, (progress - waypoint.t) * FADE_GAIN));
        node.style.opacity = `${lit}`;
        node.style.transform = `scale(${0.4 + lit * 0.6})`;
      });
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // No scrubbing to watch, so show the finished route and drop the head gem
      // rather than leaving a blank layer.
      render(1);
      if (head) head.style.opacity = "0";
      return;
    }

    render(0);

    const anchor = `${HEAD_VIEWPORT_ANCHOR * 100}%`;
    const state = { progress: 0 };
    let tween: gsap.core.Tween | undefined;

    const ctx = gsap.context(() => {
      tween = gsap.to(state, {
        progress: 1,
        ease: "none",
        onUpdate: () => render(state.progress),
        scrollTrigger: {
          trigger: wrap,
          start: `top ${anchor}`,
          end: `bottom ${anchor}`,
          scrub: 0.7,
          invalidateOnRefresh: true,
        },
      });
    }, wrap);

    // `scrub` only eases the tween toward the scroll position on the next
    // scroll event, so a trail that mounts (or gets rebuilt by a resize)
    // mid-page would sit blank until the visitor moves. Jumping the tween to
    // the trigger's current progress paints the correct amount of line right
    // away.
    const syncToScroll = () => {
      const trigger = tween?.scrollTrigger;
      if (trigger) tween?.progress(trigger.progress);
    };
    syncToScroll();

    // The trigger locks in this section's document offset the moment it is
    // created, but that offset is still moving: the intro overlay holds the
    // page at a different height, and the hero's pin only inserts its spacer
    // once ScrollTrigger has laid it out. Without these recalculations the
    // trail runs roughly a viewport out of phase with the content. Only this
    // trigger is refreshed — a global refresh would also reset the hero pin
    // mid-gesture.
    const refresh = () => {
      tween?.scrollTrigger?.refresh();
      syncToScroll();
    };
    const stopWaitingForPreloader = onPreloaderDone(refresh);
    if (document.readyState !== "complete") {
      window.addEventListener("load", refresh);
    }

    return () => {
      stopWaitingForPreloader();
      window.removeEventListener("load", refresh);
      ctx.revert();
    };
  }, [d, waypoints]);

  return (
    <div
      ref={wrapRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-0 overflow-hidden opacity-40 md:opacity-100 ${className}`}
    >
      {d && (
        <svg className="h-full w-full" viewBox={`0 0 ${box.w} ${box.h}`} fill="none">
          <defs>
            <linearGradient id="obsidian-trail-line" x1="0" y1="0" x2="0.3" y2="1">
              <stop offset="0%" style={{ stopColor: "var(--electric)" }} />
              <stop offset="55%" style={{ stopColor: "var(--electric)" }} />
              <stop offset="100%" style={{ stopColor: "var(--gold)" }} />
            </linearGradient>
            <radialGradient id="obsidian-trail-halo">
              <stop offset="0%" style={{ stopColor: "var(--electric)", stopOpacity: 0.5 }} />
              <stop offset="60%" style={{ stopColor: "var(--electric)", stopOpacity: 0.12 }} />
              <stop offset="100%" style={{ stopColor: "var(--electric)", stopOpacity: 0 }} />
            </radialGradient>
          </defs>

          {/* The route ahead — barely there, but enough to hint where the line
              is heading before it gets drawn. */}
          <path d={d} stroke="currentColor" strokeWidth={1.5} className="text-white/[0.055]" />

          {waypoints.map((point, i) => (
            <g
              key={point.t}
              transform={`translate(${point.x} ${point.y})`}
              style={{ opacity: 0, willChange: "opacity, transform" }}
            >
              <g
                ref={(node) => {
                  nodesRef.current[i] = node;
                }}
                style={{ opacity: 0, willChange: "opacity, transform" }}
              >
                <circle r={13} fill="url(#obsidian-trail-halo)" />
                <circle
                  r={5}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1}
                  className="text-[color:var(--electric)]/50"
                />
                <rect
                  x={-2.2}
                  y={-2.2}
                  width={4.4}
                  height={4.4}
                  transform="rotate(45)"
                  className="fill-[color:var(--silver)]"
                />
              </g>
            </g>
          ))}

          <path
            ref={drawRef}
            d={d}
            stroke="url(#obsidian-trail-line)"
            strokeWidth={2}
            strokeLinecap="round"
            style={{
              filter: "drop-shadow(0 0 8px oklch(0.72 0.17 245 / 0.5))",
              willChange: "stroke-dashoffset",
            }}
          />

          {/* The obsidian gem riding the leading edge. */}
          <g ref={headRef} style={{ opacity: 0, willChange: "transform, opacity" }}>
            <circle r={26} fill="url(#obsidian-trail-halo)" className="animate-pulse-glow" />
            <rect
              x={-5.5}
              y={-5.5}
              width={11}
              height={11}
              rx={1.5}
              transform="rotate(45)"
              className="fill-[color:var(--silver)]"
              style={{ filter: "drop-shadow(0 0 8px oklch(0.72 0.17 245 / 0.9))" }}
            />
          </g>
        </svg>
      )}
    </div>
  );
}
