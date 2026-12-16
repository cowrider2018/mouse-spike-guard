/**
 * The spike filter itself: plain numbers in, keep-or-drop out. No DOM, no clock of its own, so it runs anywhere and
 * ports to any language in a few lines.
 *
 * Under pointer lock, Chrome keeps the hidden cursor inside the page by moving it back to the centre whenever it comes
 * within 15% of an edge, and now and then reports that move as mouse movement: the camera spins round in one frame.
 * Two checks drop such movements; either is enough.
 *
 * The recentring check knows that cause. The fake movement is the distance from the cursor to the centre, so along
 * the axis that set it off it is a third to a half of the page's width or height; and it comes within a couple of
 * milliseconds of the movement before it, or as the first movement of a lock. A hand cannot cross a third of the
 * page in 2 ms, so this check needs no guessing. It runs only when it is given the page's size.
 *
 * The speed check is a backstop for fake movements of other causes. Along either axis, a movement larger than
 * `threshold` px is dropped when it is more than `ratio` times as fast as the fastest movement kept in the 20 ms
 * before the previous one. Speed is size over the time since the previous movement (at least 2 ms), so a stalled
 * frame that brings several frames' worth of real movement at once is not mistaken for a jump, and a tiny movement
 * between two large ones does not make the next large one look sudden. After `calmMs` without movement it starts
 * afresh and does not judge the first movement: out of stillness it cannot tell a flick from a fake. That movement
 * counts as having taken the shortest time, 2 ms, so the next frame of a flick has something to be compared with.
 *
 * Fake movements come in bursts within a millisecond, while a hand that really is that fast is still moving a frame
 * later. So a movement the speed check dropped vouches for the next one if that comes at least 3 ms after it.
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
 * For the speed check: movements up to this many px along an axis are never dropped. Either one number for both
 * axes, a limit per axis, or a function that is asked on every movement, so that the limits can follow something that
 * changes, such as the window's size.
 */
export type Threshold = number | AxisLimits | (() => AxisLimits);
export interface SpikeOptions {
    /** For the speed check: movements up to this many px along an axis are never dropped. Default 300 on both axes. */
    threshold?: Threshold;
    /** For the speed check: a movement is suspect only when it is more than `ratio` times as fast. Default 6. */
    ratio?: number;
    /** For the speed check: this many ms without movement means the hand was still. Default 100. */
    calmMs?: number;
    /**
     * The page's size, asked on every movement, for the recentring check. Without it only the speed check runs.
     * In a browser, pageSize() gives it.
     */
    page?: () => PageSize;
}
export declare const DEFAULTS: Readonly<{
    threshold: number;
    ratio: number;
    calmMs: number;
}>;
/** Why a movement was dropped: the browser's jump back to the centre, or a movement too sudden for a hand. */
export type SpikeReason = 'recentre' | 'speed';
/** How many movements were dropped, how many of them were jumps back to the centre, and the largest in px. */
export interface SpikeStats {
    dropped: number;
    recentred: number;
    max: number;
}
export interface SpikeFilter {
    /**
     * Feed one movement; returns true to keep it, false to drop it.
     * `time` is in ms on any clock that only moves forward (an event's `timeStamp`, `performance.now()`, a frame clock).
     */
    accept(dx: number, dy: number, time: number): boolean;
    /** As accept, but says why a movement is dropped; null keeps it. */
    check(dx: number, dy: number, time: number): SpikeReason | null;
    /** Start afresh, as after the pointer was (re)locked: the next movement is the first of a lock. */
    reset(): void;
    readonly stats: Readonly<SpikeStats>;
}
/** A filter that remembers the movements before for you. Use one per stream of movements (per event type). */
export declare function createSpikeFilter(options?: SpikeOptions): SpikeFilter;
