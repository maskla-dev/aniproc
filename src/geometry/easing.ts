import type { EasingCurve } from "../types.js";

const BEZIER_PARAMS: Record<
  Exclude<EasingCurve, "linear">,
  readonly [number, number, number, number]
> = {
  ease: [0.25, 0.1, 0.25, 1.0],
  "ease-in": [0.42, 0.0, 1.0, 1.0],
  "ease-out": [0.0, 0.0, 0.58, 1.0],
  "ease-in-out": [0.42, 0.0, 0.58, 1.0],
};

function solveCubicBezierY(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  t: number,
): number {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;

  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;

  const sampleX = (u: number): number => ((ax * u + bx) * u + cx) * u;
  const sampleY = (u: number): number => ((ay * u + by) * u + cy) * u;
  const sampleDerivX = (u: number): number => (3 * ax * u + 2 * bx) * u + cx;

  const EPSILON = 1e-7;
  let lo = 0;
  let hi = 1;
  let u = t;

  for (let i = 0; i < 12; i++) {
    const err = sampleX(u) - t;
    if (Math.abs(err) < EPSILON) {
      return sampleY(u);
    }
    if (err < 0) {
      lo = u;
    } else {
      hi = u;
    }

    const dx = sampleDerivX(u);
    if (Math.abs(dx) > 1e-6) {
      const nextU = u - err / dx;
      if (nextU > lo && nextU < hi) {
        u = nextU;
        continue;
      }
    }
    u = (lo + hi) / 2;
  }

  for (let i = 0; i < 32; i++) {
    const err = sampleX(u) - t;
    if (Math.abs(err) < EPSILON || hi - lo < 1e-9) {
      return sampleY(u);
    }
    if (err < 0) {
      lo = u;
    } else {
      hi = u;
    }
    u = (lo + hi) / 2;
  }

  return sampleY(u);
}

/**
 * Evaluates a built-in CSS-compatible easing curve at normalized time `t` (clamped to `[0, 1]`).
 */
export function evaluateEasing(curve: EasingCurve, t: number): number {
  if (!Number.isFinite(t)) {
    return t === Infinity ? 1 : 0;
  }
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  if (curve === "linear") return t;

  const [x1, y1, x2, y2] = BEZIER_PARAMS[curve];
  return solveCubicBezierY(x1, y1, x2, y2, t);
}
