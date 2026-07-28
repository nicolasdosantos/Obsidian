import { gsap } from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";

/**
 * Central GSAP bootstrap.
 *
 * GSAP core is SSR-safe on import, but plugin registration and global config
 * touch the document, so everything below is gated on a browser environment.
 * Importing this module (instead of `gsap` directly) guarantees every consumer
 * gets the same registered plugin set and the same brand easing.
 */

/** Matches the `--ease-premium` cubic-bezier used across the CSS layer. */
export const EASE_PREMIUM = "obsidian.premium";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, ScrollToPlugin, CustomEase);

  // Register the site's signature ease once so GSAP timelines and CSS
  // transitions share an identical motion curve.
  CustomEase.create(EASE_PREMIUM, "M0,0 C0.16,1 0.3,1 1,1");

  // Mobile browsers fire a resize when the URL bar collapses during scroll.
  // Letting ScrollTrigger refresh on that resize makes pinned sections jump
  // mid-gesture, so we ignore it and only refresh on genuine orientation
  // changes / width changes.
  ScrollTrigger.config({ ignoreMobileResize: true });

  gsap.config({ nullTargetWarn: false });
}

export { gsap, ScrollTrigger, ScrollToPlugin, CustomEase };
