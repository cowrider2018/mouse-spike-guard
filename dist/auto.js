/*! mouse-spike-guard v0.1.1 | MIT License */

// src/auto.ts
import { install } from "./index.js";
export * from "./index.js";
var guard = typeof window !== "undefined" ? install() : void 0;
export {
  guard
};
