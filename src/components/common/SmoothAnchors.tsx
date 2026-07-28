import { useEffect } from "react";

import { EASE_PREMIUM, gsap } from "@/lib/gsap";

/** Clearance for the fixed navbar so anchored headings aren't tucked under it. */
const NAV_OFFSET_PX = 88;

const DURATION_S = 1.1;

/**
 * Replaces CSS `scroll-behavior: smooth` with a GSAP-driven scroll.
 *
 * Two reasons this is worth the extra component:
 *
 * 1. The browser's native smooth scroll animates on its own timeline, which
 *    conflicts with the hero's pinned ScrollTrigger and shows up as jitter.
 *    ScrollToPlugin scrolls through GSAP's ticker, so scrubbed sections stay in
 *    lockstep.
 * 2. It lets us offset for the fixed navbar, which CSS smooth scroll can't do
 *    without `scroll-margin-top` on every single target.
 *
 * Delegated from a single document listener, so adding links anywhere in the
 * tree needs no wiring. Respects reduced-motion by jumping instantly.
 */
export function SmoothAnchors() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      // Let the browser handle modified clicks (new tab, download, …).
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const anchor = (event.target as Element | null)?.closest?.<HTMLAnchorElement>("a[href]");
      if (!anchor || anchor.target === "_blank") return;

      const href = anchor.getAttribute("href");
      if (!href?.startsWith("#")) return;

      // `href="#"` is the logo's "back to top" affordance.
      const target = href === "#" ? null : document.querySelector(href);
      if (href !== "#" && !target) return;

      event.preventDefault();

      const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const destination = target ? { y: target, offsetY: NAV_OFFSET_PX } : 0;

      gsap.to(window, {
        scrollTo: destination,
        duration: prefersReduced ? 0 : DURATION_S,
        ease: EASE_PREMIUM,
        overwrite: true,
      });
    };

    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return null;
}
