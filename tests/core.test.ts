import { describe, expect, it } from 'vitest';
import { createSpikeFilter, DEFAULTS, isSpike } from '../src/core';

describe('isSpike', () => {
  it('drops a lone huge movement after a small one', () => {
    expect(isSpike(2000, 5, 16)).toBe(true);
  });

  it('drops a huge movement out of stillness', () => {
    expect(isSpike(2000, 2000, DEFAULTS.calmMs + 1)).toBe(true);
    expect(isSpike(2000, 0, Infinity)).toBe(true);
  });

  it('never drops a movement within the threshold', () => {
    expect(isSpike(DEFAULTS.threshold, 0, Infinity)).toBe(false);
  });

  it('keeps a real flick that builds up move by move', () => {
    let prev = 10;
    let dropped = 0;
    for (let s = 20; s <= 1600; s *= 2) {
      if (isSpike(s, prev, 16)) dropped++;
      prev = s;
    }
    expect(dropped).toBe(0);
  });

  it('takes its limits from the options, falling back to the defaults', () => {
    expect(isSpike(400, 0, Infinity, { threshold: 500 })).toBe(false);
    expect(isSpike(400, 50, 16, { ratio: 10 })).toBe(false);
    expect(isSpike(400, 50, 16, { ratio: 5 })).toBe(true);
    expect(isSpike(400, 100, 150, { calmMs: 200 })).toBe(false);
  });
});

describe('createSpikeFilter', () => {
  it('drops the fake jump between small movements and counts it', () => {
    const f = createSpikeFilter();
    expect(f.accept(3, 4, 0)).toBe(true);
    expect(f.accept(1200, -900, 16)).toBe(false);
    expect(f.stats).toEqual({ dropped: 1, max: 1500 });
  });

  it('lets the movement after a dropped one through when the hand really is that fast', () => {
    const f = createSpikeFilter();
    expect(f.accept(0, 2, 0)).toBe(true);
    expect(f.accept(0, 800, 16)).toBe(false);
    expect(f.accept(0, 900, 32)).toBe(true);
  });

  it('drops the first large movement after a reset', () => {
    const f = createSpikeFilter();
    expect(f.accept(0, 400, 0)).toBe(false);
    expect(f.accept(0, 400, 16)).toBe(true);
    f.reset();
    expect(f.accept(0, 400, 32)).toBe(false);
    expect(f.stats.dropped).toBe(2);
  });

  it('keeps guarding after a movement with a missing coordinate', () => {
    const f = createSpikeFilter();
    expect(f.accept(NaN, NaN, 0)).toBe(true);
    expect(f.accept(0, 2000, 16)).toBe(false);
  });

  it('treats a long pause as stillness', () => {
    const f = createSpikeFilter();
    f.accept(0, 200, 0);
    expect(f.accept(0, 400, 16)).toBe(true);
    expect(f.accept(0, 400, 16 + DEFAULTS.calmMs + 1)).toBe(false);
  });
});
