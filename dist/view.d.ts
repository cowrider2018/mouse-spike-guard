/**
 * The size of the page, and limits that follow it. In Chrome on Windows, pointer lock keeps the hidden cursor inside
 * the page by moving it back to the centre whenever it comes within 15% of an edge, and that move is sometimes reported
 * as mouse movement. A fake jump is therefore about 35% of the page's width (horizontally) or height (vertically), so a
 * limit at a smaller share of the same size catches it however large or small the window is.
 *
 * The size that counts is the whole tab's page, not an iframe's. A game inside an iframe therefore reads the top
 * page's size where it may (same origin), and otherwise the browser window's outer size, which is a little larger.
 */
import type { AxisLimits, PageSize } from './core.js';
export interface ViewThresholdOptions {
    /** The share of the page's width and height that becomes the limit. Default 0.25, safely under a jump's 0.35. */
    share?: number;
    /** The limit never goes below this many px, so a tiny window does not drop real fast movements. Default 100. */
    min?: number;
    /** The limit never goes above this many px, so a large window guards as strictly as a fixed 300 px did. Default 300. */
    max?: number;
}
export declare const VIEW_DEFAULTS: Readonly<Required<ViewThresholdOptions>>;
/** The size of `win`'s page, read on every call: the tab's whole page, even from inside an iframe. */
export declare function pageSize(win?: Window): () => PageSize;
/** A threshold for createSpikeFilter or install that follows the size of `win`'s page, read on every movement. */
export declare function viewThreshold(win?: Window, options?: ViewThresholdOptions): () => AxisLimits;
