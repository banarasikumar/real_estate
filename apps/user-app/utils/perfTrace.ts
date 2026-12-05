/**
 * Dev-only lightweight timing logger (`[perf] <label> +<ms>ms`).
 * Compiled out in production (`if (!__DEV__) return;`).
 */

let traceOriginMs = 0;

function nowMs(): number {
  if (typeof globalThis.performance !== 'undefined' && typeof globalThis.performance.now === 'function') {
    return globalThis.performance.now();
  }
  return Date.now();
}

export function perfStart(label: string): void {
  if (!__DEV__) return;
  traceOriginMs = nowMs();
  console.log(`[perf] ${label} +0ms`);
}

export function perfMark(label: string): void {
  if (!__DEV__) return;
  if (traceOriginMs <= 0) {
    traceOriginMs = nowMs();
  }
  const elapsed = Math.round(nowMs() - traceOriginMs);
  console.log(`[perf] ${label} +${elapsed}ms`);
}
