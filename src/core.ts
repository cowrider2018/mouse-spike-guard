/**
 * The spike filter itself: plain numbers in, keep-or-drop out. No DOM, no clock of its own, so it runs anywhere and
 * ports to any language in a few lines.
 *
 * Under pointer lock, browsers (Chrome on Windows especially) can slip one huge bogus movement into the middle of a
 * turn, which spins a camera round in a single frame. A real fast flick builds up movement by movement; a fake jump
 * appears all at once, many times larger than the movement just before it. So a movement is dropped when it is both
 *   - larger than `threshold` px, and
 *   - more than `ratio` times the previous movement, where a previous movement older than `calmMs` counts as 0.
 * A dropped movement still becomes "the previous movement": if the hand really is that fast, the next one passes.
 */

export interface SpikeOptions {
  /** Movements up to this many px are never dropped. Default 300. */
  threshold?: number;
  /** A movement is suspect only when it is more than `ratio` times the previous one. Default 6. */
  ratio?: number;
  /** A previous movement older than this many ms means the hand was still: it counts as 0. Default 100. */
  calmMs?: number;
}

export const DEFAULTS: Readonly<Required<SpikeOptions>> = Object.freeze({ threshold: 300, ratio: 6, calmMs: 100 });

/**
 * Is a movement of `size` px a lone fake jump, given the previous movement was `prev` px, `gap` ms earlier?
 * Pass `gap` = Infinity when there was no previous movement.
 */
export function isSpike(size: number, prev: number, gap: number, options: SpikeOptions = DEFAULTS): boolean {
  const { threshold, ratio, calmMs } = withDefaults(options);
  return size > threshold && size > ratio * (gap < calmMs ? prev : 0);
}

/** How many movements were dropped, and the largest of them in px. */
export interface SpikeStats {
  dropped: number;
  max: number;
}

export interface SpikeFilter {
  /**
   * Feed one movement; returns true to keep it, false to drop it.
   * `time` is in ms on any clock that only moves forward (an event's `timeStamp`, `performance.now()`, a frame clock).
   */
  accept(dx: number, dy: number, time: number): boolean;
  /** Forget the previous movement, as after the pointer was (re)locked: the next large movement counts as out of stillness. */
  reset(): void;
  readonly stats: Readonly<SpikeStats>;
}

/** A filter that remembers the previous movement for you. Use one per stream of movements (per event type). */
export function createSpikeFilter(options: SpikeOptions = {}): SpikeFilter {
  const opts = withDefaults(options);
  const stats: SpikeStats = { dropped: 0, max: 0 };
  let prev = 0;
  let prevAt = -Infinity;
  return {
    accept(dx, dy, time) {
      const size = Math.hypot(dx, dy) || 0; // a missing coordinate must not poison the previous movement with NaN
      const fake = isSpike(size, prev, time - prevAt, opts);
      prev = size;
      prevAt = time;
      if (fake) {
        stats.dropped++;
        stats.max = Math.max(stats.max, size);
      }
      return !fake;
    },
    reset() {
      prev = 0;
      prevAt = -Infinity;
    },
    stats,
  };
}

function withDefaults(options: SpikeOptions): Required<SpikeOptions> {
  return {
    threshold: options.threshold ?? DEFAULTS.threshold,
    ratio: options.ratio ?? DEFAULTS.ratio,
    calmMs: options.calmMs ?? DEFAULTS.calmMs,
  };
}
