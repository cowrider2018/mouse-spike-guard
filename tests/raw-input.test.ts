// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Guard } from '../src/guard';

type Call = Record<string, unknown> | undefined;
const proto = Element.prototype as unknown as { requestPointerLock?: unknown };

let calls: Call[];
let answers: (() => Promise<void>)[];
/** The browser's own requestPointerLock, as a stand-in that records what it was asked and answers in turn. */
function browserLock(this: Element, options?: Call): Promise<void> {
  calls.push(options);
  return answers[Math.min(calls.length, answers.length) - 1]();
}
const notSupported = () => Promise.reject(Object.assign(new Error('raw input unsupported'), { name: 'NotSupportedError' }));

let install: typeof import('../src/guard').install;
let guard: Guard | undefined;
let canvas: HTMLElement;
const lock = (options?: Call) => (canvas.requestPointerLock as unknown as (o?: Call) => Promise<void>)(options);

beforeEach(async () => {
  // the lock module remembers whether raw input is supported: load it fresh for every test
  vi.resetModules();
  ({ install } = await import('../src/guard'));
  calls = [];
  answers = [() => Promise.resolve()];
  proto.requestPointerLock = browserLock;
  document.body.innerHTML = '<canvas></canvas>';
  canvas = document.querySelector('canvas')!;
});

afterEach(() => {
  guard?.uninstall();
  guard = undefined;
  delete proto.requestPointerLock;
});

describe('install({ rawInput: true })', () => {
  it("asks for raw input on a lock the game requests itself", async () => {
    guard = install({ rawInput: true });
    await lock();
    expect(calls).toEqual([{ unadjustedMovement: true }]);
  });

  it('locks without raw input where the browser does not support it', async () => {
    answers = [notSupported, () => Promise.resolve()];
    guard = install({ rawInput: true });
    await lock();
    await lock();
    expect(calls).toEqual([{ unadjustedMovement: true }, undefined, undefined]);
  });

  it('keeps the other options of a lock request', async () => {
    guard = install({ rawInput: true });
    await lock({ other: 1 });
    expect(calls).toEqual([{ other: 1, unadjustedMovement: true }]);
  });

  it('leaves a request that states unadjustedMovement as it is', async () => {
    guard = install({ rawInput: true });
    await lock({ unadjustedMovement: false });
    expect(calls).toEqual([{ unadjustedMovement: false }]);
  });

  it('passes on any other refusal', async () => {
    answers = [() => Promise.reject(Object.assign(new Error('too soon'), { name: 'SecurityError' }))];
    guard = install({ rawInput: true });
    await expect(lock()).rejects.toMatchObject({ name: 'SecurityError' });
    expect(calls).toHaveLength(1);
  });

  it('leaves pointer lock alone unless asked, and puts it back on uninstall', () => {
    guard = install();
    expect(proto.requestPointerLock).toBe(browserLock);
    guard.uninstall();
    guard = install({ rawInput: true });
    expect(proto.requestPointerLock).not.toBe(browserLock);
    guard.uninstall();
    expect(proto.requestPointerLock).toBe(browserLock);
  });

  it('changes nothing where the browser has no pointer lock', () => {
    delete proto.requestPointerLock;
    guard = install({ rawInput: true });
    expect(proto.requestPointerLock).toBeUndefined();
  });
});
