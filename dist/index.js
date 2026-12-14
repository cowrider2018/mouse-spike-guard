/*! mouse-spike-guard v0.1.1 | MIT License */

// src/core.ts
var DEFAULTS = Object.freeze({ threshold: 300, ratio: 6, calmMs: 100 });
function isSpike(size, prev, gap, options = DEFAULTS) {
  var _a, _b, _c;
  return rule(
    size,
    prev,
    gap,
    (_a = options.threshold) != null ? _a : DEFAULTS.threshold,
    (_b = options.ratio) != null ? _b : DEFAULTS.ratio,
    (_c = options.calmMs) != null ? _c : DEFAULTS.calmMs
  );
}
function createSpikeFilter(options = {}) {
  var _a, _b, _c;
  const ratio = (_a = options.ratio) != null ? _a : DEFAULTS.ratio;
  const calmMs = (_b = options.calmMs) != null ? _b : DEFAULTS.calmMs;
  const limits = toLimits((_c = options.threshold) != null ? _c : DEFAULTS.threshold);
  const stats = { dropped: 0, max: 0 };
  let prevX = 0;
  let prevY = 0;
  let prevAt = -Infinity;
  return {
    accept(dx, dy, time) {
      const x = Math.abs(dx) || 0;
      const y = Math.abs(dy) || 0;
      const gap = time - prevAt;
      const limit = limits();
      const fake = rule(x, prevX, gap, limit.x, ratio, calmMs) || rule(y, prevY, gap, limit.y, ratio, calmMs);
      prevX = x;
      prevY = y;
      prevAt = time;
      if (fake) {
        stats.dropped++;
        stats.max = Math.max(stats.max, Math.hypot(x, y));
      }
      return !fake;
    },
    reset() {
      prevX = 0;
      prevY = 0;
      prevAt = -Infinity;
    },
    stats
  };
}
function rule(size, prev, gap, threshold, ratio, calmMs) {
  return size > threshold && size > ratio * (gap < calmMs ? prev : 0);
}
function toLimits(threshold) {
  if (typeof threshold === "function") return threshold;
  const fixed = typeof threshold === "number" ? { x: threshold, y: threshold } : { x: threshold.x, y: threshold.y };
  return () => fixed;
}

// src/guard.ts
var DEFAULT_EVENTS = Object.freeze(["pointermove", "mousemove"]);
function install(options = {}) {
  var _a, _b;
  const win = (_a = options.target) != null ? _a : window;
  const doc = win.document;
  const types = (_b = options.events) != null ? _b : DEFAULT_EVENTS;
  const filters = /* @__PURE__ */ new Map();
  const stats = {};
  for (const type of types) {
    const filter = createSpikeFilter(options);
    filters.set(type, filter);
    stats[type] = filter.stats;
  }
  const onMove = (e) => {
    var _a2;
    if (!doc.pointerLockElement) return;
    const pointerType = e.pointerType;
    if (pointerType && pointerType !== "mouse") return;
    const m = e;
    const dx = m.movementX || 0;
    const dy = m.movementY || 0;
    if (filters.get(e.type).accept(dx, dy, e.timeStamp)) return;
    e.stopImmediatePropagation();
    (_a2 = options.onSpike) == null ? void 0 : _a2.call(options, { type: e.type, dx, dy, size: Math.hypot(dx, dy), event: m });
  };
  const onLockChange = () => {
    for (const filter of filters.values()) filter.reset();
  };
  for (const type of types) win.addEventListener(type, onMove, true);
  doc.addEventListener("pointerlockchange", onLockChange);
  let installed = true;
  return {
    stats,
    uninstall() {
      if (!installed) return;
      installed = false;
      for (const type of types) win.removeEventListener(type, onMove, true);
      doc.removeEventListener("pointerlockchange", onLockChange);
    }
  };
}

// src/lock.ts
var rawSupported = true;
function requestRawPointerLock(el) {
  const request = (raw) => {
    try {
      const result = el.requestPointerLock.call(el, raw ? { unadjustedMovement: true } : void 0);
      return result && typeof result.then === "function" ? result : Promise.resolve();
    } catch (e) {
      return Promise.reject(e);
    }
  };
  if (!rawSupported) return request(false);
  return request(true).catch((e) => {
    if ((e == null ? void 0 : e.name) !== "NotSupportedError") throw e;
    rawSupported = false;
    return request(false);
  });
}
export {
  DEFAULTS,
  DEFAULT_EVENTS,
  createSpikeFilter,
  install,
  isSpike,
  requestRawPointerLock
};
