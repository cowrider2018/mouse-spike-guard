/**
 * Pointer lock with raw input. `unadjustedMovement` asks the browser for the mouse's own counts, without the operating
 * system's acceleration; it also makes fake jumps rarer. It changes how the mouse feels (no acceleration), which suits
 * aiming games but not every game, so it is a separate, opt-in helper and the guard never calls it.
 */

type LockRequest = (options?: { unadjustedMovement?: boolean }) => Promise<void> | void;

/** Turned off once the browser says raw input is not supported, so later locks go straight to a plain one. */
let rawSupported = true;

/**
 * Lock the pointer to `el`, asking for raw input, and lock without it where the browser does not support it.
 * Call it from a user gesture (a click or key press), as requestPointerLock itself requires.
 * Resolves when locked; rejects as requestPointerLock does for any other reason. In older browsers whose
 * requestPointerLock returns nothing, it resolves at once: watch pointerlockchange there.
 */
export function requestRawPointerLock(el: Element): Promise<void> {
  const request = (raw: boolean): Promise<void> => {
    try {
      const result = (el.requestPointerLock as unknown as LockRequest).call(el, raw ? { unadjustedMovement: true } : undefined);
      return result && typeof result.then === 'function' ? result : Promise.resolve();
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
