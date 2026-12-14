# mouse-spike-guard

[繁體中文](README.zh-TW.md)

mouse-spike-guard is for developers of browser games that turn the camera with a pointer-locked mouse, such as first- and third-person games. It works with any engine: plain canvas, Three.js, Babylon.js, Phaser, PlayCanvas, and Unity or Godot web builds.

## The problem it solves

Sometimes, as a player turns the camera past a certain angle, it suddenly jumps an extra half turn or more. The cause is the browser: under pointer lock, it slips one huge movement that never happened into the middle of real movement. Most reports come from Chrome on Windows.

mouse-spike-guard drops fake movements at the page's input, before the events reach the game, so the game's code stays as it is. Usually you only download one small script file and add one line to the page that loads it.

Games that never lock the pointer are not affected, and neither are desktop builds of Unity, Godot or Unreal, which read the mouse from the operating system. A game that has never seen the glitch can still add the guard safely, because plausible movements are not mistakenly dropped.

## How it works

A real fast flick builds up over several events, each a little larger than the last. A fake movement appears all at once in the middle of ordinary movement, many times larger than the one before it. So a movement is dropped only when it is both larger than 300 pixels and more than six times the previous one. If the previous movement is more than 100 ms old, the mouse counts as still, and anything over 300 pixels counts as sudden.

A dropped movement still counts as the previous one for the next, so if the hand really is that fast, the next movement passes. Each time the pointer is locked again, the guard starts over from stillness.

To leave the game's code untouched, the guard listens on the window in the capture phase. That phase runs before every listener on the document or an element, so the guard can stop a fake movement before the game sees it. It acts only while the pointer is locked and only on the mouse, so menus, hover, touch and pen input are unaffected.

## How to use it

Every method loads one small file before the game starts, so choose whichever suits you. Each one is explained below.

### Plain HTML

Download [`dist/mouse-spike-guard.auto.js`](dist/mouse-spike-guard.auto.js) anywhere into the game's folder, then add one line to the page's `<head>`, before the game's scripts, pointing to the file:

```html
<script src="mouse-spike-guard.auto.js"></script>
```

That is all. The guard starts when the page loads, including pages opened from disk.

### npm and a bundler

For games built with Vite, webpack, Parcel or similar, install the package and import it at the top of the entry file, before any other import:

```sh
npm install mouse-spike-guard
```

```js
import 'mouse-spike-guard/auto';
```

The import starts the guard, so no other code is needed. During server-side rendering there is no window and it does nothing, so SSR frameworks can import it safely.

### Unity WebGL

Unity builds the page from a WebGL template, so the line goes into a custom template. Create a template folder under `Assets/WebGLTemplates/` (or copy a built-in one there), put `mouse-spike-guard.auto.js` in it, and add the script line to the `<head>` of its `index.html`. Then select the template in Player Settings → Resolution and Presentation and build as usual.

### Godot web export

In Godot 4, open Project → Export, select the Web preset, and add the script line to **Head Include** under HTML. After exporting, copy `mouse-spike-guard.auto.js` next to `index.html`. With the CDN line from the next section instead, there is nothing to copy.

### CDN

If the game can rely on a network connection, load the file from jsDelivr with one line:

```html
<script src="https://cdn.jsdelivr.net/npm/mouse-spike-guard/dist/mouse-spike-guard.auto.js"></script>
```

This address always serves the latest version. To pin a version you have tested, add it to the address, as in `mouse-spike-guard@0.1/dist/mouse-spike-guard.auto.js`.

### Checking that it works

While the game runs, press F12 to open the console and type:

```js
MouseSpikeGuard.guard.stats
```

