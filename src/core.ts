/**
 * The spike filter itself: plain numbers in, keep-or-drop out. No DOM, no clock of its own, so it runs anywhere and
 * ports to any language in a few lines.
 *
 * Under pointer lock, Chrome keeps the hidden cursor inside the page by moving it back to the centre whenever it comes
 * within 15% of an edge, and now and then reports that move as mouse movement: the camera spins round in one frame.
 * Such a movement is the distance from the cursor to the centre, so along the axis that set it off it is at least a
 * third of the page's width or height. Chrome sends it within a couple of milliseconds of the movement before it, or
 * as the first movement of a lock when the player clicks near an edge while the mouse is moving.
 *
 * Real movement arrives once a frame, and the few real movements that follow another within 2 ms (right after Chrome
 * moves the cursor back) are small: no hand crosses a third of the page in 2 ms. So the filter drops a movement when,
 * along either axis, it is at least a third of the page, and it is the first of a lock or comes within 2 ms of the
 * one before. It needs no limits on how fast players move, which is what lets it keep every real flick, at any frame
 * rate.
 */

/** The size of a page in px; 0 where it is unknown. */
export interface PageSize {
  width: number;
  height: number;
}

export interface SpikeOptions {
  /** The page's size, asked whenever a movement could be a jump back to the centre. In a browser, pageSize() gives it. */
  page: () => PageSize;
}

/** How many movements were dropped, and the largest of them in px. */
export interface SpikeStats {
  dropped: number;
  max: number;
}

export interface SpikeFilter {
  /**
   * Feed one movement as it arrives; returns true to keep it, false to drop it. `time` is in ms on a clock precise to
   * a fraction of a millisecond that only moves forward, such as the event's `timeStamp`. A frame's time will not do:
   * the jump is recognised by arriving within 2 ms of the movement before it.
   */
  accept(dx: number, dy: number, time: number): boolean;
  /** Start afresh, as after the pointer was (re)locked: the next movement is the first of a lock. */
  reset(): void;
  readonly stats: Readonly<SpikeStats>;
}

/** A jump back to the centre is at least this share of the page along its axis (from 15% inside the edge: 35%). */
const MIN_SHARE = 0.33;
/** ...and comes less than this many ms after the movement before it. */
const BURST_MS = 2;

/** A filter that remembers the movement before for you. Use one per stream of movements (per event type). */
export function createSpikeFilter(options: SpikeOptions): SpikeFilter {
  const page = options.page;
  const stats: SpikeStats = { dropped: 0, max: 0 };
  let prevAt = -Infinity;

  const covers = (size: number, pageSide: number): boolean => pageSide > 0 && size >= MIN_SHARE * pageSide;

  return {
    accept(dx, dy, time) {
      // a missing coordinate must not poison the result with NaN
      const x = Math.abs(dx) || 0;
      const y = Math.abs(dy) || 0;
      const soon = prevAt === -Infinity || time - prevAt < BURST_MS;
      // a dropped movement still counts as the one before: fake jumps often come in pairs
      prevAt = time;
      if (!soon) return true;
      const { width, height } = page();
      if (!covers(x, width) && !covers(y, height)) return true;
      stats.dropped++;
      stats.max = Math.max(stats.max, Math.hypot(x, y));
      return false;
    },
    reset() {
      prevAt = -Infinity;
    },
    stats,
  };
}
