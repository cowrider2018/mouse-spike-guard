# mouse-spike-guard

[繁體中文](README.zh-TW.md)

mouse-spike-guard is for developers of browser games that turn the camera with a pointer-locked mouse, such as first- and third-person games. It works with any engine: plain canvas, Three.js, Babylon.js, Phaser, PlayCanvas, and Unity or Godot web builds.

## The problem it solves

Sometimes, as a player turns the camera past a certain angle, it suddenly jumps an extra half turn or more. The cause is the browser: under pointer lock, it slips one huge movement that never happened into the middle of real movement. Most reports come from Chrome on Windows.

Turning on raw input removes the cause, but it also bypasses the pointer speed and acceleration players have set in their operating system, so the mouse may no longer feel the way they are used to, and only Chromium browsers support it. mouse-spike-guard is the fix that keeps your game as you designed it: the mouse reaches the game the same way as before, and only the fake movements are dropped, at the page's input, before the game sees them. The game's code stays as it is; usually you only download one small script file and add one line to the page that loads it.

Games that never lock the pointer are not affected, and neither are desktop builds of Unity, Godot or Unreal, which read the mouse from the operating system. A game that has never seen the glitch can still add the guard safely, because real movements are not dropped.

## How it works

In Chrome on Windows, fake movements come from the way pointer lock is implemented. To keep the hidden cursor inside the page, Chrome moves it back to the centre whenever it enters the outer 15% of the page, and now and then that trip is reported as mouse movement. A fake movement is therefore the distance from the cursor to the centre: along the axis that set it off, at least a third of the page's width or height. It arrives within a millisecond of the real movement before it, often twice in a row. The same trip can also appear as the first movement of a lock, when the player clicks near the edge of the page while the mouse is moving. With raw input, Chrome stops moving the cursor back, so these fake movements never arise.

Real movement, on the other hand, arrives once a frame, and the few real movements that follow another within 2 ms are small, because no hand crosses a third of the page in 2 ms. So the guard drops a movement when, along either axis, it is at least a third of the page's width or height, and it arrives less than 2 ms after the one before it or as the first movement of a lock. The rule makes no assumptions about how fast players move, so a real flick is kept however fast it is and whatever the frame rate.

To leave the game's code untouched, the guard listens on the window in the capture phase. That phase runs before every listener on the document or an element, so the guard can stop a fake movement before the game sees it. It acts only while the pointer is locked and only on the mouse, so menus, hover, touchscreen and pen input are unaffected. Each time the pointer is locked again, the guard starts afresh.

The rule was tested in Chrome 158 on one Windows 10 machine, with mouse movement injected at the operating-system level so that every real movement was known. The tests covered steady turns, flicks, relocks, a small window, 100% and 125% display scaling, 143 Hz and 60 Hz displays and full CPU load, including about nine minutes of simulated play mixing tracking, flicks, pauses and relocks. Of about 81,000 movements, the guard dropped all 60 fake ones and none of the real ones. With raw input on, the same play produced no fake movements at all.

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

This address always serves the latest version. To pin a version you have tested, add it to the address, as in `mouse-spike-guard@0.3/dist/mouse-spike-guard.auto.js`.

### Raw input as well

With raw input, Chrome on Windows no longer moves the cursor back to the centre, so fake movements are gone at the source and the guard stays on as a second line of defence. The cost is that players' pointer speed and acceleration settings stop applying, which can change how the mouse feels, so it is off by default. To turn it on, load `mouse-spike-guard.js`, which does not start by itself, and pass `rawInput: true`:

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

If players can switch raw input in the game's settings, apply the change by unlocking the pointer and locking it again. Changing it on a lock that is already held leaves the cursor at the screen edge where raw input left it, and movement towards that edge is lost.

### Checking that it works

While the game runs, press F12 to open the console and type:

```js
MouseSpikeGuard.guard.stats
```

