/**
 * Tiny cross-component signal bus for one-off app lifecycle moments.
 *
 * The intro overlay and the hero live in separate branches of the tree and have
 * no shared state, but the hero's fade-in has to wait for the overlay to clear.
 * A DOM event plus a latched flag keeps them decoupled while still working for
 * subscribers that mount late.
 */

const PRELOADER_DONE_EVENT = "obsidian:preloader-done";

let preloaderDone = false;

/** Called by the intro overlay the moment it starts dissolving. */
export function emitPreloaderDone() {
  if (preloaderDone) return;
  preloaderDone = true;
  window.dispatchEvent(new Event(PRELOADER_DONE_EVENT));
}

/**
 * Runs `listener` once the intro overlay is gone — synchronously if it already
 * is. Returns an unsubscribe function.
 */
export function onPreloaderDone(listener: () => void): () => void {
  if (preloaderDone) {
    listener();
    return () => {};
  }
  window.addEventListener(PRELOADER_DONE_EVENT, listener, { once: true });
  return () => window.removeEventListener(PRELOADER_DONE_EVENT, listener);
}
