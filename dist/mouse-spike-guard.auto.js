/*! mouse-spike-guard v0.2.0 | MIT License */
/* Guards as soon as it loads; MouseSpikeGuard.guard.stats shows what it dropped. */
"use strict";
var MouseSpikeGuard = (() => {
  var __defProp = Object.defineProperty;
  var __defProps = Object.defineProperties;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getOwnPropSymbols = Object.getOwnPropertySymbols;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __propIsEnum = Object.prototype.propertyIsEnumerable;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __spreadValues = (a, b) => {
    for (var prop in b || (b = {}))
      if (__hasOwnProp.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    if (__getOwnPropSymbols)
      for (var prop of __getOwnPropSymbols(b)) {
        if (__propIsEnum.call(b, prop))
          __defNormalProp(a, prop, b[prop]);
      }
    return a;
  };
  var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));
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
    VIEW_DEFAULTS: () => VIEW_DEFAULTS,
    createSpikeFilter: () => createSpikeFilter,
    guard: () => guard,
    install: () => install,
    isSpike: () => isSpike,
    pageSize: () => pageSize,
    requestRawPointerLock: () => requestRawPointerLock,
    viewThreshold: () => viewThreshold
  });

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

  // src/lock.ts
  var rawSupported = true;
  function lockWithRawInput(el, lock, options) {
    const request = (raw) => {
      try {
        const result = lock.call(el, raw ? __spreadProps(__spreadValues({}, options), { unadjustedMovement: true }) : options);
        return result && typeof result.then === "function" ? result.then(() => raw) : Promise.resolve(false);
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
  function requestRawPointerLock(el) {
    return lockWithRawInput(el, el.requestPointerLock);
  }
  function rawInputForAllLocks(win) {
    const proto = win.Element.prototype;
    const original = proto.requestPointerLock;
    if (typeof original !== "function") return () => {
    };
    const withRawInput = function(options) {
      if (options && "unadjustedMovement" in options) return Promise.resolve(original.call(this, options));
      return lockWithRawInput(this, original, options).then(() => void 0);
    };
    proto.requestPointerLock = withRawInput;
    return () => {
      if (proto.requestPointerLock === withRawInput) proto.requestPointerLock = original;
    };
  }

  // src/view.ts
  var VIEW_DEFAULTS = Object.freeze({ share: 0.25, min: 100, max: 300 });
  function pageSize(win = window) {
    let crossOrigin = false;
    return () => {
      var _a;
      const top = (_a = win.top) != null ? _a : win;
      if (top === win) return { width: win.innerWidth, height: win.innerHeight };
      if (!crossOrigin) {
        try {
          return { width: top.innerWidth, height: top.innerHeight };
        } catch (e) {
          crossOrigin = true;
        }
      }
      return { width: win.outerWidth, height: win.outerHeight };
    };
  }
  function viewThreshold(win = window, options = {}) {
    var _a, _b, _c;
    const share = (_a = options.share) != null ? _a : VIEW_DEFAULTS.share;
    const min = (_b = options.min) != null ? _b : VIEW_DEFAULTS.min;
    const max = (_c = options.max) != null ? _c : VIEW_DEFAULTS.max;
    const size = pageSize(win);
    const limit = (px) => px > 0 ? Math.min(max, Math.max(min, px * share)) : max;
    return () => {
      const { width, height } = size();
      return { x: limit(width), y: limit(height) };
    };
  }

  // src/guard.ts
  var DEFAULT_EVENTS = Object.freeze(["pointermove", "mousemove"]);
  function install(options = {}) {
    var _a, _b, _c;
    const win = (_a = options.target) != null ? _a : window;
    const doc = win.document;
    const types = (_b = options.events) != null ? _b : DEFAULT_EVENTS;
    const threshold = (_c = options.threshold) != null ? _c : viewThreshold(win);
    const filters = /* @__PURE__ */ new Map();
    const stats = {};
    for (const type of types) {
      const filter = createSpikeFilter(__spreadProps(__spreadValues({}, options), { threshold }));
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
    const restoreLock = options.rawInput ? rawInputForAllLocks(win) : void 0;
    let installed = true;
    return {
      stats,
      uninstall() {
        if (!installed) return;
        installed = false;
        for (const type of types) win.removeEventListener(type, onMove, true);
        doc.removeEventListener("pointerlockchange", onLockChange);
        restoreLock == null ? void 0 : restoreLock();
      }
    };
  }

  // src/auto.ts
  var guard = typeof window !== "undefined" ? install() : void 0;
  return __toCommonJS(auto_exports);
})();
