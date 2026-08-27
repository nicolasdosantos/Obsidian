/**
 * Small, dependency-free helpers for the canvas-based hero sequence.
 *
 * Kept separate from the scroll-scrub hook so the pure-math pieces (cover-fit,
 * range mapping, easing) can be reasoned about — and unit tested — without
 * touching DOM refs or GSAP.
 */

/**
 * Draws `image` into a `targetWidth`×`targetHeight` canvas with `object-fit:
 * cover` semantics: scaled up by the larger of the two axis ratios, then
 * centred, so the frame always fills the canvas with no letterboxing.
 *
 * `targetWidth`/`targetHeight` are expected to already be device-pixel sized
 * (i.e. CSS size × `devicePixelRatio`) — this function draws in canvas
 * coordinate space and has no opinion on DPR itself.
 */
export function drawCoverFrame(
  ctx: CanvasRenderingContext2D,
  targetWidth: number,
  targetHeight: number,
  image: HTMLImageElement,
  /** Focal point as a 0..1 fraction, `object-position`-style. Defaults to centred. */
  focal: { x: number; y: number } = { x: 0.5, y: 0.5 },
): void {
  const iw = image.naturalWidth;
  const ih = image.naturalHeight;
  if (iw === 0 || ih === 0 || targetWidth === 0 || targetHeight === 0) return;

  const scale = Math.max(targetWidth / iw, targetHeight / ih);
  const drawWidth = iw * scale;
  const drawHeight = ih * scale;
  const dx = (targetWidth - drawWidth) * focal.x;
  const dy = (targetHeight - drawHeight) * focal.y;

  ctx.clearRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(image, dx, dy, drawWidth, drawHeight);
}

/** Clamps `value` to the [min, max] range. */
export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

/**
 * Remaps `value` from the `[start, end]` progress window to `[0, 1]`, clamped.
 * `start` may be greater than `end` to run the mapping in reverse.
 */
export function mapRange(value: number, start: number, end: number): number {
  if (start === end) return value >= end ? 1 : 0;
  return clamp((value - start) / (end - start), 0, 1);
}

/** Classic Hermite smoothstep — eases both ends of a 0..1 input to 0..1. */
export function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}
