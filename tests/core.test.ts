import { beforeEach, describe, expect, it } from 'vitest';
import { createSpikeFilter, type SpikeFilter } from '../src/core';

// The movements below are what Chrome on Windows reported in the lab, on a page of 1536 x 802 px.
const page = () => ({ width: 1536, height: 802 });

/** The movements' clock in ms. */
let clock = 0;
beforeEach(() => {
  clock = 1000;
});

/** Feed movements, each `gap` ms after the one before, and return which were kept. */
const feed = (filter: SpikeFilter, moves: [dx: number, dy: number, gap: number][]): boolean[] =>
  moves.map(([dx, dy, gap]) => filter.accept(dx, dy, (clock += gap)));

describe('createSpikeFilter', () => {
  it('drops a jump back to the centre that comes within 2 ms of the movement before, and its twin', () => {
    const filter = createSpikeFilter({ page });
    // a turn at 143 Hz; Chrome slips in 545 px (35% of the width), its echo, and the same jump again
    expect(feed(filter, [[30, 1, 7], [31, 0, 7], [545, 1, 0.4], [0, -2, 0.1], [544, 0, 0.1], [29, 1, 6.5]])).toEqual([
      true, true, false, true, false, true,
    ]);
    expect(filter.stats).toEqual({ dropped: 2, max: Math.hypot(545, 1) });
  });

  it('recognises a vertical jump by the height of the page', () => {
    const filter = createSpikeFilter({ page });
    expect(feed(filter, [[0, 12, 7], [1, 289, 0.5], [0, 11, 7]])).toEqual([true, false, true]);
  });

  it('drops a jump at the moment of locking, which arrives as the first movement', () => {
    const filter = createSpikeFilter({ page });
    // the player clicked 716 px right of the centre while moving
    expect(feed(filter, [[-716, 9, 300], [20, 0, 5]])).toEqual([false, true]);
    filter.reset();
    expect(feed(filter, [[52, 3, 300]])).toEqual([true]);
  });

  it('keeps every real movement that comes a frame after the one before, however large', () => {
    const filter = createSpikeFilter({ page });
    // a flick at 60 Hz that starts slowly and then covers more than a third of the page in one frame
    expect(feed(filter, [[-5, 0, 16], [-106, 1, 30], [-334, 4, 15], [-620, 6, 16], [-700, 9, 8], [-148, -9, 3]])).toEqual(
      Array(6).fill(true),
    );
    expect(filter.stats.dropped).toBe(0);
  });

  it('keeps the small real movements that follow another within 2 ms', () => {
    const filter = createSpikeFilter({ page });
    expect(feed(filter, [[300, 0, 7], [0, -2, 0.1], [-112, 1, 1.8], [-30, 1, 1]])).toEqual([true, true, true, true]);
  });

  it('drops jumps larger than half the page too, as page zoom can make them', () => {
    const filter = createSpikeFilter({ page });
    expect(feed(filter, [[10, 0, 7], [900, 0, 0.5]])).toEqual([true, false]);
  });

  it('follows the page as it is resized', () => {
    let width = 1536;
    const filter = createSpikeFilter({ page: () => ({ width, height: 802 }) });
    expect(feed(filter, [[10, 0, 7], [190, 0, 0.5]])).toEqual([true, true]);
    width = 532;
    expect(feed(filter, [[10, 0, 7], [190, 0, 0.5]])).toEqual([true, false]);
  });

  it('ignores an axis whose size is unknown', () => {
    const filter = createSpikeFilter({ page: () => ({ width: 0, height: NaN }) });
    expect(feed(filter, [[10, 0, 7], [3000, 3000, 0.5]])).toEqual([true, true]);
  });

  it('does not let a missing coordinate poison the result', () => {
    const filter = createSpikeFilter({ page });
    expect(filter.accept(NaN, 5, 1000)).toBe(true);
    expect(filter.accept(NaN, 300, 1000.5)).toBe(false);
    expect(filter.stats.max).toBe(300);
  });

  it('asks for the page size only when a movement could be a jump', () => {
    let asked = 0;
    const filter = createSpikeFilter({ page: () => (asked++, page()) });
    feed(filter, [[10, 0, 7], [12, 0, 7], [11, 0, 7]]);
    expect(asked).toBe(1); // the first movement only
  });
});