For each event type, the result shows how many fake movements were dropped (`dropped`) and the largest in pixels (`max`). One fake movement usually arrives as both a pointer event and a mouse event, so the two counts normally match and should not be added. Zero means no glitch has happened yet, which is normal. To watch the guard catch one, open the [demo](#demo).

With an npm import there is no global, but `import { guard } from 'mouse-spike-guard/auto'` gives the same object; if you call `install()` yourself, look at the guard it returns.

## Advanced use

The defaults suit most games, so this section is optional. Each part describes a situation, then what to do. Settings for `install()` are passed the same way as for raw input.

### Fake jumps still get through

First check the [known limits](#known-limits), since some set-ups have not been tested yet. The fix at the root is raw input, which stops Chrome from moving the cursor back at all.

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

If movement passes through the game's own input or replay system instead of coming straight from browser events, `createSpikeFilter()` provides the rule alone. It needs the page's size, which `pageSize()` reads. Pass it each movement as it arrives, with its event's `timeStamp`, and `accept()` answers whether to keep it. A frame's time or a frame's total will not do, because a fake movement is recognised by arriving within 2 ms of the movement before it. Call `reset()` whenever the pointer is locked again.

```js
import { createSpikeFilter, pageSize } from 'mouse-spike-guard';

const filter = createSpikeFilter({ page: pageSize() });

// for every mouse movement event:
if (filter.accept(e.movementX, e.movementY, e.timeStamp)) camera.turn(e.movementX, e.movementY);
```

The rule is short enough to port to another language. In pseudocode, with times in milliseconds:

```
for each movement (dx, dy) at time t:
    soon = this is the first movement of the lock, or t - prevTime < 2
    prevTime = t                      # also when the movement is dropped
    drop it if soon and (|dx| >= 0.33 * page width or |dy| >= 0.33 * page height)
whenever the pointer is locked or unlocked:
    the next movement is the first of the lock
```

### Games in an iframe

Games shown in an iframe, as on itch.io, need nothing special as long as the game's own page loads the guard. Chrome moves the cursor back based on the whole tab, so the guard uses the outer page's size; where the outer page is on another origin and its size cannot be read, the browser window's size stands in, which is slightly larger. Only if the outer page has to load the guard, point it at the game's window with `install({ target: iframe.contentWindow })`, which requires both pages to share an origin.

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

The jump back to the centre is recognised from the page's size as Chrome sees it, which has so far been tested only with the game filling the tab at 100% page zoom, without docked developer tools, in windows down to 532 × 314 pixels. Page zoom, iframes and docked developer tools are still to be tested, and the guard may miss fake movements there.

The smaller the window, the smaller a third of it. In a window only a few hundred pixels high, a very fast real movement that comes right after Chrome moves the cursor back could reach that size and be dropped; the tests found none at 532 × 314 pixels.

A fake movement of another cause, one that is smaller than a third of the page or does not arrive within 2 ms of the movement before it, gets through. None has been seen so far.

## Demo

[`examples/index.html`](examples/index.html) is a small page whose view turns with the mouse and which knows nothing about the guard. Open it and click to lock the mouse. J then sends what Chrome sends, a small movement followed within the same millisecond by a jump of 36% of the page's width; G toggles the guard for comparison, and R requests raw input on the next lock. The page shows whether the current lock really got raw input, and how large a jump back to the centre is at the window's current size.

## Settings and functions at a glance

Settings for `install()`, all optional:

| Setting | Default | What it does |
| --- | --- | --- |
| `page` | The tab's page | A function returning the page's `{ width, height }`, for recognising the jump back to the centre. |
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
| `createSpikeFilter({ page })` | Returns the bare filter, with `accept(dx, dy, timeMs)`, `reset()` and `stats`. |
| `pageSize(window)` | Returns a function that gives the tab's page size, for `createSpikeFilter`. |
| `DEFAULT_EVENTS` | The default for `events`. |

## Development and license

See [DEVELOPMENT.md](DEVELOPMENT.md) for working on the package and releasing it. mouse-spike-guard is released under the MIT License.
