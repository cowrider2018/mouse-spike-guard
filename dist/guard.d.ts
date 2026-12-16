/**
 * The drop-in guard: stops fake jumps before any of the game's own listeners see them, so the game needs no change.
 *
 * It listens on the window in the capture phase, which runs before every listener on the document or an element
 * (Three.js, Babylon, Phaser, PlayCanvas, Unity and Godot web builds alike), and calls stopImmediatePropagation on a
 * movement the spike filter drops. It only acts while the pointer is locked, so hover and UI are never touched.
 * The one listener it cannot get ahead of is a capture listener on the window added before it: install it first.
 *
 * Unless told otherwise, it reads the page's size (see view.ts): to recognise the browser's jump back to the centre,
 * and to set the speed check's limits, since a fake jump grows and shrinks with the page.
 */
import { type PageSize, type SpikeOptions, type SpikeReason, type SpikeStats, type Threshold } from './core.js';
/** What onSpike is told about a dropped movement. */
export interface SpikeInfo {
    /** The event type, such as 'pointermove' or 'mousemove'. */
    type: string;
    dx: number;
    dy: number;
    /** Length of the movement in px. */
    size: number;
    /** 'recentre' for the browser's jump back to the centre, 'speed' for a movement too sudden for a hand. */
    reason: SpikeReason;
    event: MouseEvent;
}
export interface GuardOptions extends SpikeOptions {
    /**
     * Movements up to this many px along an axis are never dropped. Default: viewThreshold(target), a quarter of the
     * page's width and height, between 100 and 300 px.
     */
    threshold?: Threshold;
    /** The page's size, for the recentring check. Default: pageSize(target), the tab's page. */
    page?: () => PageSize;
    /** The window to guard. Default: the global window. */
    target?: Window;
    /** The movement events to guard. Default: pointermove and mousemove. */
    events?: readonly string[];
    /** Called for every dropped movement, e.g. to log it. */
    onSpike?: (info: SpikeInfo) => void;
    /**
     * Ask for raw input on every pointer lock on the page, including the ones an engine requests itself, and lock
     * without it where the browser does not support it. In Chrome on Windows this removes the cause of the fake jumps,
     * since the browser then stops moving the hidden cursor back to the centre. It also turns off the system's mouse
     * acceleration, which changes how the mouse feels, so it is off by default.
     */
    rawInput?: boolean;
}
export interface Guard {
    /**
     * Dropped movements per event type. One fake jump usually arrives as both a pointermove and a mousemove, so look
     * at one type, not the sum.
     */
    readonly stats: Readonly<Record<string, Readonly<SpikeStats>>>;
    /** Stop guarding. */
    uninstall(): void;
}
export declare const DEFAULT_EVENTS: readonly string[];
/** Start guarding the window. Install it before the game adds its own input listeners. */
export declare function install(options?: GuardOptions): Guard;
