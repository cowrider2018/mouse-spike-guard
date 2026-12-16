/**
 * The spike filter itself: plain numbers in, keep-or-drop out. No DOM, no clock of its own, so it runs anywhere and
 * ports to any language in a few lines.
 *
 * Under pointer lock, browsers (Chrome on Windows especially) can slip one huge bogus movement into the middle of a
 * turn, which spins a camera round in a single frame. A real fast flick builds up movement by movement; a fake jump
 * appears all at once, many times larger than the movement just before it. A fake jump also runs along one axis, so
 * the axes are judged separately: a vertical jump in the middle of a horizontal turn stands out on its own axis but
 * not in the combined length. A movement is therefore dropped when, along either axis, it is both
 *   - larger than that axis's `threshold` px, and
 *   - more than `ratio` times the previous movement along that axis, where a previous movement older than `calmMs`
 *     counts as 0.
 * A dropped movement still becomes "the previous movement": if the hand really is that fast, the next one passes.
 */

/** A limit in px for each axis. */
export interface AxisLimits {
  x: number;
  y: number;
}

/** The size of a page in px; 0 where it is unknown. */
export interface PageSize {
  width: number;
  height: number;
}

/**
 * Movements up to this many px along an axis are never dropped. Either one number for both axes, a limit per axis,
 * or a function that is asked on every movement, so that the limits can follow something that changes, such as the
 * window's size.
 */
export type Threshold = number | AxisLimits | (() => AxisLimits);

/** The rule for a single axis, as isSpike applies it. */
export interface RuleOptions {
  /** Movements up to this many px are never dropped. Default 300. */
  threshold?: number;
  /** A movement is suspect only when it is more than `ratio` times the previous one. Default 6. */
  ratio?: number;
  /** A previous movement older than this many ms means the hand was still: it counts as 0. Default 100. */
  calmMs?: number;
}

export interface SpikeOptions extends Omit<RuleOptions, 'threshold'> {
  /** Movements up to this many px along an axis are never dropped. Default 300 on both axes. */
  threshold?: Threshold;
}

export const DEFAULTS: Readonly<Required<RuleOptions>> = Object.freeze({ threshold: 300, ratio: 6, calmMs: 100 });

/**
 * Is a movement of `size` px along one axis a lone fake jump, given the previous movement along that axis was `prev`
 * px, `gap` ms earlier? Pass `gap` = Infinity when there was no previous movement.
 */
export function isSpike(size: number, prev: number, gap: number, options: RuleOptions = DEFAULTS): boolean {
  return rule(
    size,
    prev,
    gap,
    options.threshold ?? DEFAULTS.threshold,
    options.ratio ?? DEFAULTS.ratio,
    options.calmMs ?? DEFAULTS.calmMs,
  );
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
  const ratio = options.ratio ?? DEFAULTS.ratio;
  const calmMs = options.calmMs ?? DEFAULTS.calmMs;
  const limits = toLimits(options.threshold ?? DEFAULTS.threshold);
  const stats: SpikeStats = { dropped: 0, max: 0 };
  let prevX = 0;
  let prevY = 0;
  let prevAt = -Infinity;
  return {
    accept(dx, dy, time) {
      // a missing coordinate must not poison the previous movement with NaN
      const x = Math.abs(dx) || 0;
      const y = Math.abs(dy) || 0;
      const gap = time - prevAt;
      const limit = limits();
      const fake = rule(x, prevX, gap, limit.x, ratio, calmMs) || rule(y, prevY, gap, limit.y, ratio, calmMs);
      prevX = x;
      prevY = y;
      prevAt = time;
      if (fake) {
        stats.dropped++;
        stats.max = Math.max(stats.max, Math.hypot(x, y));
      }
      return !fake;
    },
    reset() {
      prevX = 0;
      prevY = 0;
      prevAt = -Infinity;
    },
    stats,
  };
}

function rule(size: number, prev: number, gap: number, threshold: number, ratio: number, calmMs: number): boolean {
  return size > threshold && size > ratio * (gap < calmMs ? prev : 0);
}

function toLimits(threshold: Threshold): () => AxisLimits {
  if (typeof threshold === 'function') return threshold;
  const fixed = typeof threshold === 'number' ? { x: threshold, y: threshold } : { x: threshold.x, y: threshold.y };
  return () => fixed;
}
