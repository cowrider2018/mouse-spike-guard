import { describe, expect, it } from 'vitest';
import { pageSize, viewThreshold } from '../src/view';

type Size = { innerWidth: number; innerHeight: number; outerWidth?: number; outerHeight?: number };

/** A stand-in top-level window. */
const topWindow = (size: Size) => {
  const win = { ...size } as Size & { top: unknown };
  win.top = win;
  return win as unknown as Window;
};

/** A stand-in window inside an iframe whose top page is `top`. */
const frameWindow = (size: Size, top: object) => ({ ...size, top }) as unknown as Window;

describe('pageSize', () => {
  it("reads the page's size on every call", () => {
    const win = topWindow({ innerWidth: 1536, innerHeight: 703 });
    const size = pageSize(win);
    expect(size()).toEqual({ width: 1536, height: 703 });
    (win as unknown as Size).innerWidth = 800;
    expect(size()).toEqual({ width: 800, height: 703 });
  });

  it('reads the top page from a same-origin iframe, and the outer window from a cross-origin one', () => {
    expect(pageSize(frameWindow({ innerWidth: 640, innerHeight: 360 }, { innerWidth: 1536, innerHeight: 703 }))()).toEqual({
      width: 1536,
      height: 703,
    });
    const blocked = {
      get innerWidth(): number {
        throw Object.assign(new Error('Blocked a frame from accessing a cross-origin frame.'), { name: 'SecurityError' });
      },
      innerHeight: 0,
    };
    const size = frameWindow({ innerWidth: 640, innerHeight: 360, outerWidth: 1550, outerHeight: 820 }, blocked);
    expect(pageSize(size)()).toEqual({ width: 1550, height: 820 });
  });
});

describe('viewThreshold', () => {
  it('takes a quarter of the page width and height, between 100 and 300 px', () => {
    expect(viewThreshold(topWindow({ innerWidth: 1536, innerHeight: 703 }))()).toEqual({ x: 300, y: 175.75 });
    expect(viewThreshold(topWindow({ innerWidth: 527, innerHeight: 307 }))()).toEqual({ x: 131.75, y: 100 });
  });

  it('follows the window as it is resized', () => {
    const win = topWindow({ innerWidth: 1536, innerHeight: 703 });
    const limits = viewThreshold(win);
    expect(limits().y).toBe(175.75);
    (win as unknown as Size).innerHeight = 500;
    expect(limits().y).toBe(125);
  });

  it('falls back to 300 px when the size is unknown', () => {
    expect(viewThreshold(topWindow({ innerWidth: 0, innerHeight: NaN }))()).toEqual({ x: 300, y: 300 });
  });

  it('uses the top page inside a same-origin iframe', () => {
    const top = { innerWidth: 1536, innerHeight: 703 };
    expect(viewThreshold(frameWindow({ innerWidth: 640, innerHeight: 360 }, top))()).toEqual({ x: 300, y: 175.75 });
  });

  it('uses the outer window size inside a cross-origin iframe, and stops trying the top page', () => {
    let tries = 0;
    const top = {
      get innerWidth(): number {
        tries++;
        throw Object.assign(new Error('Blocked a frame from accessing a cross-origin frame.'), { name: 'SecurityError' });
      },
      innerHeight: 0,
    };
    const limits = viewThreshold(frameWindow({ innerWidth: 640, innerHeight: 360, outerWidth: 1550, outerHeight: 820 }, top));
    expect(limits()).toEqual({ x: 300, y: 205 });
    expect(limits()).toEqual({ x: 300, y: 205 });
    expect(tries).toBe(1);
  });

  it('takes its share, minimum and maximum from the options', () => {
    const win = topWindow({ innerWidth: 2000, innerHeight: 300 });
    expect(viewThreshold(win, { share: 0.1, min: 50, max: 1000 })()).toEqual({ x: 200, y: 50 });
  });
});
