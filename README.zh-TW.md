# mouse-spike-guard

[English](README.md)

游標鎖定時，瀏覽器（最常見的是 Windows 上的 Chrome）偶爾會回報一次又大又假的滑鼠移動。在第一或第三人稱遊戲裡，這會讓鏡頭在一幀之內被甩一大圈。

mouse-spike-guard 會在遊戲收到這些假跳動之前把它們丟掉，遊戲程式碼完全不用改。檔案大約 5 KB，沒有任何依賴。

## 快速開始：一個 script 標籤

1. 下載 [`dist/mouse-spike-guard.auto.js`](dist/mouse-spike-guard.auto.js)，放在專案的任何位置。
2. 在 `<head>` 裡、遊戲自己的 script 之前載入它：

```html
<script src="路徑/mouse-spike-guard.auto.js"></script>
```

這樣就完成了。它擋在頁面上所有輸入監聽器的前面，所以任何在網頁裡跑的引擎都適用，包括純 canvas、Three.js、Babylon.js、Phaser、PlayCanvas，以及 Unity 和 Godot 的網頁版匯出。直接從硬碟開啟的頁面也能用。

想知道擋了多少次，在瀏覽器 console 執行：

```js
MouseSpikeGuard.guard.stats   // { pointermove: { dropped, max }, mousemove: { dropped, max } }
```

用 CDN 載入：

```html
<script src="https://cdn.jsdelivr.net/npm/mouse-spike-guard/dist/mouse-spike-guard.auto.js"></script>
```

## 用 npm 和 bundler

```sh
npm install mouse-spike-guard
```

把這行放在入口檔的第一個 import：

```js
import 'mouse-spike-guard/auto';
```

要傳參數的話，改成自己啟動防護：

```js
import { install } from 'mouse-spike-guard';

const guard = install({ onSpike: (s) => console.debug('擋下一次假跳動', s.size, 'px') });
```

套件是 ESM 格式。bundler，以及 Node 20.19 或 22.12 以上，用 `import` 或 `require()` 都能載入。在伺服器上（沒有 `window`）`mouse-spike-guard/auto` 什麼都不做，所以伺服器端渲染也可以 import。

不用 bundler 又想傳參數，就用 `dist/mouse-spike-guard.js`。它只會定義全域變數，不會自動啟動防護：

```html
<script src="路徑/mouse-spike-guard.js"></script>
<script>MouseSpikeGuard.install({ ratio: 8 });</script>
```

## 各引擎的放法

| 引擎 | script 標籤放哪裡 |
| --- | --- |
| Three.js、Babylon.js、Phaser、PlayCanvas、純 canvas | 你的 `index.html`；或在入口檔第一行 `import 'mouse-spike-guard/auto'`。 |
| Unity WebGL | 自訂 WebGL 範本：把檔案放進 `Assets/WebGLTemplates/<你的範本>/`，在那個範本的 `index.html` 的 `<head>` 加上標籤。 |
| Godot 4 網頁匯出 | Export → Web → HTML → **Head Include** 加上標籤，再把檔案複製到匯出的 `index.html` 旁邊。 |
| 其他在瀏覽器裡跑的遊戲 | 頁面的 `<head>`，遊戲載入之前。 |

## 參數

所有參數都可以省略。

| 參數 | 預設 | 意思 |
| --- | --- | --- |
| `threshold` | `300` | 不超過這麼多 px 的移動，一律不會被丟掉。 |
| `ratio` | `6` | 超過前一次移動的 `ratio` 倍，才算可疑。 |
| `calmMs` | `100` | 前一次移動如果超過這麼多 ms 以前，就當作手原本是靜止的：前一次移動算 0。 |
| `events` | `['pointermove', 'mousemove']` | 要防護的移動事件。 |
| `target` | `window` | 要防護的 window，例如 iframe 的 `contentWindow`。 |
| `onSpike` | 無 | 每丟掉一次移動，就用 `{ type, dx, dy, size, event }` 呼叫它。 |

