/**
 * Pointer lock with raw input. `unadjustedMovement` asks the browser for the mouse's own counts, without the operating
 * system's acceleration; it also makes fake jumps rarer. It changes how the mouse feels (no acceleration), which suits
 * aiming games but not every game, so it is a separate, opt-in helper and the guard never calls it.
 */
export type LockOptions = {
    unadjustedMovement?: boolean;
} & Record<string, unknown>;
export type LockRequest = (this: Element, options?: LockOptions) => Promise<void> | void;
/**
 * Lock `el` through `lock` (a requestPointerLock), asking for raw input on top of `options`, and lock again without it
 * where the browser does not support it. Resolves true when the lock has raw input and false when it is a plain lock;
 * rejects as requestPointerLock does for any other reason.
 */
export declare function lockWithRawInput(el: Element, lock: LockRequest, options?: LockOptions): Promise<boolean>;
/**
 * Lock the pointer to `el`, asking for raw input, and lock without it where the browser does not support it.
 * Call it from a user gesture (a click or key press), as requestPointerLock itself requires.
 * Resolves true when the lock has raw input, false when it is a plain lock (including older browsers whose
 * requestPointerLock returns nothing, where it resolves at once: watch pointerlockchange there).
 */
export declare function requestRawPointerLock(el: Element): Promise<boolean>;
