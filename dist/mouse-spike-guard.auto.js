/*! mouse-spike-guard v0.1.1 | MIT License */
/* Guards as soon as it loads; MouseSpikeGuard.guard.stats shows what it dropped. */
"use strict";
var MouseSpikeGuard = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/auto.ts
  var auto_exports = {};
  __export(auto_exports, {
    DEFAULTS: () => DEFAULTS,
    DEFAULT_EVENTS: () => DEFAULT_EVENTS,
    createSpikeFilter: () => createSpikeFilter,
    guard: () => guard,
    install: () => install,
    isSpike: () => isSpike,
    requestRawPointerLock: () => requestRawPointerLock
  });

  // src/core.ts
  var DEFAULTS = Object.freeze({ threshold: 300, ratio: 6, calmMs: 100 });
  function isSpike(size, prev, gap, options = DEFAULTS) {
    const { threshold, ratio, calmMs } = withDefaults(options);
    return size > threshold && size > ratio * (gap < calmMs ? prev : 0);
  }
  function createSpikeFilter(options = {}) {
    const opts = withDefaults(options);
    const stats = { dropped: 0, max: 0 };
    let prev = 0;
    let prevAt = -Infinity;
    return {
      accept(dx, dy, time) {
        const size = Math.hypot(dx, dy) || 0;
        const fake = isSpike(size, prev, time - prevAt, opts);
        prev = size;
        prevAt = time;
        if (fake) {
          stats.dropped++;
          stats.max = Math.max(stats.max, size);
        }
        return !fake;
      },
      reset() {
        prev = 0;
        prevAt = -Infinity;
      },
      stats
    };
  }
  function withDefaults(options) {
    var _a, _b, _c;
    return {
      threshold: (_a = options.threshold) != null ? _a : DEFAULTS.threshold,
      ratio: (_b = options.ratio) != null ? _b : DEFAULTS.ratio,
      calmMs: (_c = options.calmMs) != null ? _c : DEFAULTS.calmMs
    };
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

  // src/auto.ts
  var guard = typeof window !== "undefined" ? install() : void 0;
  return __toCommonJS(auto_exports);
})();
