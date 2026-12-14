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

const move = (dx: number, dy: number, type = 'mousemove', pointerType = 'mouse'): void => {
  const init = { movementX: dx, movementY: dy, bubbles: true };
  canvas.dispatchEvent(
    type.startsWith('pointer') ? new PointerEvent(type, { ...init, pointerType }) : new MouseEvent(type, init),
  );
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
  it("stops a fake jump before the game's listener sees it, and lets real movements through", () => {
    guard = install();
    move(3, 4);
    move(1500, 20);
    move(5, 0);
    expect(seen).toEqual([
      ['mousemove', 3, 4],
      ['mousemove', 5, 0],
    ]);
    expect(guard.stats.mousemove).toEqual({ dropped: 1, max: Math.hypot(1500, 20) });
  });

  it('leaves every movement alone while the pointer is not locked', () => {
    guard = install();
    setLock(null);
    move(1500, 0);
    expect(seen).toEqual([['mousemove', 1500, 0]]);
  });

  it('guards pointermove and mousemove each on their own', () => {
    guard = install();
    move(2, 0, 'pointermove');
    move(2, 0, 'mousemove');
    move(900, 0, 'pointermove');
    move(900, 0, 'mousemove');
    expect(seen.map(([type, dx]) => `${type} ${dx}`)).toEqual(['pointermove 2', 'mousemove 2']);
    expect(guard.stats.pointermove.dropped).toBe(1);
    expect(guard.stats.mousemove.dropped).toBe(1);
  });

  it('ignores touch and pen, which cannot be pointer-locked', () => {
    guard = install();
    move(2, 0, 'pointermove');
    move(2000, 0, 'pointermove', 'touch');
    move(10, 0, 'pointermove');
    expect(seen.map(([, dx]) => dx)).toEqual([2, 2000, 10]);
    expect(guard.stats.pointermove.dropped).toBe(0);
  });

  it('starts from stillness again after every lock change', () => {
    guard = install();
    move(0, 2);
    move(0, 900); // dropped
    move(0, 900); // the hand really is that fast
    setLock(canvas);
    move(0, 900); // first after a relock
    expect(seen.map(([, , dy]) => dy)).toEqual([2, 900]);
    expect(guard.stats.mousemove.dropped).toBe(2);
  });

  it('reports each dropped movement to onSpike', () => {
    const spikes: SpikeInfo[] = [];
    guard = install({ onSpike: (info) => spikes.push(info) });
    move(0, 1);
    move(-600, 800);
    expect(spikes).toHaveLength(1);
    expect(spikes[0]).toMatchObject({ type: 'mousemove', dx: -600, dy: 800, size: 1000 });
    expect(spikes[0].event).toBeInstanceOf(MouseEvent);
  });

  it('takes the filter limits from its options', () => {
    guard = install({ threshold: 2000 });
    move(0, 1);
    move(1500, 0);
    expect(seen).toHaveLength(2);
  });

  it('sets its limits from the size of the page, so a small window catches a small fake jump', () => {
    guard = install();
    setViewport(527, 307);
    move(2, 0);
    move(210, 0); // a jump of about 35% of 527 px
    setViewport(1536, 703);
    move(2, 0);
    move(210, 0); // a real fast movement in a large window
    move(1, 2);
    move(1, 246); // a vertical jump of about 35% of 703 px
    expect(seen.map(([, dx, dy]) => [dx, dy])).toEqual([[2, 0], [2, 0], [210, 0], [1, 2]]);
  });

  it('guards only the event types it is given', () => {
    guard = install({ events: ['pointermove'] });
    move(0, 1, 'mousemove');
    move(1500, 0, 'mousemove');
    expect(seen).toHaveLength(2);
    expect(guard.stats.mousemove).toBeUndefined();
  });

  it('stops guarding once uninstalled', () => {
    guard = install();
    guard.uninstall();
    move(0, 1);
    move(1500, 0);
    expect(seen).toHaveLength(2);
  });
});
