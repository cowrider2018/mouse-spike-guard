/**
 * Installs the guard with its defaults as soon as it loads: the one-line way in.
 *   <script src="mouse-spike-guard.auto.js"></script>   or   import 'mouse-spike-guard/auto';
 * Everything else is exported too, plus `guard` (undefined where there is no window, e.g. server-side rendering).
 */
import { install, type Guard } from './index.js';

export * from './index.js';

export const guard: Guard | undefined = typeof window !== 'undefined' ? install() : undefined;
