import { describe, expect, it } from 'vitest';
import { pageSize } from '../src/view';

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

  it('stops trying the top page once it has been refused', () => {
    let tries = 0;
    const top = {
      get innerWidth(): number {
        tries++;
        throw Object.assign(new Error('Blocked a frame from accessing a cross-origin frame.'), { name: 'SecurityError' });
      },
      innerHeight: 0,
    };
    const size = pageSize(frameWindow({ innerWidth: 640, innerHeight: 360, outerWidth: 1550, outerHeight: 820 }, top));
    expect(size()).toEqual({ width: 1550, height: 820 });
    expect(size()).toEqual({ width: 1550, height: 820 });
    expect(tries).toBe(1);
  });

  it('reports a size it cannot read as 0 or NaN, which the filter ignores', () => {
    expect(pageSize(topWindow({ innerWidth: 0, innerHeight: NaN }))()).toEqual({ width: 0, height: NaN });
  });
});
