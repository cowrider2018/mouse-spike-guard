# mouse-spike-guard

[繁體中文](README.zh-TW.md)

While the pointer is locked, browsers (Chrome on Windows most often) now and then report one huge, bogus mouse movement. In a first- or third-person game, that spins the camera round in a single frame.

mouse-spike-guard drops those fake jumps before your game sees them. Your game code does not change. It is about 5 KB and has no dependencies.

## Quick start: one script tag

1. Download [`dist/mouse-spike-guard.auto.js`](dist/mouse-spike-guard.auto.js) and put it anywhere in your project.
2. Load it in `<head>`, before your game's own scripts:

```html
<script src="path/to/mouse-spike-guard.auto.js"></script>
```

That is all. It works with any engine that runs in a web page, because it sits in front of every input listener on the page. That includes plain canvas, Three.js, Babylon.js, Phaser, PlayCanvas, and Unity and Godot web builds. It also works on a page opened straight from disk.

To see what it has dropped, run this in the browser console:

```js
MouseSpikeGuard.guard.stats   // { pointermove: { dropped, max }, mousemove: { dropped, max } }
```

From a CDN:

```html
<script src="https://cdn.jsdelivr.net/npm/mouse-spike-guard/dist/mouse-spike-guard.auto.js"></script>
```

## With npm and a bundler

```sh
npm install mouse-spike-guard
```

Make this the first import of your entry file:

```js
import 'mouse-spike-guard/auto';
```

To pass options, install the guard yourself instead:

```js
import { install } from 'mouse-spike-guard';

const guard = install({ onSpike: (s) => console.debug('dropped a fake jump of', s.size, 'px') });
```

The package is ESM. Bundlers, and Node 20.19+ or 22.12+, can load it with either `import` or `require()`. `mouse-spike-guard/auto` does nothing on a server (no `window`), so server-side rendering can import it.

To pass options without a bundler, use `dist/mouse-spike-guard.js`. It defines the global but does not install the guard:

```html
<script src="path/to/mouse-spike-guard.js"></script>
<script>MouseSpikeGuard.install({ ratio: 8 });</script>
```

## Engines

| Engine | Where the script tag goes |
| --- | --- |
| Three.js, Babylon.js, Phaser, PlayCanvas, plain canvas | Your `index.html`, or `import 'mouse-spike-guard/auto'` first in your entry file. |
| Unity WebGL | A custom WebGL template: put the file in `Assets/WebGLTemplates/<YourTemplate>/` and add the tag to that template's `index.html` `<head>`. |
| Godot 4 web export | Export → Web → HTML → **Head Include**: add the tag, and copy the file next to the exported `index.html`. |
| Anything else in a browser | Any page `<head>`, before the game loads. |

## Options

All options are optional.

| Option | Default | Meaning |
| --- | --- | --- |
| `threshold` | `300` | Movements up to this many px are never dropped. |
| `ratio` | `6` | A movement is suspect only when it is more than `ratio` times the previous one. |
| `calmMs` | `100` | If the previous movement is older than this many ms, the hand was still: the previous movement counts as 0. |
| `events` | `['pointermove', 'mousemove']` | The movement events to guard. |
| `target` | `window` | The window to guard, e.g. an iframe's `contentWindow`. |
| `onSpike` | none | Called with `{ type, dx, dy, size, event }` for each dropped movement. |

## API

- **`install(options?)`** starts guarding and returns a `Guard`:
  - `guard.stats` holds the dropped movements per event type as `{ dropped, max }`. One fake jump usually arrives as both a `pointermove` and a `mousemove`, so read one type, not the sum.
  - `guard.uninstall()` stops guarding.
- **`requestRawPointerLock(element)`** locks the pointer with raw input. See below.
- **`createSpikeFilter(options?)`** is the bare filter, for games that read input their own way:
  - `filter.accept(dx, dy, timeMs)` returns `false` for a fake jump.
  - `filter.reset()` should be called whenever the pointer is locked again.
  - `filter.stats` holds the drop counts.
- **`isSpike(size, prevSize, gapMs, options?)`** is the rule itself, as one pure function.
- **`DEFAULTS`** and **`DEFAULT_EVENTS`** are the default values listed above.

## Raw input (optional)

`requestRawPointerLock(canvas)` requests pointer lock with `unadjustedMovement`. The browser then reports the mouse's own movement, without the operating system's acceleration. This also makes fake jumps rarer. Where the browser does not support raw input, it locks without it.

Raw input changes how the mouse feels, which suits aiming games but not every game. So it is opt-in, and the guard never calls it. Call it from a click, where you would call `requestPointerLock()`:

```js
canvas.addEventListener('click', () => MouseSpikeGuard.requestRawPointerLock(canvas));
```

## How it works

A real fast flick builds up movement by movement. A fake jump appears right after a small movement, or out of stillness. So a movement is dropped when it is both larger than `threshold` and more than `ratio` times the previous movement.

The guard listens on `window` in the capture phase. That runs before every listener on the document or on an element. When the guard drops a movement, it calls `stopImmediatePropagation()`, so the game never receives the event. It acts only while the pointer is locked, and only for the mouse. Hover, UI, touch and pen are left alone.

To port the rule to another language:

```
on each movement (dx, dy) at time t:
    size = length(dx, dy)
    base = prevSize if t - prevTime < calmMs else 0
    drop = size > threshold and size > ratio * base
    prevSize = size; prevTime = t      # also when dropped: if the hand really is that fast, the next one passes
on every pointer lock change:
    prevSize = 0; prevTime = -infinity  # the first movement after a lock is the one most often fake
```

## Limits

- Load it first. A listener added to `window` in the capture phase before the guard runs ahead of it.
- A dropped movement is gone, not set to 0: the game simply receives no event for it.
- `pointerrawupdate` is not guarded by default, because listening to it makes the browser send it. If your game uses it, add it to `events`.
- The defaults come from one game's third-person camera. A movement of 300 px or less is never dropped. A fake jump that comes right after a fast real movement, and is less than 6 times its size, gets through. Adjust `threshold` and `ratio` if your game needs it.

## Demo

Open [`examples/index.html`](examples/index.html) in a browser and click to lock the mouse. Then:

- **J** injects a fake 2500 px jump.
- **G** turns the guard off and on, so you can compare.
- **R** asks for raw input on the next lock.

## Development

```sh
npm install
npm run check   # build, typecheck, test
```

`dist/` is committed, so the files can be downloaded without building. Run `npm run build` before committing a change to `src/`.

## License

MIT
