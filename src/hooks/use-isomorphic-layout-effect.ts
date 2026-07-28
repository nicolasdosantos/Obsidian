import { useEffect, useLayoutEffect } from "react";

/**
 * `useLayoutEffect` in the browser, `useEffect` on the server.
 *
 * GSAP setup must run before the first paint — otherwise the intro's starting
 * state (opacity 0, offset copy) is applied one frame *after* the content has
 * already been painted, which flashes. `useLayoutEffect` alone would log an SSR
 * warning under TanStack Start, hence the swap.
 */
export const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;