The result is the number of fake movements dropped so far. One fake movement usually arrives as both a pointer event and a mouse event, so the two counts normally match and should not be added. Zero means no glitch has happened yet, which is normal. To watch the guard catch one, open the [demo](#demo).

With an npm import there is no global, but `import { guard } from 'mouse-spike-guard/auto'` gives the same object.

## Advanced use

The defaults suit most games, so this section is optional. Each part describes a situation, then what to do.

Most adjustments are settings for `install()`, so load the version that does not start by itself. In plain HTML, use `dist/mouse-spike-guard.js` instead of the `.auto.js` file:

```html
<script src="mouse-spike-guard.js"></script>
<script>MouseSpikeGuard.install({ threshold: 600 });</script>
```

With a bundler, import `install` instead of `mouse-spike-guard/auto`:

```js
import { install } from 'mouse-spike-guard';

install({ threshold: 600 });
```

### Real fast movements are dropped

Very high sensitivity, or a high-DPI mouse with raw input, can make real movements look fake. Raise `threshold` (below this many pixels nothing is dropped), for example to 600, or raise `ratio` (how many times the previous movement counts as sudden).

### Fake jumps still get through

If the camera still jumps now and then, the fake movements probably follow fast real ones, where they stand out less. Lowering `ratio`, for example to 4, makes the guard stricter, at a slightly higher risk of catching a real flick.

### Measuring how often players hit it

To see whether the glitch happens on players' machines, pass a function as `onSpike`. It is called for every dropped movement, so it can write a log or report to analytics:

```js
install({
  onSpike: (spike) => console.warn('Dropped a fake movement of', Math.round(spike.size), 'px'),
});
```

### Raw input for aiming games

Browsers can deliver movement without the operating system's acceleration, which aiming games often prefer and which also makes fake jumps rarer. `requestRawPointerLock(canvas)` requests it and falls back to a normal lock where it is unsupported. Use it in place of `requestPointerLock()`, and like that call, run it from a click or key press:

```js
canvas.addEventListener('click', () => MouseSpikeGuard.requestRawPointerLock(canvas));
```

Raw input changes how the mouse feels, so the guard never turns it on by itself.

### Games with their own input handling

If movement passes through the game's own input or replay system instead of coming straight from browser events, `createSpikeFilter()` provides the rule alone. Pass it each movement with a time in milliseconds and it answers whether to keep it, and call `reset()` whenever the pointer is locked again.

```js
import { createSpikeFilter } from 'mouse-spike-guard';

const filter = createSpikeFilter();

// for every mouse movement:
if (filter.accept(dx, dy, timeMs)) camera.turn(dx, dy);
```

The rule is short enough to port to another language. In pseudocode:

```
for each movement (dx, dy) at time t:
    size = length of (dx, dy)
    base = prevSize if t - prevTime < calmMs, otherwise 0
    drop the movement if size > threshold and size > ratio * base
    prevSize = size; prevTime = t        # also when the movement was dropped
whenever the pointer is locked or unlocked:
    prevSize = 0; prevTime = minus infinity
```

### Games in an iframe

Games shown in an iframe, as on itch.io, need nothing special as long as the game's own page loads the guard. Only if the outer page has to load it, point it at the game's window with `install({ target: iframe.contentWindow })`, which requires both pages to share an origin.

### pointerrawupdate

`pointerrawupdate` is a high-frequency movement event in Chromium. Merely listening to it makes the browser send it, so it is not guarded by default. A game that already uses it can add it:

```js
install({ events: ['pointermove', 'mousemove', 'pointerrawupdate'] });
```

### Switching it off

Call `uninstall()` on the guard that `install()` returned, and every movement reaches the game unfiltered again. The guard started by `.auto.js` is `MouseSpikeGuard.guard`, so `MouseSpikeGuard.guard.uninstall()` turns it off.

## Known limits

Load the guard before the game. The browser calls the window's capture listeners in the order they were added, so one added before the guard still sees fake movements.

A dropped movement disappears rather than becoming zero, so the game simply receives one event fewer.

The defaults were tuned on one third-person game. A fake jump that follows a fast real movement and is less than six times its size gets through; [Advanced use](#advanced-use) explains how to adjust this.

## Demo

[`examples/index.html`](examples/index.html) is a small page whose view turns with the mouse and which knows nothing about the guard. Open it and click to lock the mouse. J then sends a fake 2500-pixel jump, G toggles the guard for comparison, and R requests raw input on the next lock.

## Settings and functions at a glance

Settings for `install()`, all optional:

| Setting | Default | What it does |
| --- | --- | --- |
| `threshold` | `300` | Movements up to this many pixels are always kept. |
| `ratio` | `6` | A movement must exceed the previous one this many times to count as sudden. |
| `calmMs` | `100` | A previous movement older than this many milliseconds means the mouse was still. |
| `events` | `['pointermove', 'mousemove']` | The movement events to check. |
| `target` | `window` | The window to guard. |
| `onSpike` | none | Called with `{ type, dx, dy, size, event }` for each dropped movement. |

Functions and values the package provides:

| Name | What it does |
| --- | --- |
| `install(settings)` | Starts a guard and returns it, with `stats` and `uninstall()`. |
| `guard` | The guard the auto version started; only in `.auto.js` and `mouse-spike-guard/auto`. |
| `requestRawPointerLock(element)` | Locks the mouse with raw input, or normally where that is unsupported. |
| `createSpikeFilter(settings)` | Returns the bare filter, with `accept(dx, dy, timeMs)`, `reset()` and `stats`. |
| `isSpike(size, prevSize, gapMs, settings)` | Applies the rule once and answers whether a movement is fake. |
| `DEFAULTS`, `DEFAULT_EVENTS` | The defaults above. |

## Development and license

See [DEVELOPMENT.md](DEVELOPMENT.md) for working on the package and releasing it. mouse-spike-guard is released under the MIT License.
