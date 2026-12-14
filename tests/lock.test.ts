import { beforeEach, describe, expect, it, vi } from 'vitest';

type Call = { unadjustedMovement?: boolean } | undefined;

/** A stand-in element whose requestPointerLock answers each call with the next of `answers`. */
const element = (...answers: ((opts: Call) => unknown)[]) => {
  const calls: Call[] = [];
  const el = {
    requestPointerLock(opts?: Call) {
      calls.push(opts);
      return answers[Math.min(calls.length, answers.length) - 1](opts);
    },
  };
  return { el: el as unknown as Element, calls };
};

const notSupported = () => Promise.reject(Object.assign(new Error('raw input unsupported'), { name: 'NotSupportedError' }));

// the module remembers whether raw input is supported: load it fresh for every test
let requestRawPointerLock: typeof import('../src/lock').requestRawPointerLock;
beforeEach(async () => {
  vi.resetModules();
  ({ requestRawPointerLock } = await import('../src/lock'));
});

describe('requestRawPointerLock', () => {
  it('asks for raw input, and says it took effect', async () => {
    const { el, calls } = element(() => Promise.resolve());
    await expect(requestRawPointerLock(el)).resolves.toBe(true);
    expect(calls).toEqual([{ unadjustedMovement: true }]);
  });

  it('locks without raw input where it is not supported, and goes straight there afterwards', async () => {
    const { el, calls } = element(notSupported, () => Promise.resolve());
    await expect(requestRawPointerLock(el)).resolves.toBe(false);
    await expect(requestRawPointerLock(el)).resolves.toBe(false);
    expect(calls).toEqual([{ unadjustedMovement: true }, undefined, undefined]);
  });

  it('passes on any other refusal without retrying', async () => {
    const { el, calls } = element(() => Promise.reject(Object.assign(new Error('too soon'), { name: 'SecurityError' })));
    await expect(requestRawPointerLock(el)).rejects.toMatchObject({ name: 'SecurityError' });
    expect(calls).toHaveLength(1);
  });

  it('resolves at once, as a plain lock, in browsers whose requestPointerLock returns nothing', async () => {
    const { el, calls } = element(() => undefined);
    await expect(requestRawPointerLock(el)).resolves.toBe(false);
    expect(calls).toHaveLength(1);
  });

  it('turns a thrown error into a rejection', async () => {
    const { el } = element(() => {
      throw Object.assign(new Error('wrong document'), { name: 'WrongDocumentError' });
    });
    await expect(requestRawPointerLock(el)).rejects.toMatchObject({ name: 'WrongDocumentError' });
  });

  it('falls back when raw input is refused by a throw', async () => {
    const { el, calls } = element(() => {
      throw Object.assign(new Error('raw input unsupported'), { name: 'NotSupportedError' });
    }, () => Promise.resolve());
    await expect(requestRawPointerLock(el)).resolves.toBe(false);
    expect(calls).toEqual([{ unadjustedMovement: true }, undefined]);
  });
});
