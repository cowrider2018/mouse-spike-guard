/**
 * The drop-in guard: stops fake jumps before any of the game's own listeners see them, so the game needs no change.
 *
 * It listens on the window in the capture phase, which runs before every listener on the document or an element
 * (Three.js, Babylon, Phaser, PlayCanvas, Unity and Godot web builds alike), and calls stopImmediatePropagation on a
 * movement the spike filter drops. It only acts while the pointer is locked, so hover and UI are never touched.
 * The one listener it cannot get ahead of is a capture listener on the window added before it: install it first.
 *
 * Unless a threshold is given, the limits follow the size of the page (see view.ts), since a fake jump does too.
 */
import { createSpikeFilter, type SpikeFilter, type SpikeOptions, type SpikeStats, type Threshold } from './core.js';
import { rawInputForAllLocks } from './lock.js';
import { viewThreshold } from './view.js';

/** What onSpike is told about a dropped movement. */
export interface SpikeInfo {
  /** The event type, such as 'pointermove' or 'mousemove'. */
  type: string;
  dx: number;
  dy: number;
  /** Length of the movement in px. */
  size: number;
  event: MouseEvent;
}

export interface GuardOptions extends SpikeOptions {
  /**
   * Movements up to this many px along an axis are never dropped. Default: viewThreshold(target), a quarter of the
   * page's width and height, between 100 and 300 px.
   */
  threshold?: Threshold;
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

export const DEFAULT_EVENTS: readonly string[] = Object.freeze(['pointermove', 'mousemove']);

/** Start guarding the window. Install it before the game adds its own input listeners. */
export function install(options: GuardOptions = {}): Guard {
  const win = options.target ?? window;
  const doc = win.document;
  const types = options.events ?? DEFAULT_EVENTS;
  const threshold = options.threshold ?? viewThreshold(win);
  // one filter per event type: pointermove and mousemove report the same movement, and must not see each other's
  const filters = new Map<string, SpikeFilter>();
  const stats: Record<string, SpikeStats> = {};
  for (const type of types) {
    const filter = createSpikeFilter({ ...options, threshold });
    filters.set(type, filter);
    stats[type] = filter.stats;
  }

  const onMove = (e: Event): void => {
    if (!doc.pointerLockElement) return;
    const pointerType = (e as PointerEvent).pointerType;
    if (pointerType && pointerType !== 'mouse') return;
    const m = e as MouseEvent;
    const dx = m.movementX || 0;
    const dy = m.movementY || 0;
    if (filters.get(e.type)!.accept(dx, dy, e.timeStamp)) return;
    e.stopImmediatePropagation();
    options.onSpike?.({ type: e.type, dx, dy, size: Math.hypot(dx, dy), event: m });
  };
  // a fresh lock starts from stillness: movements from before it say nothing about the ones after
  const onLockChange = (): void => {
    for (const filter of filters.values()) filter.reset();
  };

  for (const type of types) win.addEventListener(type, onMove, true);
  doc.addEventListener('pointerlockchange', onLockChange);
  const restoreLock = options.rawInput ? rawInputForAllLocks(win) : undefined;

  let installed = true;
  return {
    stats,
    uninstall() {
      if (!installed) return;
      installed = false;
      for (const type of types) win.removeEventListener(type, onMove, true);
      doc.removeEventListener('pointerlockchange', onLockChange);
      restoreLock?.();
    },
  };
}
