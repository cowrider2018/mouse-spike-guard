/**
 * Pointer lock with raw input. `unadjustedMovement` asks the browser for the mouse's own counts, without the operating
 * system's acceleration; it also makes fake jumps rarer. It changes how the mouse feels (no acceleration), which suits
 * aiming games but not every game, so it is a separate, opt-in helper and the guard never calls it.
 */

export type LockOptions = { unadjustedMovement?: boolean } & Record<string, unknown>;
export type LockRequest = (this: Element, options?: LockOptions) => Promise<void> | void;

/** Turned off once the browser says raw input is not supported, so later locks go straight to a plain one. */
let rawSupported = true;

/**
 * Lock `el` through `lock` (a requestPointerLock), asking for raw input on top of `options`, and lock again without it
 * where the browser does not support it. Resolves true when the lock has raw input and false when it is a plain lock;
 * rejects as requestPointerLock does for any other reason.
 */
export function lockWithRawInput(el: Element, lock: LockRequest, options?: LockOptions): Promise<boolean> {
  const request = (raw: boolean): Promise<boolean> => {
    try {
      const result = lock.call(el, raw ? { ...options, unadjustedMovement: true } : options);
      // older browsers return nothing; they also predate raw input, so the lock is a plain one
      return result && typeof result.then === 'function' ? result.then(() => raw) : Promise.resolve(false);
    } catch (e) {
      return Promise.reject(e);
    }
  };
  if (!rawSupported) return request(false);
  return request(true).catch((e: unknown) => {
    if ((e as { name?: string } | null)?.name !== 'NotSupportedError') throw e;
    rawSupported = false;
    return request(false);
  });
}

/**
 * Lock the pointer to `el`, asking for raw input, and lock without it where the browser does not support it.
 * Call it from a user gesture (a click or key press), as requestPointerLock itself requires.
 * Resolves true when the lock has raw input, false when it is a plain lock (including older browsers whose
 * requestPointerLock returns nothing, where it resolves at once: watch pointerlockchange there).
 */
export function requestRawPointerLock(el: Element): Promise<boolean> {
  return lockWithRawInput(el, el.requestPointerLock as unknown as LockRequest);
}
