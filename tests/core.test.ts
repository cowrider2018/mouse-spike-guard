import { describe, expect, it } from 'vitest';
import { createSpikeFilter, type SpikeFilter, type SpikeReason } from '../src/core';

/** The page the fake jumps were measured on: 1536 x 802 px. */
const page = () => ({ width: 1536, height: 802 });

/**
 * Feed movements as [dx, dy, ms since the movement before], as Chrome reported them in the measurements, and return
 * what the filter said about each.
 */
let clock = 0;
const feed = (filter: SpikeFilter, moves: [number, number, number][]): (SpikeReason | null)[] =>
  moves.map(([dx, dy, gap]) => filter.check(dx, dy, (clock += gap)));

describe('the recentring check', () => {
  it('drops both jumps back to the centre that come right after a movement', () => {
    const f = createSpikeFilter({ page });
    expect(feed(f, [[10, 0, 7], [10, 0, 7], [544, -2, 0.7], [0, -2, 0.2], [545, 1, 0.1], [20, 1, 3.4]])).toEqual([
      null, null, 'recentre', null, 'recentre', null,
    ]);
    expect(f.stats).toEqual({ dropped: 2, recentred: 2, max: Math.hypot(545, 1) });
  });

  it('drops the jump along either axis, and however small the page', () => {
    const tall = createSpikeFilter({ page });
    expect(feed(tall, [[0, 10, 7], [0, 289, 0.6]])).toEqual([null, 'recentre']);
    const small = createSpikeFilter({ page: () => ({ width: 532, height: 314 }) });
    expect(feed(small, [[34, 0, 7], [34, 0, 7], [194, -2, 0.5]])).toEqual([null, null, 'recentre']);
  });

  it('drops the second of two jumps that come back to back', () => {
    const f = createSpikeFilter({ page });
    expect(feed(f, [[72, 0, 7], [552, -2, 0.4], [560, -2, 0.2]])).toEqual([null, 'recentre', 'recentre']);
  });

  it('drops a jump at the moment of locking: the first movement, from where the click was to the centre', () => {
    const f = createSpikeFilter({ page });
    expect(feed(f, [[-716, 9, 1000], [20, 1, 5]])).toEqual(['recentre', null]);
    f.reset();
    expect(feed(f, [[52, 0, 1000], [20, 0, 7]])).toEqual([null, null]);
  });

  it('keeps a movement of the same size that comes a frame later, as part of a fast turn', () => {
    const f = createSpikeFilter({ page });
    expect(feed(f, [[400, 0, 7], [480, 0, 7], [540, 0, 7]])).toEqual([null, null, null]);
  });

  it('runs only when it is given the page size', () => {
    const turn: [number, number, number][] = [[500, 0, 7], [500, 0, 7], [540, 0, 0.5]];
    expect(feed(createSpikeFilter(), turn)).toEqual([null, null, null]);
    expect(feed(createSpikeFilter({ page }), turn)).toEqual([null, null, 'recentre']);
  });

  it('ignores a page size it does not know', () => {
    const f = createSpikeFilter({ page: () => ({ width: 0, height: 0 }) });
    expect(feed(f, [[0, 0, 7], [10, 0, 0.5]])).toEqual([null, null]);
  });
});

describe('the speed check', () => {
  it('drops a movement far too sudden for a hand, whatever its cause', () => {
    const f = createSpikeFilter({ page });
    expect(feed(f, [[5, 0, 7], [5, 0, 7], [2000, 0, 7]])).toEqual([null, null, 'speed']);
    expect(f.stats).toEqual({ dropped: 1, recentred: 0, max: 2000 });
  });

  it('never drops a movement within the threshold', () => {
    expect(feed(createSpikeFilter(), [[1, 0, 7], [300, 0, 0.5]])).toEqual([null, null]);
  });

  it('keeps a stalled frame that brings several frames of movement at once', () => {
    const f = createSpikeFilter({ page });
    expect(feed(f, [[56, 0, 7], [56, 0, 7], [56, 0, 7], [344, 0, 43], [56, 0, 7]])).toEqual([null, null, null, null, null]);
  });

  it('keeps a fast movement right after the tiny one Chrome sends when it moves the cursor back', () => {
    const f = createSpikeFilter({ page });
    expect(feed(f, [[100, 0, 7], [181, 1, 7], [358, 0, 7], [0, -2, 0.2], [388, 1, 6.8]])).toEqual([
      null, null, null, null, null,
    ]);
  });

  it('keeps the next frames of a flick out of stillness, even at 60 frames a second', () => {
    const f = createSpikeFilter({ page });
    expect(feed(f, [[35, 0, 500], [532, 0, 16.7], [700, 0, 16.7], [400, 0, 16.7]])).toEqual([null, null, null, null]);
  });

  it('lets a hand that really is that fast through a frame later', () => {
    const f = createSpikeFilter();
    expect(feed(f, [[5, 0, 7], [5, 0, 7], [400, 0, 7], [400, 0, 7]])).toEqual([null, null, 'speed', null]);
  });

  it('drops every fake of a burst, not just the first', () => {
    const f = createSpikeFilter();
    expect(feed(f, [[5, 0, 7], [5, 0, 7], [900, 0, 7], [900, 0, 0.3]])).toEqual([null, null, 'speed', 'speed']);
  });

  it('does not judge the first movement after stillness', () => {
    const f = createSpikeFilter();
    expect(feed(f, [[5, 0, 7], [400, 0, 150]])).toEqual([null, null]);
  });

  it('judges each axis on its own, so a vertical jump in the middle of a horizontal turn is caught', () => {
    const f = createSpikeFilter({ threshold: { x: 300, y: 150 } });
    expect(feed(f, [[60, 1, 7], [60, 2, 7], [40, 246, 7]])).toEqual([null, null, 'speed']);
  });

  it('judges the size of a movement, not its direction', () => {
    expect(feed(createSpikeFilter(), [[-3, 0, 7], [-3, 0, 7], [-900, 0, 7]])).toEqual([null, null, 'speed']);
  });

  it('takes one number as the limit for both axes, or asks a function on every movement', () => {
    expect(feed(createSpikeFilter({ threshold: 500 }), [[1, 0, 7], [1, 0, 7], [450, 0, 7], [0, 1, 200], [0, 1, 7], [0, 600, 7]])).toEqual([
      null, null, null, null, null, 'speed',
    ]);
    let limit = 1000;
    const f = createSpikeFilter({ threshold: () => ({ x: limit, y: limit }) });
    expect(feed(f, [[1, 0, 7], [1, 0, 7], [500, 0, 7]])).toEqual([null, null, null]);
    limit = 200;
    expect(feed(f, [[1, 0, 200], [1, 0, 7], [500, 0, 7]])).toEqual([null, null, 'speed']);
  });
});

describe('createSpikeFilter', () => {
  it('answers accept with true to keep a movement and false to drop it', () => {
    const f = createSpikeFilter({ page });
    expect(f.accept(10, 0, (clock += 7))).toBe(true);
    expect(f.accept(544, 0, (clock += 0.5))).toBe(false);
  });

  it('keeps guarding after a movement with a missing coordinate', () => {
    const f = createSpikeFilter();
    expect(feed(f, [[NaN, NaN, 7], [1, 0, 7], [2000, 0, 7]])).toEqual([null, null, 'speed']);
  });
});
