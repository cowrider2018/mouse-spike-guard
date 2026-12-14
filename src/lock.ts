/**
 * Pointer lock with raw input. `unadjustedMovement` asks the browser for the mouse's own counts, without the operating
 * system's acceleration. In Chrome on Windows it also stops the browser moving the hidden cursor back to the centre near
 * the page's edge, which is where fake jumps come from, so it removes them at the source. It changes how the mouse feels
 * (no acceleration), so the guard asks for it only when installed with `rawInput: true`.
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

/**
 * Make every requestPointerLock on `win`'s elements ask for raw input, including the ones a game engine makes itself,
 * which the game's own code cannot reach. A request that states unadjustedMovement keeps its own choice.
 * Returns a function that puts the original back. Where the browser has no pointer lock, it changes nothing.
 */
export function rawInputForAllLocks(win: Window): () => void {
  const proto = (win as unknown as { Element: typeof Element }).Element.prototype;
  const original = proto.requestPointerLock as unknown as LockRequest | undefined;
  if (typeof original !== 'function') return () => {};
  const withRawInput = function (this: Element, options?: LockOptions): Promise<void> {
    if (options && 'unadjustedMovement' in options) return Promise.resolve(original.call(this, options));
    return lockWithRawInput(this, original, options).then(() => undefined);
  };
  type Method = typeof proto.requestPointerLock;
  proto.requestPointerLock = withRawInput as unknown as Method;
  return () => {
    // put it back only if nothing has replaced it since
    if (proto.requestPointerLock === (withRawInput as unknown)) proto.requestPointerLock = original as unknown as Method;
  };
}
