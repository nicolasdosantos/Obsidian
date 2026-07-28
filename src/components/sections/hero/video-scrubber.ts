/**
 * Scroll-locked video playback controller.
 *
 * ## Why this isn't a plain `currentTime = progress * duration` scrub
 *
 * `public/Car.mp4` (like most generated footage) carries a **single keyframe**:
 * every one of its 142 frames after the first is inter-coded. That makes random
 * seeking expensive — the decoder has to walk from frame 0 on every seek — so
 * assigning `currentTime` once per scroll event drops frames badly.
 *
 * Instead this controller treats the scroll position as a *setpoint* and drives
 * the footage toward it with a proportional controller on `playbackRate`:
 * the further behind the footage is, the faster it runs. Playback stays forward
 * and continuous (the decoder's fast path, hardware accelerated, 60fps), the
 * clip visually tracks the scroll, and the only case that ever seeks is
 * scrolling back up — which no `<video>` element can do by playing.
 *
 * Steady state at natural speed leaves the footage ~0.3s behind the setpoint,
 * which reads as camera momentum rather than lag.
 */

/** Park the playhead just short of the end so `ended` never fires. */
const END_GUARD_S = 0.05;

/** Above this drift we jump instead of playing — the gap is too wide to close. */
const CATCH_UP_DRIFT_S = 1.1;

/** Below this (negative) drift the user is scrolling up, so we have to seek. */
const REWIND_DRIFT_S = 0.14;

/** Seeks re-decode from frame 0 on this clip, so rate-limit them hard. */
const REWIND_THROTTLE_MS = 110;

/** Hysteresis band: start playing above, stop below, hold state in between. */
const PLAY_DRIFT_S = 0.045;
const PAUSE_DRIFT_S = 0.012;

/** playbackRate = drift * gain, clamped. Gain sets how tightly it tracks. */
const RATE_GAIN = 3.2;
const RATE_MIN = 0.1;
const RATE_MAX = 2.5;

export interface VideoScrubberOptions {
  /** Fires once, the first time the footage actually starts moving. */
  onSequenceStart?: () => void;
  /** Fires once, when the footage reaches its final frame. */
  onSequenceEnd?: () => void;
}

export interface VideoScrubber {
  /** Called from ScrollTrigger's onUpdate with a 0..1 progress value. */
  setProgress: (progress: number) => void;
  destroy: () => void;
}

const clamp = (value: number, min: number, max: number) =>
  value < min ? min : value > max ? max : value;

export function createVideoScrubber(
  video: HTMLVideoElement,
  { onSequenceStart, onSequenceEnd }: VideoScrubberOptions = {},
): VideoScrubber {
  let targetProgress = 0;
  let frame = 0;
  let lastRewindAt = 0;
  let started = false;
  let ended = false;
  let destroyed = false;

  const schedule = () => {
    if (destroyed || frame) return;
    frame = requestAnimationFrame(tick);
  };

  const play = () => {
    if (!video.paused) return;
    // A muted video can always be played programmatically, but the promise
    // still rejects if a seek interrupts it — that's benign here.
    void video.play().catch(() => {});
    if (!started) {
      started = true;
      onSequenceStart?.();
    }
  };

  const pause = () => {
    if (!video.paused) video.pause();
  };

  const seek = (time: number) => {
    // Deliberately not `fastSeek()`: with one keyframe in the file it would
    // snap the playhead back to frame 0.
    video.currentTime = time;
  };

  function tick(now: number) {
    frame = 0;
    if (destroyed) return;

    const { duration } = video;
    if (!Number.isFinite(duration) || duration <= 0) {
      // Metadata hasn't landed yet — keep idling until it does.
      schedule();
      return;
    }

    const maxTime = Math.max(0, duration - END_GUARD_S);
    const target = clamp(targetProgress, 0, 1) * maxTime;
    const drift = target - video.currentTime;

    if (drift < -REWIND_DRIFT_S) {
      if (now - lastRewindAt > REWIND_THROTTLE_MS) {
        lastRewindAt = now;
        pause();
        seek(target);
        ended = false;
      }
      schedule();
      return;
    }

    if (drift > CATCH_UP_DRIFT_S) {
      pause();
      seek(target);
      if (!started) {
        started = true;
        onSequenceStart?.();
      }
      schedule();
      return;
    }

    if (drift > PLAY_DRIFT_S) {
      video.playbackRate = clamp(drift * RATE_GAIN, RATE_MIN, RATE_MAX);
      play();
      schedule();
      return;
    }

    if (drift < PAUSE_DRIFT_S) {
      pause();
      if (!ended && target >= maxTime - PLAY_DRIFT_S) {
        ended = true;
        onSequenceEnd?.();
      }
    }

    // Footage matches the scroll setpoint. Once it's parked there, stop the
    // loop entirely — `setProgress` restarts it on the next scroll update.
    if (video.paused) return;
    schedule();
  }

  return {
    setProgress(progress) {
      targetProgress = progress;
      schedule();
    },
    destroy() {
      destroyed = true;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      pause();
    },
  };
}

/**
 * Forces the decoder to produce the first frame so the hero never shows an
 * empty box. iOS in particular won't paint anything until playback has been
 * attempted, so we start and immediately stop.
 */
export function primeFirstFrame(video: HTMLVideoElement) {
  const settle = () => {
    video.pause();
    if (video.currentTime > 0.05) video.currentTime = 0;
  };
  void video
    .play()
    .then(settle)
    .catch(() => settle());
}
