import { useEffect, useRef, useState } from "react";

export interface FrameSequence {
  /** Stable array of `<img>` elements, index-aligned with the frame sequence. */
  images: HTMLImageElement[];
  /** `true` once every frame has settled (loaded or failed) at least once. */
  loaded: boolean;
}

/**
 * Preloads `count` frames named `frame-001.jpg`, `frame-002.jpg`, ... from
 * `basePath`, in parallel, and reports back once all of them have settled.
 *
 * The images are decoded but never attached to the DOM — the scrub hook reads
 * them straight out of `images` and draws them into a canvas, so there's no
 * layout cost to keeping all of them around.
 *
 * A frame that fails to load still counts toward "loaded" (its `complete` flag
 * stays `false`, and the draw step skips it) rather than blocking the sequence
 * forever on one bad asset.
 */
export function useFrameSequence(basePath: string, count: number, pad = 3): FrameSequence {
  const imagesRef = useRef<HTMLImageElement[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || count <= 0) return;

    let cancelled = false;
    let settled = 0;
    setLoaded(false);

    const images = Array.from({ length: count }, (_, i) => {
      const img = new Image();
      img.decoding = "async";
      const onSettle = () => {
        if (cancelled) return;
        settled += 1;
        if (settled === count) setLoaded(true);
      };
      img.onload = onSettle;
      img.onerror = onSettle;
      img.src = `${basePath}/frame-${String(i + 1).padStart(pad, "0")}.jpg`;
      return img;
    });
    imagesRef.current = images;

    return () => {
      cancelled = true;
      // Drop listeners and abort in-flight decodes for images this effect owns.
      for (const img of images) {
        img.onload = null;
        img.onerror = null;
        img.src = "";
      }
    };
  }, [basePath, count, pad]);

  return { images: imagesRef.current, loaded };
}
