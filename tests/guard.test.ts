// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { install, type Guard, type SpikeInfo } from '../src/guard';

let guard: Guard | undefined;
let canvas: HTMLElement;
/** Movements the game's own listener on the canvas received, as [type, dx, dy]. */
let seen: [string, number, number][];

const setLock = (el: Element | null): void => {
  Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => el });
  document.dispatchEvent(new Event('pointerlockchange'));
};

/** The events' clock in ms: each movement comes `after` ms after the one before, 7 ms (a frame at 143 Hz) unless told. */
let clock = 0;

const move = (dx: number, dy: number, { type = 'mousemove', pointerType = 'mouse', after = 7 } = {}): void => {
  const init = { movementX: dx, movementY: dy, bubbles: true };
  const event = type.startsWith('pointer') ? new PointerEvent(type, { ...init, pointerType }) : new MouseEvent(type, init);
  Object.defineProperty(event, 'timeStamp', { value: (clock += after) });
  canvas.dispatchEvent(event);
};

/** Resize the page, as happy-dom allows. */
const setViewport = (width: number, height: number): void =>
  (window as unknown as { happyDOM: { setViewport(size: { width: number; height: number }): void } }).happyDOM.setViewport({
    width,
    height,
  });

beforeEach(() => {
  document.body.innerHTML = '<canvas></canvas>';
  canvas = document.querySelector('canvas')!;
  seen = [];
  for (const type of ['mousemove', 'pointermove']) {
    canvas.addEventListener(type, (e) => seen.push([type, (e as MouseEvent).movementX, (e as MouseEvent).movementY]));
  }
  setLock(canvas);
});

afterEach(() => {
  guard?.uninstall();
  guard = undefined;
  setLock(null);
  setViewport(1024, 768);
});

describe('install', () => {
  // the page is 1024 x 768 unless a test resizes it; a jump back to the centre is about 35% of it

  it("stops a fake jump before the game's listener sees it, and lets real movements through", () => {
    guard = install();
    move(3, 4);
    move(10, 0);
    move(360, 0, { after: 0.5 });
    move(5, 0);
    expect(seen).toEqual([
      ['mousemove', 3, 4],
      ['mousemove', 10, 0],
      ['mousemove', 5, 0],
    ]);
    expect(guard.stats.mousemove).toEqual({ dropped: 1, recentred: 1, max: 360 });
  });

  it('leaves every movement alone while the pointer is not locked', () => {
    guard = install();
    setLock(null);
    move(10, 0);
    move(360, 0, { after: 0.5 });
    expect(seen).toEqual([
      ['mousemove', 10, 0],
      ['mousemove', 360, 0],
    ]);
  });

  it('guards pointermove and mousemove each on their own', () => {
    guard = install();
    move(2, 0, { type: 'pointermove' });
    move(2, 0, { type: 'mousemove', after: 0 });
    move(360, 0, { type: 'pointermove', after: 0.5 });
    move(360, 0, { type: 'mousemove', after: 0 });
    expect(seen.map(([type, dx]) => `${type} ${dx}`)).toEqual(['pointermove 2', 'mousemove 2']);
    expect(guard.stats.pointermove.dropped).toBe(1);
    expect(guard.stats.mousemove.dropped).toBe(1);
  });

  it('ignores touch and pen, which cannot be pointer-locked', () => {
    guard = install();
    move(2, 0, { type: 'pointermove' });
    move(360, 0, { type: 'pointermove', pointerType: 'touch', after: 0.5 });
    move(10, 0, { type: 'pointermove' });
    expect(seen.map(([, dx]) => dx)).toEqual([2, 360, 10]);
    expect(guard.stats.pointermove.dropped).toBe(0);
  });

  it('starts afresh on every lock, where a jump from the click to the centre shows up as the first movement', () => {
    guard = install();
    move(10, 0);
    setLock(canvas);
    move(-430, 0, { after: 300 }); // dropped: the cursor was 430 px right of the centre when the lock began
    move(20, 0);
    setLock(canvas);
    move(52, 0, { after: 300 }); // a real first movement
    expect(seen.map(([, dx]) => dx)).toEqual([10, 20, 52]);
    expect(guard.stats.mousemove.recentred).toBe(1);
  });

  it('tells onSpike what it dropped and why', () => {
    const spikes: SpikeInfo[] = [];
    guard = install({ onSpike: (info) => spikes.push(info) });
    move(0, 1);
    move(-600, 800, { after: 0.5 });
    move(0, 1);
    move(2000, 0);
    expect(spikes.map((s) => [s.dx, s.dy, s.reason])).toEqual([
      [-600, 800, 'speed'],
      [2000, 0, 'speed'],
    ]);
    expect(spikes[0]).toMatchObject({ type: 'mousemove', size: 1000 });
    expect(spikes[0].event).toBeInstanceOf(MouseEvent);
    move(0, 1);
    move(0, 290, { after: 0.5 });
    expect(spikes[2]).toMatchObject({ dy: 290, reason: 'recentre' });
  });

  it('takes the speed check limits from its options', () => {
    guard = install({ threshold: 2000 });
    move(0, 1);
    move(1500, 0);
    expect(seen).toHaveLength(2);
  });

  it('recognises the jump back to the centre however large or small the page is', () => {
    guard = install();
    setViewport(527, 307);
    move(34, 0);
    move(34, 0);
    move(190, 0, { after: 0.5 }); // 36% of 527 px
    setViewport(1536, 703);
    move(50, 0);
    move(210, 0); // a real fast movement
    move(1, 2);
    move(1, 246, { after: 0.5 }); // 35% of 703 px
    expect(seen.map(([, dx, dy]) => [dx, dy])).toEqual([[34, 0], [34, 0], [50, 0], [210, 0], [1, 2]]);
    expect(guard.stats.mousemove.recentred).toBe(2);
  });

  it('takes the page size from its options', () => {
    const turn = () => {
      move(600, 0);
      move(600, 0);
      move(700, 0, { after: 0.5 }); // 68% of the real page, 35% of a page 2000 px wide
    };
    guard = install();
    turn();
    expect(seen).toHaveLength(3);
    guard.uninstall();
    seen = [];
    guard = install({ page: () => ({ width: 2000, height: 1000 }) });
    turn();
    expect(seen).toHaveLength(2);
  });

  it('guards only the event types it is given', () => {
    guard = install({ events: ['pointermove'] });
    move(0, 1);
    move(0, 290, { after: 0.5 });
    expect(seen).toHaveLength(2);
    expect(guard.stats.mousemove).toBeUndefined();
  });

  it('stops guarding once uninstalled', () => {
    guard = install();
    guard.uninstall();
    move(0, 1);
    move(0, 290, { after: 0.5 });
    expect(seen).toHaveLength(2);
  });
});