## API

- **`install(options?)`**：開始防護，回傳 `Guard`。
  - `guard.stats`：依事件類型記錄丟掉的移動，格式是 `{ dropped, max }`。一次假跳動通常會同時以 `pointermove` 和 `mousemove` 出現，所以只看其中一種，不要加總。
  - `guard.uninstall()`：停止防護。
- **`requestRawPointerLock(element)`**：用原始輸入鎖定游標，見下一節。
- **`createSpikeFilter(options?)`**：單純的過濾器，給用自己方式讀輸入的遊戲。
  - `filter.accept(dx, dy, timeMs)`：遇到假跳動回傳 `false`。
  - `filter.reset()`：每次重新鎖定游標時要呼叫。
  - `filter.stats`：丟掉的次數。
- **`isSpike(size, prevSize, gapMs, options?)`**：判斷規則本身，一個純函式。
- **`DEFAULTS`**、**`DEFAULT_EVENTS`**：上面表格列的預設值。

## 原始輸入（選用）

`requestRawPointerLock(canvas)` 會帶著 `unadjustedMovement` 要求鎖定游標。這樣瀏覽器回報的是滑鼠本身的移動量，不經過作業系統的滑鼠加速，假跳動也會比較少。瀏覽器不支援時，會改用一般的鎖定。

原始輸入會改變滑鼠的手感，適合需要瞄準的遊戲，但不見得適合每種遊戲。所以這是選用功能，防護本身不會呼叫它。在原本呼叫 `requestPointerLock()` 的地方，從點擊事件裡呼叫：

```js
canvas.addEventListener('click', () => MouseSpikeGuard.requestRawPointerLock(canvas));
```

## 運作原理

真實的快速甩動是一次一次逐漸變大的。假跳動則是緊接在一次小移動之後出現，或是在靜止中突然出現。所以一次移動同時符合「大於 `threshold`」和「超過前一次的 `ratio` 倍」，就會被丟掉。

防護在 `window` 的 capture 階段監聽，這個階段比 document 和任何元素上的監聽器都早執行。要丟掉的移動會被 `stopImmediatePropagation()` 擋下，遊戲根本收不到這個事件。它只在游標鎖定時作用，而且只處理滑鼠，懸停、UI、觸控和觸控筆都不受影響。

移植到其他語言時，規則如下：

```
每次移動 (dx, dy)，時間 t：
    size = length(dx, dy)
    base = 若 t - prevTime < calmMs 則 prevSize，否則 0
    drop = size > threshold 且 size > ratio * base
    prevSize = size; prevTime = t      # 丟掉時也更新：如果手真的這麼快，下一次就會通過
每次游標鎖定狀態改變：
    prevSize = 0; prevTime = -infinity  # 鎖定後的第一次移動最常是假的
```

## 限制

- 要最先載入。比它更早註冊在 `window` capture 階段的監聽器，會在它之前執行。
- 被丟掉的移動是整個消失，不是變成 0：遊戲就是收不到那一次事件。
- 預設不防護 `pointerrawupdate`，因為一監聽它，瀏覽器就會開始送這個事件。如果遊戲有用到，把它加進 `events`。
- 預設值來自一款遊戲的第三人稱鏡頭。300 px 以下的移動一律不會被丟掉。緊接在一次快速真實移動後面、而且不到它 6 倍大的假跳動會漏掉。需要的話請調整 `threshold` 和 `ratio`。

## 範例

在瀏覽器打開 [`examples/index.html`](examples/index.html)，點一下鎖定滑鼠，然後：

- **J**：注入一次 2500 px 的假跳動。
- **G**：開關防護，方便對照。
- **R**：下次鎖定時使用原始輸入。

## 開發

```sh
npm install
npm run check   # 打包、型別檢查、測試
```

`dist/` 有 commit 進 repo，不用打包也能直接下載。修改 `src/` 之後，commit 前要先執行 `npm run build`。

## 授權

MIT
