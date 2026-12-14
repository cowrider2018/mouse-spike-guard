/**
 * Pointer lock with raw input. `unadjustedMovement` asks the browser for the mouse's own counts, without the operating
 * system's acceleration. In Chrome on Windows it also stops the browser moving the hidden cursor back to the centre near
 * the page's edge, which is where fake jumps come from, so it removes them at the source. It changes how the mouse feels
 * (no acceleration), so the guard asks for it only when installed with `rawInput: true`.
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
/**
 * Make every requestPointerLock on `win`'s elements ask for raw input, including the ones a game engine makes itself,
 * which the game's own code cannot reach. A request that states unadjustedMovement keeps its own choice.
 * Returns a function that puts the original back. Where the browser has no pointer lock, it changes nothing.
 */
export declare function rawInputForAllLocks(win: Window): () => void;
