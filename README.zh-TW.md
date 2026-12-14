# mouse-spike-guard

[English](README.md)

mouse-spike-guard 是給用游標鎖定（pointer lock）讓滑鼠轉動鏡頭的網頁遊戲開發者用的，例如第一、第三人稱遊戲。它不限引擎，純 canvas、Three.js、Babylon.js、Phaser、PlayCanvas，以及 Unity 和 Godot 的網頁版都能用。

## 它解決的問題

有時玩家轉動鏡頭時，轉到某個角度，鏡頭突然多甩半圈以上。問題出在瀏覽器：游標鎖定時，它會在移動途中插入一次不存在的巨大移動。回報多半來自 Windows 上的 Chrome。

mouse-spike-guard 在網頁的輸入端、事件送進遊戲之前就丟掉假移動，所以遊戲程式碼不用改，通常只要下載一個小模組檔案、在網頁加一行引用。

不鎖定游標的遊戲不會遇到這個問題；Unity、Godot、Unreal 的桌面版直接從作業系統讀取滑鼠，也不會。沒遇過問題的遊戲也可以放心加上，因為合理的移動不會誤擋。

## 原理

在 Windows 上的 Chrome，假移動來自游標鎖定的實作方式：隱藏的游標一進入網頁邊緣 15% 的範圍，Chrome 就把它拉回中央，而這段拉回的距離有時會被回報成滑鼠移動。所以假移動約是網頁寬度（水平）或高度（垂直）的 35%，每轉過一段固定角度就可能出現一次。開啟原始輸入後，Chrome 直接讀取滑鼠的移動量、不再拉回游標，這種假移動也就不會產生。

真實的快速甩動會在連續幾個事件中逐漸變大；假移動則是一口氣出現，比前一次大上好幾倍，而且通常集中在水平或垂直其中一個方向。因此防護把兩個方向分開判斷：任一方向的移動同時超過該方向的門檻、且超過前一次同方向移動的六倍，就會被丟掉。門檻跟著網頁大小變動，取寬度或高度的 25%，介於 100 到 300 像素之間。前一次移動若在 100 毫秒以前，就視為滑鼠原本靜止，此時超過門檻的移動都算突然出現。

被丟掉的移動仍算作下一次的「前一次移動」，所以手如果真的這麼快，下一次就會通過。每次重新鎖定游標，判斷也會從靜止狀態重新開始。

為了不改遊戲程式碼，防護在 window 的 capture 階段監聽事件。這個階段早於 document 和所有元素上的監聽器，所以能在遊戲看到假移動前攔下它。防護只在游標鎖定時、只對滑鼠作用，選單、懸停、觸控螢幕和觸控筆都不受影響。

## 使用方式

每種方式都是在遊戲開始前載入一個小檔案，你可以選擇你認為方便的方法，以下是說明。

### 一般 HTML 遊戲

下載 [`dist/mouse-spike-guard.auto.js`](dist/mouse-spike-guard.auto.js) 放進遊戲資料夾任何位置，再在網頁 `<head>` 中、遊戲 script 之前加一行，路徑指向該檔案：

```html
<script src="mouse-spike-guard.auto.js"></script>
```

這樣就完成了。網頁載入時它就會開始作用，直接從硬碟開啟的網頁也有效。

### npm 與 bundler

用 Vite、webpack、Parcel 等工具建置的遊戲，安裝套件後，在入口檔最上方、其他 import 之前匯入：

```sh
npm install mouse-spike-guard
```

```js
import 'mouse-spike-guard/auto';
```

匯入即啟動防護，不需其他程式碼。伺服器端渲染時沒有 window，它不會做任何事，所以 SSR 框架也能放心匯入。

### Unity WebGL

Unity 用 WebGL 範本產生網頁，所以要加在自訂範本裡。先在 `Assets/WebGLTemplates/` 下建立範本資料夾（或把內建範本複製過去），放入 `mouse-spike-guard.auto.js`，並在範本 `index.html` 的 `<head>` 加上那行 script。接著在 Player Settings → Resolution and Presentation 選擇這個範本，照常建置即可。

### Godot 網頁匯出

在 Godot 4 開啟 Project → Export，選 Web 預設，在 HTML 下的 **Head Include** 加上那行 script，匯出後把 `mouse-spike-guard.auto.js` 複製到 `index.html` 旁。若改放下一節的 CDN 那行，就不必複製檔案。

### CDN

遊戲確定能連網的話，可以從 jsDelivr 載入，只要一行：

```html
<script src="https://cdn.jsdelivr.net/npm/mouse-spike-guard/dist/mouse-spike-guard.auto.js"></script>
```

