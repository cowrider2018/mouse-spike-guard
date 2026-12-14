# mouse-spike-guard

[繁體中文](README.zh-TW.md)

mouse-spike-guard is for developers of browser games that turn the camera with a pointer-locked mouse, such as first- and third-person games. It works with any engine: plain canvas, Three.js, Babylon.js, Phaser, PlayCanvas, and Unity or Godot web builds.

## The problem it solves

Sometimes, as a player turns the camera past a certain angle, it suddenly jumps an extra half turn or more. The cause is the browser: under pointer lock, it slips one huge movement that never happened into the middle of real movement. Most reports come from Chrome on Windows.

mouse-spike-guard drops fake movements at the page's input, before the events reach the game, so the game's code stays as it is. Usually you only download one small script file and add one line to the page that loads it.

Games that never lock the pointer are not affected, and neither are desktop builds of Unity, Godot or Unreal, which read the mouse from the operating system. A game that has never seen the glitch can still add the guard safely, because plausible movements are not mistakenly dropped.

## How it works

In Chrome on Windows, fake movements come from the way pointer lock is implemented: once the hidden cursor enters the outer 15% of the page, Chrome moves it back to the centre, and that return trip is sometimes reported as mouse movement. A fake movement is therefore about 35% of the page's width (horizontally) or height (vertically), and can appear each time the view turns through a certain angle. With raw input, Chrome reads the mouse's movement directly and stops moving the cursor back, so this kind of fake movement never arises.

A real fast flick builds up over several events, each a little larger than the last. A fake movement appears all at once, many times larger than the one before it, and usually along one axis, horizontal or vertical. So the guard judges the two axes separately: a movement is dropped when, on either axis, it exceeds that axis's limit and is more than six times the previous movement on that axis. The limits follow the page's size, at a quarter of its width or height, between 100 and 300 pixels. If the previous movement is more than 100 ms old, the mouse counts as still, and anything over the limit counts as sudden.

A dropped movement still counts as the previous one for the next, so if the hand really is that fast, the next movement passes. Each time the pointer is locked again, the guard starts over from stillness.

To leave the game's code untouched, the guard listens on the window in the capture phase. That phase runs before every listener on the document or an element, so the guard can stop a fake movement before the game sees it. It acts only while the pointer is locked and only on the mouse, so menus, hover, touchscreen and pen input are unaffected.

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

This address always serves the latest version. To pin a version you have tested, add it to the address, as in `mouse-spike-guard@0.2/dist/mouse-spike-guard.auto.js`.

### Recommended: turn on raw input

With raw input, Chrome on Windows no longer moves the cursor back to the centre, so fake movements are gone at the source and the guard stays on as a second line of defence. The cost is that the operating system's mouse acceleration is switched off, which can change how the mouse feels, so it is off by default. To turn it on, load `mouse-spike-guard.js`, which does not start by itself, and pass `rawInput: true`:

```html
<script src="mouse-spike-guard.js"></script>
<script>MouseSpikeGuard.install({ rawInput: true });</script>
```

With a bundler:

```js
import { install } from 'mouse-spike-guard';

install({ rawInput: true });
```

From then on every pointer lock on the page asks for raw input, including locks made by engines such as Unity and Godot, and falls back to a normal lock where the browser does not support it. For Unity and Godot, the two script lines above go into the template or Head Include.

### Checking that it works

While the game runs, press F12 to open the console and type:

```js
MouseSpikeGuard.guard.stats
```

