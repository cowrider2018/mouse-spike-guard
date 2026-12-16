# mouse-spike-guard

[English](README.md)

mouse-spike-guard 是給用游標鎖定（pointer lock）讓滑鼠轉動鏡頭的網頁遊戲開發者用的，例如第一、第三人稱遊戲。它不限引擎，純 canvas、Three.js、Babylon.js、Phaser、PlayCanvas，以及 Unity 和 Godot 的網頁版都能用。

## 它解決的問題

有時玩家轉動鏡頭時，轉到某個角度，鏡頭突然多甩半圈以上。問題出在瀏覽器：游標鎖定時，它會在移動途中插入一次不存在的巨大移動。回報多半來自 Windows 上的 Chrome。

開啟原始輸入可以根除成因，但也會跳過玩家在作業系統設定的游標速度與加速，滑鼠手感可能和玩家習慣的不同，而且只有 Chromium 系瀏覽器支援。mouse-spike-guard 則是保留遊戲原本設計行為的解法：滑鼠照原本的方式送進遊戲，只有假移動會在網頁的輸入端、遊戲看到之前被丟掉。遊戲程式碼不用改，通常只要下載一個小模組檔案、在網頁加一行引用。

不鎖定游標的遊戲不會遇到這個問題；Unity、Godot、Unreal 的桌面版直接從作業系統讀取滑鼠，也不會。沒遇過問題的遊戲也可以放心加上，因為真實的移動不會被擋。

## 原理

在 Windows 上的 Chrome，假移動來自游標鎖定的實作方式。為了讓隱藏的游標留在網頁內，它一進入網頁邊緣 15% 的範圍，Chrome 就把它拉回中央，而這段拉回的距離偶爾會被回報成滑鼠移動。所以假移動就是游標到中央的距離：在觸發它的方向上，是網頁寬度或高度的三分之一到一半。它會在前一次真實移動後一毫秒內出現，而且常常連續兩次。玩家在網頁邊緣附近、滑鼠還在移動時點擊鎖定，同樣的拉回也可能成為這次鎖定的第一個移動。開啟原始輸入後，Chrome 不再拉回游標，這些假移動也就不會產生。

這讓防護有了主要的判斷：移動量是網頁寬或高的三分之一到一半，而且距前一次移動不到 2 毫秒、或是這次鎖定的第一個移動，就當作拉回中央而丟掉。沒有人的手能在 2 毫秒內劃過三分之一個螢幕，所以這項判斷不必假設玩家移動得多快。

另一項依速度的判斷作為備援，對付其他原因造成的假移動。超過門檻（網頁寬或高的 25%，介於 100 到 300 像素之間）的移動，若比前 20 毫秒內最快的移動還快六倍以上，就會被丟掉。速度是移動量除以距前一次移動的時間，所以畫面卡頓後一次送來好幾幀的真實移動，不會被誤認成跳動。滑鼠靜止超過 100 毫秒後的第一個移動不做判斷，因為從靜止開始，甩動和假移動看起來一樣；被這項判斷丟掉的移動，會替幾毫秒後的下一個移動擔保，所以手真的這麼快時，最多只少一個事件。

為了不改遊戲程式碼，防護在 window 的 capture 階段監聽事件。這個階段早於 document 和所有元素上的監聽器，所以能在遊戲看到假移動前攔下它。防護只在游標鎖定時、只對滑鼠作用，選單、懸停、觸控螢幕和觸控筆都不受影響。每次重新鎖定游標，兩項判斷都會重新開始。

兩項判斷都在一台 Windows 10 電腦的 Chrome 158 上測過，滑鼠移動從作業系統層級注入，所以每個真實移動都是已知的。測試涵蓋等速轉動、甩動、重新鎖定、小視窗、100% 與 125% 顯示縮放、CPU 滿載，以及約三分鐘混合追蹤、甩動、停頓與重新鎖定的模擬遊玩。在約 62,000 個移動中，防護丟掉了全部 48 個假移動，沒有誤擋任何真實移動。開啟原始輸入時，同樣的操作完全沒有產生假移動。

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

這個網址永遠提供最新版。要固定在確認過的版本，就把版本號加進網址，例如 `mouse-spike-guard@0.3/dist/mouse-spike-guard.auto.js`。

### 一併開啟原始輸入

