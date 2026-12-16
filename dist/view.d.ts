/**
 * The size of the page, which the spike filter needs. In Chrome on Windows, pointer lock keeps the hidden cursor inside
 * the page by moving it back to the centre whenever it comes within 15% of an edge, and that move is sometimes reported
 * as mouse movement, so a fake jump is at least a third of the page's width (horizontally) or height (vertically).
 *
 * The size that counts is the whole tab's page, not an iframe's. A game inside an iframe therefore reads the top
 * page's size where it may (same origin), and otherwise the browser window's outer size, which is a little larger.
 */
import type { PageSize } from './core.js';
/** The size of `win`'s page, read on every call: the tab's whole page, even from inside an iframe. */
export declare function pageSize(win?: Window): () => PageSize;