這個網址永遠提供最新版。要固定在確認過的版本，就把版本號加進網址，例如 `mouse-spike-guard@0.2/dist/mouse-spike-guard.auto.js`。

### 建議：開啟原始輸入

開啟原始輸入後，Windows 上的 Chrome 不再把游標拉回中央，假移動從根源消失，防護則留作第二道防線。代價是作業系統的滑鼠加速會關閉，手感可能改變，所以預設不開。要開啟時，改載入不會自動啟動的 `mouse-spike-guard.js`，並傳入 `rawInput: true`：

```html
<script src="mouse-spike-guard.js"></script>
<script>MouseSpikeGuard.install({ rawInput: true });</script>
```

用 bundler 的遊戲則是：

```js
import { install } from 'mouse-spike-guard';

install({ rawInput: true });
```

開啟後，網頁上每一次游標鎖定都會要求原始輸入，包括 Unity、Godot 等引擎自己發出的鎖定；瀏覽器不支援時改用一般鎖定。Unity 和 Godot 只要把上面那兩行 script 放進範本或 Head Include 即可。

### 確認是否生效

遊戲執行時按 F12 開啟主控台，輸入：

```js
MouseSpikeGuard.guard.stats
```

結果是目前丟掉的假移動次數。一次假移動通常會以 pointer 和 mouse 事件各出現一次，所以兩個數字通常相同，不要相加。零代表還沒發生過，屬正常情況。想親眼看它攔截，可以開[範例頁](#範例)。

用 npm 匯入時沒有這個全域變數，改用 `import { guard } from 'mouse-spike-guard/auto'` 取得同一個物件；自行呼叫 `install()` 時，則看它回傳的防護。

## 進階用法

預設值適合大多數遊戲，本節都是選用。每段先描述情況，再說明做法。

多數調整是傳給 `install()` 的設定，載入方式和開啟原始輸入時相同，例如：

```js
install({ threshold: 600 });
```

### 真實的快速移動被擋掉

靈敏度極高，或高 DPI 滑鼠搭配原始輸入時，真實移動也可能大到像假的。這時可把 `threshold` 設成固定的像素數，例如 600，門檻就不再跟著網頁大小變動；也可以分別指定兩個方向，例如 `{ x: 600, y: 300 }`。另一個做法是調高 `ratio`（比前一次大幾倍才算突然出現）。

### 假跳動仍會漏掉

最根本的做法是開啟原始輸入。若不能開，鏡頭仍偶爾跳動多半是因為假移動緊接在快速的真實移動之後，顯得不夠突兀；把 `ratio` 調低（例如 4）會更嚴格，但誤擋真實甩動的機率也會略增。

### 統計玩家遇到的次數

想知道玩家端是否真的發生，可以傳函式給 `onSpike`。每丟掉一次移動就會呼叫它，可用來寫 log 或送到數據分析：

```js
install({
  onSpike: (spike) => console.warn('丟掉一次假移動', spike.dx, spike.dy),
});
```

### 確認原始輸入是否真的生效

瀏覽器可能拒絕原始輸入而改用一般鎖定。遊戲若想知道結果，可以改用 `requestRawPointerLock(canvas)` 自己鎖定，它會回傳 `true`（用上原始輸入）或 `false`（一般鎖定）。同樣必須在點擊或按鍵事件中呼叫：

```js
canvas.addEventListener('click', async () => {
  const raw = await MouseSpikeGuard.requestRawPointerLock(canvas);
  console.log(raw ? '原始輸入' : '一般鎖定');
});
```

### 自行處理輸入的遊戲

移動量若先經過遊戲自己的輸入或重播系統，而非直接來自瀏覽器事件，可以用 `createSpikeFilter()` 單獨取用判斷規則：把每次移動連同毫秒時間交給它，它會回答是否保留；每次重新鎖定游標時呼叫 `reset()`。單獨使用時門檻固定為 300 像素，要跟著網頁大小變動就傳入 `viewThreshold()`：

```js
import { createSpikeFilter, viewThreshold } from 'mouse-spike-guard';

const filter = createSpikeFilter({ threshold: viewThreshold() });

// 每次滑鼠移動：
if (filter.accept(dx, dy, timeMs)) camera.turn(dx, dy);
```

規則很短，也能直接移植到其他語言，虛擬碼如下：

```
每次移動 (dx, dy)，時間 t：
    水平和垂直各判斷一次，任一方向成立就丟掉這次移動：
        size = 該方向的移動量絕對值（|dx| 或 |dy|）
        limit = 網頁寬（或高）× 0.25，限制在 100～300 之間
        base = 若 t - prevTime < calmMs 則為該方向的前一次移動量，否則為 0
        成立條件：size > limit 且 size > ratio * base
    prevX = |dx|; prevY = |dy|; prevTime = t        # 被丟掉時也要更新
每次游標鎖定或解除鎖定：
    prevX = prevY = 0; prevTime = 負無限大
```

### iframe 裡的遊戲

像 itch.io 這樣把遊戲放在 iframe 裡，只要由遊戲自己的網頁載入防護，就不需特別處理。Chrome 拉回游標時看的是整個分頁，所以門檻依外層網頁的大小計算；外層網頁跨網域、讀不到大小時，改用瀏覽器視窗的大小估計，會比實際網頁略大。若必須由外層網頁載入防護，才要用 `install({ target: iframe.contentWindow })` 指定視窗，且兩個網頁須同源。

### pointerrawupdate

`pointerrawupdate` 是 Chromium 的高頻移動事件。光是監聽它，瀏覽器就會開始送出，所以預設不處理。遊戲已在使用的話，可以一併納入：

```js
install({ events: ['pointermove', 'mousemove', 'pointerrawupdate'] });
```

### 關閉防護

對 `install()` 回傳的防護呼叫 `uninstall()` 即可移除，之後所有移動都會原樣送達遊戲，開啟過的原始輸入設定也會還原。由 `.auto.js` 啟動的防護是 `MouseSpikeGuard.guard`，呼叫 `MouseSpikeGuard.guard.uninstall()` 即可關閉。

## 已知限制

防護要比遊戲先載入。瀏覽器依加入順序呼叫 window 上的 capture 監聽器，所以比防護更早加入的監聽器仍會收到假移動；開啟原始輸入時，若引擎在防護載入前就先記下了鎖定函式，也不會用上原始輸入。

被丟掉的移動是整個消失，不是變成零，遊戲只是少收到一次事件。

沒開原始輸入時，防護只能靠門檻判斷。網頁寬或高不到約 290 像素時，假移動會小於 100 像素的門檻下限而漏掉；緊接在快速真實移動之後、且不到其六倍的假跳動也會漏掉。

鎖定游標的瞬間偶爾也會出現假移動，原因尚未確認。防護每次鎖定都重新判斷，所以較大的仍能擋下。

## 範例

[`examples/index.html`](examples/index.html) 是一個隨滑鼠轉動畫面的小網頁，本身完全不知道防護存在。開啟後點一下鎖定滑鼠，按 J 送出 2500 像素的假跳動，按 G 開關防護以便對照，按 R 則在下次鎖定時要求原始輸入。畫面會顯示這次鎖定是否真的用上原始輸入，以及目前視窗大小下的門檻。

## 設定與函式一覽

`install()` 的設定，全部可省略：

| 設定 | 預設值 | 作用 |
| --- | --- | --- |
| `threshold` | 網頁寬、高的 25%，介於 100～300 | 各方向不超過此像素數的移動一律保留。可填一個數字、`{ x, y }` 或回傳 `{ x, y }` 的函式。 |
| `ratio` | `6` | 超過前一次同方向移動的幾倍才算突然出現。 |
| `calmMs` | `100` | 前一次移動早於此毫秒數，即視為原本靜止。 |
| `rawInput` | `false` | 讓網頁上每次游標鎖定都要求原始輸入。 |
| `events` | `['pointermove', 'mousemove']` | 要檢查的移動事件。 |
| `target` | `window` | 要防護的視窗。 |
| `onSpike` | 無 | 每丟掉一次移動，以 `{ type, dx, dy, size, event }` 呼叫。 |

套件提供的函式與數值：

| 名稱 | 作用 |
| --- | --- |
| `install(設定)` | 啟動並回傳防護，含 `stats` 與 `uninstall()`。 |
| `guard` | 自動版啟動的防護，僅 `.auto.js` 與 `mouse-spike-guard/auto` 提供。 |
| `requestRawPointerLock(元素)` | 以原始輸入鎖定滑鼠，不支援時改用一般鎖定；回傳是否用上原始輸入。 |
| `createSpikeFilter(設定)` | 回傳單純的過濾器，含 `accept(dx, dy, timeMs)`、`reset()`、`stats`。 |
| `viewThreshold(視窗, 設定)` | 回傳依網頁大小計算兩個方向門檻的函式，可傳給 `createSpikeFilter`。 |
| `isSpike(size, prevSize, gapMs, 設定)` | 對單一方向套用一次規則，判斷某次移動是否為假。 |
| `DEFAULTS`、`VIEW_DEFAULTS`、`DEFAULT_EVENTS` | 上述的預設值。 |

## 開發與授權

修改與發版流程見 [DEVELOPMENT.md](DEVELOPMENT.md)（英文）。授權為 MIT。