開啟原始輸入後，Windows 上的 Chrome 不再把游標拉回中央，假移動從根源消失，防護則留作第二道防線。代價是玩家設定的游標速度與加速不再作用，手感可能改變，所以預設不開。要開啟時，改載入不會自動啟動的 `mouse-spike-guard.js`，並傳入 `rawInput: true`：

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

若讓玩家在遊戲設定中切換原始輸入，請先解除鎖定再重新鎖定來套用。在已經鎖定的狀態下直接切換，游標會停在原始輸入留下的螢幕邊緣，往那個方向的移動會遺失。

### 確認是否生效

遊戲執行時按 F12 開啟主控台，輸入：

```js
MouseSpikeGuard.guard.stats
```

結果會依事件類型列出丟掉的假移動次數（`dropped`）、其中屬於拉回中央的次數（`recentred`），以及最大的一次有幾像素（`max`）。一次假移動通常會以 pointer 和 mouse 事件各出現一次，所以兩個數字通常相同，不要相加。零代表還沒發生過，屬正常情況。想親眼看它攔截，可以開[範例頁](#範例)。

用 npm 匯入時沒有這個全域變數，改用 `import { guard } from 'mouse-spike-guard/auto'` 取得同一個物件；自行呼叫 `install()` 時，則看它回傳的防護。

## 進階用法

預設值適合大多數遊戲，本節都是選用。每段先描述情況，再說明做法。

多數調整是傳給 `install()` 的設定，載入方式和開啟原始輸入時相同，例如：

```js
install({ threshold: 600 });
```

### 真實的快速移動被擋掉

只有速度判斷可能把真實移動當成假的，拉回中央則是靠手做不出來的特徵辨識。靈敏度極高，或高 DPI 滑鼠搭配原始輸入時，可把 `threshold` 設成固定的像素數，例如 600，速度判斷的門檻就不再跟著網頁大小變動；也可以分別指定兩個方向，例如 `{ x: 600, y: 300 }`。另一個做法是調高 `ratio`（比之前快幾倍才算突然出現）。

### 假跳動仍會漏掉

最根本的做法是開啟原始輸入。若不能開，調低 `threshold` 或 `ratio` 會讓速度判斷更嚴格，但誤擋真實甩動的機率也會略增。也請看[已知限制](#已知限制)，有些環境還沒測過。

### 統計玩家遇到的次數

想知道玩家端是否真的發生，可以傳函式給 `onSpike`。每丟掉一次移動就會呼叫它，並以 `reason` 告知是哪項判斷丟掉的（`'recentre'` 或 `'speed'`），可用來寫 log 或送到數據分析：

```js
install({
  onSpike: (spike) => console.warn('丟掉一次假移動', spike.dx, spike.dy, spike.reason),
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

移動量若先經過遊戲自己的輸入或重播系統，而非直接來自瀏覽器事件，可以用 `createSpikeFilter()` 單獨取用這兩項判斷。每個移動一到就連同事件的 `timeStamp` 交給它，`accept()` 會回答是否保留，`check()` 還會說明是哪項判斷丟掉的。不能改用畫面幀的時間或整幀的總和，因為拉回中央是靠「距前一次移動不到 2 毫秒」辨識的。每次重新鎖定游標時呼叫 `reset()`。第一項判斷需要 `pageSize()` 提供網頁大小；沒有它就只有速度判斷，門檻固定為 300 像素，除非傳入 `viewThreshold()`：

```js
import { createSpikeFilter, pageSize, viewThreshold } from 'mouse-spike-guard';

const filter = createSpikeFilter({ page: pageSize(), threshold: viewThreshold() });

// 每個滑鼠移動事件：
if (filter.accept(e.movementX, e.movementY, e.timeStamp)) camera.turn(e.movementX, e.movementY);
```

判斷很短，也能直接移植到其他語言，虛擬碼如下（時間以毫秒計）：

```
每次移動 (dx, dy)，時間 t：
    x = |dx|; y = |dy|; gap = t - prevTime
    # 拉回中央
    若（gap < 2 或這是本次鎖定的第一個移動）
            且（x 是網頁寬的 33～52%，或 y 是網頁高的 33～52%）：
        丟掉
    # 速度判斷，只看還沒被丟掉的移動
    calm = gap >= calmMs
    vx = x / step; vy = y / step，其中 calm 時 step = 2，否則 step = max(gap, 2)
    若不是 calm：
        baseX, baseY = prevTime 之前 20 毫秒內保留下來的最快 vx、vy
        若前一次移動是被這項判斷丟掉的，且 gap >= 3：
            把 baseX、baseY 提高到它的 vx、vy
        若（x > limitX 且 vx > ratio * baseX）或（y > limitY 且 vy > ratio * baseY）：
            丟掉
    若 calm：清空保留的速度
    若保留：記下 (t, vx, vy)
    prevTime = t        # 被丟掉時也要更新
每次游標鎖定或解除鎖定：
    清空保留的速度；下一個移動是這次鎖定的第一個
```

### iframe 裡的遊戲

像 itch.io 這樣把遊戲放在 iframe 裡，只要由遊戲自己的網頁載入防護，就不需特別處理。Chrome 拉回游標時看的是整個分頁，所以兩項判斷都依外層網頁的大小計算；外層網頁跨網域、讀不到大小時，改用瀏覽器視窗的大小估計，會比實際網頁略大。若必須由外層網頁載入防護，才要用 `install({ target: iframe.contentWindow })` 指定視窗，且兩個網頁須同源。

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

拉回中央是依 Chrome 看到的網頁大小辨識的，目前只在遊戲佔滿分頁、網頁縮放 100%、沒有停靠開發者工具，以及視窗小到 532 × 314 像素的情況下測過。網頁縮放、iframe 和停靠的開發者工具還沒測，在那之前只有速度判斷能確定涵蓋它們。

其他原因造成、又不超過速度判斷門檻的假移動會漏掉。

## 範例

[`examples/index.html`](examples/index.html) 是一個隨滑鼠轉動畫面的小網頁，本身完全不知道防護存在。開啟後點一下鎖定滑鼠，按 J 會送出和 Chrome 一樣的假跳動：先一個小移動，同一毫秒內再跳網頁寬度的 36%；按 G 開關防護以便對照，按 R 則在下次鎖定時要求原始輸入。畫面會顯示這次鎖定是否真的用上原始輸入，以及目前視窗大小下速度判斷的門檻。

## 設定與函式一覽

`install()` 的設定，全部可省略：

| 設定 | 預設值 | 作用 |
| --- | --- | --- |
| `threshold` | 網頁寬、高的 25%，介於 100～300 | 各方向不超過此像素數的移動，速度判斷一律保留。可填一個數字、`{ x, y }` 或回傳 `{ x, y }` 的函式。 |
| `ratio` | `6` | 速度判斷中，比之前快幾倍才算突然出現。 |
| `calmMs` | `100` | 超過此毫秒數沒有移動，即視為滑鼠靜止。 |
| `page` | 分頁的網頁 | 回傳網頁 `{ width, height }` 的函式，用來辨識拉回中央。 |
| `rawInput` | `false` | 讓網頁上每次游標鎖定都要求原始輸入。 |
| `events` | `['pointermove', 'mousemove']` | 要檢查的移動事件。 |
| `target` | `window` | 要防護的視窗。 |
| `onSpike` | 無 | 每丟掉一次移動，以 `{ type, dx, dy, size, reason, event }` 呼叫。 |

套件提供的函式與數值：

| 名稱 | 作用 |
| --- | --- |
| `install(設定)` | 啟動並回傳防護，含 `stats` 與 `uninstall()`。 |
| `guard` | 自動版啟動的防護，僅 `.auto.js` 與 `mouse-spike-guard/auto` 提供。 |
| `requestRawPointerLock(元素)` | 以原始輸入鎖定滑鼠，不支援時改用一般鎖定；回傳是否用上原始輸入。 |
| `createSpikeFilter(設定)` | 回傳單純的過濾器，含 `accept(dx, dy, timeMs)`、`check(dx, dy, timeMs)`、`reset()`、`stats`。 |
| `pageSize(視窗)` | 回傳取得分頁網頁大小的函式，可傳給 `createSpikeFilter`。 |
| `viewThreshold(視窗, 設定)` | 回傳依網頁大小計算速度判斷門檻的函式，可傳給 `createSpikeFilter`。 |
| `DEFAULTS`、`VIEW_DEFAULTS`、`DEFAULT_EVENTS` | 上述的預設值。 |

## 開發與授權

修改與發版流程見 [DEVELOPMENT.md](DEVELOPMENT.md)（英文）。授權為 MIT。