The result is the number of fake movements dropped so far. One fake movement usually arrives as both a pointer event and a mouse event, so the two counts normally match and should not be added. Zero means no glitch has happened yet, which is normal. To watch the guard catch one, open the [demo](#demo).

With an npm import there is no global, but `import { guard } from 'mouse-spike-guard/auto'` gives the same object; if you call `install()` yourself, look at the guard it returns.

## Advanced use

The defaults suit most games, so this section is optional. Each part describes a situation, then what to do.

Most adjustments are settings for `install()`, loaded the same way as for raw input, for example:

```js
install({ threshold: 600 });
```

### Real fast movements are dropped

Very high sensitivity, or a high-DPI mouse with raw input, can make real movements look fake. Set `threshold` to a fixed number of pixels, for example 600, and the limits stop following the page's size; `{ x: 600, y: 300 }` sets the two axes separately. Alternatively, raise `ratio` (how many times the previous movement counts as sudden).

### Fake jumps still get through

The fix at the root is raw input. Where that is not an option, a camera that still jumps now and then usually means the fake movements follow fast real ones, where they stand out less. Lowering `ratio`, for example to 4, makes the guard stricter, at a slightly higher risk of catching a real flick.

### Measuring how often players hit it

To see whether the glitch happens on players' machines, pass a function as `onSpike`. It is called for every dropped movement, so it can write a log or report to analytics:

```js
install({
  onSpike: (spike) => console.warn('Dropped a fake movement of', spike.dx, spike.dy),
});
```

### Knowing whether raw input took effect

A browser can refuse raw input and lock normally instead. If the game needs to know, it can lock with `requestRawPointerLock(canvas)` itself, which resolves to `true` with raw input and `false` with a normal lock. Like `requestPointerLock()`, call it from a click or key press:

```js
canvas.addEventListener('click', async () => {
  const raw = await MouseSpikeGuard.requestRawPointerLock(canvas);
  console.log(raw ? 'raw input' : 'normal lock');
});
```

### Games with their own input handling

If movement passes through the game's own input or replay system instead of coming straight from browser events, `createSpikeFilter()` provides the rule alone. Pass it each movement with a time in milliseconds and it answers whether to keep it, and call `reset()` whenever the pointer is locked again. Used alone, its limit is a fixed 300 pixels; to make it follow the page's size, pass it `viewThreshold()`:

```js
import { createSpikeFilter, viewThreshold } from 'mouse-spike-guard';

const filter = createSpikeFilter({ threshold: viewThreshold() });

// for every mouse movement:
if (filter.accept(dx, dy, timeMs)) camera.turn(dx, dy);
```

The rule is short enough to port to another language. In pseudocode:

```
for each movement (dx, dy) at time t:
    check each axis on its own, and drop the movement if either one holds:
        size  = the movement on that axis, |dx| or |dy|
        limit = page width (or height) * 0.25, kept between 100 and 300
        base  = that axis's previous size if t - prevTime < calmMs, otherwise 0
        holds when size > limit and size > ratio * base
    prevX = |dx|; prevY = |dy|; prevTime = t        # also when the movement was dropped
whenever the pointer is locked or unlocked:
    prevX = prevY = 0; prevTime = minus infinity
```

### Games in an iframe

Games shown in an iframe, as on itch.io, need nothing special as long as the game's own page loads the guard. Chrome moves the cursor back based on the whole tab, so the limits are worked out from the outer page's size; where the outer page is on another origin and its size cannot be read, the browser window's size stands in, which is slightly larger. Only if the outer page has to load the guard, point it at the game's window with `install({ target: iframe.contentWindow })`, which requires both pages to share an origin.

### pointerrawupdate

`pointerrawupdate` is a high-frequency movement event in Chromium. Merely listening to it makes the browser send it, so it is not guarded by default. A game that already uses it can add it:

```js
install({ events: ['pointermove', 'mousemove', 'pointerrawupdate'] });
```

### Switching it off

Call `uninstall()` on the guard that `install()` returned, and every movement reaches the game unfiltered again; if raw input was turned on, pointer locks stop asking for it. The guard started by `.auto.js` is `MouseSpikeGuard.guard`, so `MouseSpikeGuard.guard.uninstall()` turns it off.

## Known limits

Load the guard before the game. The browser calls the window's capture listeners in the order they were added, so one added before the guard still sees fake movements; likewise, with raw input on, an engine that kept its own copy of the lock function before the guard loaded does not get raw input.

A dropped movement disappears rather than becoming zero, so the game simply receives one event fewer.

Without raw input, the guard has only the limits to go by. On a page less than about 290 pixels wide or high, fake movements fall below the 100-pixel minimum and get through, and so does a fake jump that follows a fast real movement and is less than six times its size.

Fake movements occasionally appear at the moment the pointer is locked, for reasons not yet confirmed. The guard starts over on every lock, so the larger ones are still caught.

## Demo

[`examples/index.html`](examples/index.html) is a small page whose view turns with the mouse and which knows nothing about the guard. Open it and click to lock the mouse. J then sends a fake 2500-pixel jump, G toggles the guard for comparison, and R requests raw input on the next lock. The page shows whether the current lock really got raw input, and the limits for the window's current size.

## Settings and functions at a glance

Settings for `install()`, all optional:

| Setting | Default | What it does |
| --- | --- | --- |
| `threshold` | A quarter of the page's width and height, between 100 and 300 | Movements up to this many pixels on each axis are always kept. A number, `{ x, y }`, or a function returning `{ x, y }`. |
| `ratio` | `6` | A movement must exceed the previous one on the same axis this many times to count as sudden. |
| `calmMs` | `100` | A previous movement older than this many milliseconds means the mouse was still. |
| `rawInput` | `false` | Makes every pointer lock on the page ask for raw input. |
| `events` | `['pointermove', 'mousemove']` | The movement events to check. |
| `target` | `window` | The window to guard. |
| `onSpike` | none | Called with `{ type, dx, dy, size, event }` for each dropped movement. |

Functions and values the package provides:

| Name | What it does |
| --- | --- |
| `install(settings)` | Starts a guard and returns it, with `stats` and `uninstall()`. |
| `guard` | The guard the auto version started; only in `.auto.js` and `mouse-spike-guard/auto`. |
| `requestRawPointerLock(element)` | Locks the mouse with raw input, or normally where that is unsupported, and resolves to whether raw input was used. |
| `createSpikeFilter(settings)` | Returns the bare filter, with `accept(dx, dy, timeMs)`, `reset()` and `stats`. |
| `viewThreshold(window, settings)` | Returns a function that gives both axes' limits from the page's size, for `createSpikeFilter`. |
| `isSpike(size, prevSize, gapMs, settings)` | Applies the rule once, to one axis, and answers whether a movement is fake. |
| `DEFAULTS`, `VIEW_DEFAULTS`, `DEFAULT_EVENTS` | The defaults above. |

## Development and license

See [DEVELOPMENT.md](DEVELOPMENT.md) for working on the package and releasing it. mouse-spike-guard is released under the MIT License.
