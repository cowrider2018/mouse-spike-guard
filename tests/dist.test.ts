// @vitest-environment happy-dom
/// <reference types="node" />
// The built files, as people will use them: dropped into a page with a <script> tag, or imported.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInThisContext } from 'node:vm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as esm from '../dist/index.js';
import type { Guard } from '../dist/index.js';

type Global = typeof esm & { guard?: Guard };
const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const g = globalThis as unknown as { MouseSpikeGuard?: Global };

let canvas: HTMLElement;
let seen: number[];
const guards: Guard[] = [];

/** Run a built file the way a classic <script> tag does: as a script, whose top-level var becomes a global. */
const loadScript = (file: string): Global => {
  runInThisContext(readFileSync(join(dist, file), 'utf8'), { filename: file });
  return g.MouseSpikeGuard!;
};

const move = (dx: number): void => {
  canvas.dispatchEvent(new MouseEvent('mousemove', { movementX: dx, movementY: 0, bubbles: true }));
};

beforeEach(() => {
  document.body.innerHTML = '<canvas></canvas>';
  canvas = document.querySelector('canvas')!;
  seen = [];
  canvas.addEventListener('mousemove', (e) => seen.push(e.movementX));
  Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => canvas });
});

afterEach(() => {
  for (const guard of guards.splice(0)) guard.uninstall();
  g.MouseSpikeGuard = undefined; // a script's top-level var cannot be deleted
  Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => null });
});

describe('mouse-spike-guard.auto.js', () => {
  it('guards as soon as the script runs, and shows its stats on the global', () => {
    const api = loadScript('mouse-spike-guard.auto.js');
    guards.push(api.guard!);
    move(2);
    move(1500);
    expect(seen).toEqual([2]);
    expect(api.guard!.stats.mousemove.dropped).toBe(1);
  });
});

describe('mouse-spike-guard.js', () => {
  it('defines the global without guarding until install() is called', () => {
    const api = loadScript('mouse-spike-guard.js');
    expect(api.guard).toBeUndefined();
    move(2);
    move(1500);
    guards.push(api.install());
    move(1500);
    move(1500);
    expect(seen).toEqual([2, 1500, 1500]);
  });
});

describe('ESM build', () => {
  it('exports the whole API', () => {
    expect(Object.keys(esm).sort()).toEqual(
      ['DEFAULTS', 'DEFAULT_EVENTS', 'VIEW_DEFAULTS', 'createSpikeFilter', 'install', 'isSpike', 'pageSize', 'requestRawPointerLock', 'viewThreshold'].sort(),
    );
  });

  it('auto shares one module with the main entry and installs a guard on import', async () => {
    const auto = await import('../dist/auto.js');
    guards.push(auto.guard!);
    expect(auto.install).toBe(esm.install);
    move(2);
    move(1500);
    expect(seen).toEqual([2]);
  });
});
