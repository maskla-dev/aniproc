import type {
  BoundingBox2D,
  Point2D,
  ResolvedPathSegment,
  WrappingBox,
} from "../types.js";
import { rotatePoint, rotatePointAround } from "./compass.js";
import { unionBounds } from "./shapes.js";

export const BEZIER_LUT_SUBDIVISIONS = 64;

export interface PathTransform {
  position: Point2D;
  orientationDeg: number;
  scaleX: number;
  scaleY: number;
}

export interface PathSample {
  point: Point2D;
  tangent: Point2D | null;
  orientationDeg: number | null;
}

export interface PathArcLengthLut {
  readonly arcLength: number;
  readonly subdivisions: number;
  readonly segments: readonly ResolvedPathSegment[];
  sampleAtFraction(u: number, reverse?: boolean): PathSample;
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

function clamp01(t: number): number {
  if (!Number.isFinite(t) || t <= 0) return 0;
  if (t >= 1) return 1;
  return t;
}

/**
 * Maps a local unscaled point `q` on a path into canvas world coordinates:
 * `world(q) = position + Rotate((q.x * scaleX, q.y * scaleY), orientationDeg)`.
 */
export function transformPathPoint(
  localPt: Point2D,
  transform: PathTransform,
): Point2D {
  const scaled: Point2D = {
    horizontal: localPt.horizontal * transform.scaleX,
    vertical: localPt.vertical * transform.scaleY,
  };
  const rotated = rotatePoint(scaled, transform.orientationDeg);
  return {
    horizontal: normalizeZero(transform.position.horizontal + rotated.horizontal),
    vertical: normalizeZero(transform.position.vertical + rotated.vertical),
  };
}

/**
 * Transforms a path segment from local unscaled path coordinates into canvas world coordinates.
 */
export function transformPathSegment(
  segment: ResolvedPathSegment,
  transform: PathTransform,
): ResolvedPathSegment {
  switch (segment.kind) {
    case "line":
      return {
        kind: "line",
        from: transformPathPoint(segment.from, transform),
        to: transformPathPoint(segment.to, transform),
      };
    case "quad":
      return {
        kind: "quad",
        from: transformPathPoint(segment.from, transform),
        control: transformPathPoint(segment.control, transform),
        to: transformPathPoint(segment.to, transform),
      };
    case "cubic":
      return {
        kind: "cubic",
        from: transformPathPoint(segment.from, transform),
        control1: transformPathPoint(segment.control1, transform),
        control2: transformPathPoint(segment.control2, transform),
        to: transformPathPoint(segment.to, transform),
      };
  }
}

export function transformPathSegments(
  segments: readonly ResolvedPathSegment[],
  transform: PathTransform,
): ResolvedPathSegment[] {
  return segments.map((seg) => transformPathSegment(seg, transform));
}

/**
 * Evaluates a `line`, `quad`, or `cubic` Bézier segment at `t ∈ [0, 1]`.
 */
export function evaluateSegmentPoint(
  segment: ResolvedPathSegment,
  t: number,
): Point2D {
  const u = clamp01(t);
  const inv = 1 - u;

  switch (segment.kind) {
    case "line":
      return {
        horizontal: normalizeZero(
          inv * segment.from.horizontal + u * segment.to.horizontal,
        ),
        vertical: normalizeZero(
          inv * segment.from.vertical + u * segment.to.vertical,
        ),
      };
    case "quad": {
      const b0 = inv * inv;
      const b1 = 2 * inv * u;
      const b2 = u * u;
      return {
        horizontal: normalizeZero(
          b0 * segment.from.horizontal +
            b1 * segment.control.horizontal +
            b2 * segment.to.horizontal,
        ),
        vertical: normalizeZero(
          b0 * segment.from.vertical +
            b1 * segment.control.vertical +
            b2 * segment.to.vertical,
        ),
      };
    }
    case "cubic": {
      const inv2 = inv * inv;
      const u2 = u * u;
      const b0 = inv2 * inv;
      const b1 = 3 * inv2 * u;
      const b2 = 3 * inv * u2;
      const b3 = u2 * u;
      return {
        horizontal: normalizeZero(
          b0 * segment.from.horizontal +
            b1 * segment.control1.horizontal +
            b2 * segment.control2.horizontal +
            b3 * segment.to.horizontal,
        ),
        vertical: normalizeZero(
          b0 * segment.from.vertical +
            b1 * segment.control1.vertical +
            b2 * segment.control2.vertical +
            b3 * segment.to.vertical,
        ),
      };
    }
  }
}

/**
 * Evaluates the first derivative `B'(t)` of a `line`, `quad`, or `cubic` Bézier segment.
 */
export function evaluateSegmentDerivative(
  segment: ResolvedPathSegment,
  t: number,
): Point2D {
  const u = clamp01(t);
  const inv = 1 - u;

  switch (segment.kind) {
    case "line":
      return {
        horizontal: normalizeZero(segment.to.horizontal - segment.from.horizontal),
        vertical: normalizeZero(segment.to.vertical - segment.from.vertical),
      };
    case "quad":
      return {
        horizontal: normalizeZero(
          2 * inv * (segment.control.horizontal - segment.from.horizontal) +
            2 * u * (segment.to.horizontal - segment.control.horizontal),
        ),
        vertical: normalizeZero(
          2 * inv * (segment.control.vertical - segment.from.vertical) +
            2 * u * (segment.to.vertical - segment.control.vertical),
        ),
      };
    case "cubic": {
      const inv2 = inv * inv;
      const u2 = u * u;
      const k0 = 3 * inv2;
      const k1 = 6 * inv * u;
      const k2 = 3 * u2;
      return {
        horizontal: normalizeZero(
          k0 * (segment.control1.horizontal - segment.from.horizontal) +
            k1 * (segment.control2.horizontal - segment.control1.horizontal) +
            k2 * (segment.to.horizontal - segment.control2.horizontal),
        ),
        vertical: normalizeZero(
          k0 * (segment.control1.vertical - segment.from.vertical) +
            k1 * (segment.control2.vertical - segment.control1.vertical) +
            k2 * (segment.to.vertical - segment.control2.vertical),
        ),
      };
    }
  }
}

function quadExtremaAxis(p0: number, p1: number, p2: number): number[] {
  const denom = p0 - 2 * p1 + p2;
  if (Math.abs(denom) <= 1e-12) {
    return [];
  }
  const t = (p0 - p1) / denom;
  return t > 0 && t < 1 ? [t] : [];
}

function cubicExtremaAxis(
  p0: number,
  p1: number,
  p2: number,
  p3: number,
): number[] {
  // B'(t) / 3 = a*t^2 + 2*b*t + c = 0
  const c = p1 - p0;
  const b = p2 - 2 * p1 + p0;
  const a = p3 - 3 * p2 + 3 * p1 - p0;

  const roots: number[] = [];
  if (Math.abs(a) <= 1e-12) {
    if (Math.abs(b) > 1e-12) {
      const t = -c / (2 * b);
      if (t > 0 && t < 1) roots.push(t);
    }
    return roots;
  }

  const disc = b * b - a * c;
  if (disc < 0) {
    return roots;
  }
  const sqrtD = Math.sqrt(disc);
  const t1 = (-b + sqrtD) / a;
  const t2 = (-b - sqrtD) / a;
  if (t1 > 0 && t1 < 1) roots.push(t1);
  if (t2 > 0 && t2 < 1 && Math.abs(t2 - t1) > 1e-12) roots.push(t2);
  return roots;
}

/**
 * Computes the exact analytical axis-aligned bounding box of a Bézier segment.
 */
export function evaluateSegmentBounds(
  segment: ResolvedPathSegment,
): BoundingBox2D {
  let minX = Math.min(segment.from.horizontal, segment.to.horizontal);
  let maxX = Math.max(segment.from.horizontal, segment.to.horizontal);
  let minY = Math.min(segment.from.vertical, segment.to.vertical);
  let maxY = Math.max(segment.from.vertical, segment.to.vertical);

  const candidateTs: number[] = [];
  if (segment.kind === "quad") {
    candidateTs.push(
      ...quadExtremaAxis(
        segment.from.horizontal,
        segment.control.horizontal,
        segment.to.horizontal,
      ),
      ...quadExtremaAxis(
        segment.from.vertical,
        segment.control.vertical,
        segment.to.vertical,
      ),
    );
  } else if (segment.kind === "cubic") {
    candidateTs.push(
      ...cubicExtremaAxis(
        segment.from.horizontal,
        segment.control1.horizontal,
        segment.control2.horizontal,
        segment.to.horizontal,
      ),
      ...cubicExtremaAxis(
        segment.from.vertical,
        segment.control1.vertical,
        segment.control2.vertical,
        segment.to.vertical,
      ),
    );
  }

  for (const t of candidateTs) {
    const pt = evaluateSegmentPoint(segment, t);
    if (pt.horizontal < minX) minX = pt.horizontal;
    if (pt.horizontal > maxX) maxX = pt.horizontal;
    if (pt.vertical < minY) minY = pt.vertical;
    if (pt.vertical > maxY) maxY = pt.vertical;
  }

  return {
    minX: normalizeZero(minX),
    minY: normalizeZero(minY),
    maxX: normalizeZero(maxX),
    maxY: normalizeZero(maxY),
  };
}

/**
 * Computes canvas bounding box and wrapping-box size for a transformed path,
 * adding stroke half-weight padding when `borderColor !== null && borderWeight > 0 && strokeRevealPercent > 0`.
 */
export function computePathBounds(params: {
  segments: readonly ResolvedPathSegment[];
  transform: {
    position: Point2D | null;
    orientationDeg: number;
    scaleX: number;
    scaleY: number;
  };
  borderColor: string | null;
  borderWeight: number;
  strokeRevealPercent: number;
}): { bounds: BoundingBox2D | null; size: WrappingBox } {
  const {
    segments,
    transform,
    borderColor,
    borderWeight,
    strokeRevealPercent,
  } = params;

  if (transform.position === null || segments.length === 0) {
    return { bounds: null, size: { width: 0, height: 0 } };
  }

  const worldSegments = transformPathSegments(segments, {
    position: transform.position,
    orientationDeg: transform.orientationDeg,
    scaleX: transform.scaleX,
    scaleY: transform.scaleY,
  });

  const pad =
    borderColor !== null && borderWeight > 0 && strokeRevealPercent > 0
      ? borderWeight / 2
      : 0;

  const segBounds = worldSegments.map((seg) => evaluateSegmentBounds(seg));
  const combined = unionBounds(segBounds, pad);
  if (combined === null) {
    return { bounds: null, size: { width: 0, height: 0 } };
  }

  return {
    bounds: combined,
    size: {
      width: normalizeZero(combined.maxX - combined.minX),
      height: normalizeZero(combined.maxY - combined.minY),
    },
  };
}

interface LutSegmentEntry {
  segment: ResolvedPathSegment;
  startDist: number;
  endDist: number;
  cumDist: number[];
}

/**
 * Builds a 64-subdivision-per-segment arc-length lookup table for a list of resolved segments.
 */
export function buildPathArcLengthLut(
  segments: readonly ResolvedPathSegment[],
  subdivisions = BEZIER_LUT_SUBDIVISIONS,
): PathArcLengthLut {
  const n = Math.max(1, Math.floor(subdivisions));
  const entries: LutSegmentEntry[] = [];
  let totalLength = 0;

  for (const segment of segments) {
    const startDist = totalLength;
    const cumDist: number[] = [startDist];
    let prev = evaluateSegmentPoint(segment, 0);

    for (let k = 1; k <= n; k++) {
      const pt = evaluateSegmentPoint(segment, k / n);
      totalLength += Math.hypot(
        pt.horizontal - prev.horizontal,
        pt.vertical - prev.vertical,
      );
      cumDist.push(totalLength);
      prev = pt;
    }

    entries.push({
      segment,
      startDist,
      endDist: totalLength,
      cumDist,
    });
  }

  const nonZeroEntries = entries.filter(
    (entry) => entry.endDist - entry.startDist > 1e-12,
  );

  const sampleAtFraction = (u: number, reverse = false): PathSample => {
    if (segments.length === 0) {
      return {
        point: { horizontal: 0, vertical: 0 },
        tangent: null,
        orientationDeg: null,
      };
    }

    const firstSegment = segments[0];
    if (totalLength <= 1e-12 || nonZeroEntries.length === 0 || firstSegment === undefined) {
      const fallbackPt =
        firstSegment !== undefined
          ? firstSegment.from
          : { horizontal: 0, vertical: 0 };
      return {
        point: {
          horizontal: normalizeZero(fallbackPt.horizontal),
          vertical: normalizeZero(fallbackPt.vertical),
        },
        tangent: null,
        orientationDeg: null,
      };
    }

    const clampedU = clamp01(u);
    const effectiveU = reverse ? 1 - clampedU : clampedU;
    const targetDist = effectiveU * totalLength;

    const lastNonZero = nonZeroEntries[nonZeroEntries.length - 1];
    if (lastNonZero === undefined) {
      return {
        point: {
          horizontal: normalizeZero(firstSegment.from.horizontal),
          vertical: normalizeZero(firstSegment.from.vertical),
        },
        tangent: null,
        orientationDeg: null,
      };
    }

    let chosen = lastNonZero;
    for (const entry of nonZeroEntries) {
      if (targetDist <= entry.endDist) {
        chosen = entry;
        break;
      }
    }

    // Binary search inside chosen.cumDist (length n + 1)
    let lo = 0;
    let hi = n - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      const midDist = chosen.cumDist[mid + 1];
      if (midDist !== undefined && midDist < targetDist) {
        lo = mid + 1;
      } else {
        hi = mid;
      }
    }

    const d0 = chosen.cumDist[lo] ?? chosen.startDist;
    const d1 = chosen.cumDist[lo + 1] ?? chosen.endDist;
    const stepSpan = d1 - d0;
    const localFrac =
      stepSpan > 1e-12
        ? Math.min(1, Math.max(0, (targetDist - d0) / stepSpan))
        : 0;
    const t = clamp01((lo + localFrac) / n);

    const point = evaluateSegmentPoint(chosen.segment, t);
    let deriv = evaluateSegmentDerivative(chosen.segment, t);

    if (Math.hypot(deriv.horizontal, deriv.vertical) <= 1e-9) {
      const probeT = t < 0.5 ? Math.min(1, t + 1e-4) : Math.max(0, t - 1e-4);
      deriv = evaluateSegmentDerivative(chosen.segment, probeT);
    }

    if (Math.hypot(deriv.horizontal, deriv.vertical) <= 1e-9) {
      const pBefore = evaluateSegmentPoint(chosen.segment, Math.max(0, t - 1e-3));
      const pAfter = evaluateSegmentPoint(chosen.segment, Math.min(1, t + 1e-3));
      deriv = {
        horizontal: pAfter.horizontal - pBefore.horizontal,
        vertical: pAfter.vertical - pBefore.vertical,
      };
    }

    const dx = reverse ? -deriv.horizontal : deriv.horizontal;
    const dy = reverse ? -deriv.vertical : deriv.vertical;
    const len = Math.hypot(dx, dy);

    if (len <= 1e-9) {
      return {
        point,
        tangent: null,
        orientationDeg: null,
      };
    }

    const tangent: Point2D = {
      horizontal: normalizeZero(dx / len),
      vertical: normalizeZero(dy / len),
    };
    const orientationDeg = normalizeZero(Math.atan2(dy, dx) * (180 / Math.PI));

    return {
      point,
      tangent,
      orientationDeg,
    };
  };

  return {
    arcLength: normalizeZero(totalLength),
    subdivisions: n,
    segments,
    sampleAtFraction,
  };
}

/**
 * Updates a `PathTransform` for rotation and/or local axis scaling around a canvas `pivot`.
 */
export function computePathTransformAroundPivot(
  transform: PathTransform,
  pivot: Point2D,
  options: { deltaDeg?: number; scaleX?: number; scaleY?: number },
): PathTransform {
  let position: Point2D = {
    horizontal: transform.position.horizontal,
    vertical: transform.position.vertical,
  };
  let orientationDeg = transform.orientationDeg;
  let scaleX = transform.scaleX;
  let scaleY = transform.scaleY;

  if (options.scaleX !== undefined || options.scaleY !== undefined) {
    const sx = options.scaleX ?? 1;
    const sy = options.scaleY ?? 1;
    const rel: Point2D = {
      horizontal: position.horizontal - pivot.horizontal,
      vertical: position.vertical - pivot.vertical,
    };
    const localDelta = rotatePoint(rel, -orientationDeg);
    const scaledLocal: Point2D = {
      horizontal: localDelta.horizontal * sx,
      vertical: localDelta.vertical * sy,
    };
    const rotatedBack = rotatePoint(scaledLocal, orientationDeg);
    position = {
      horizontal: normalizeZero(pivot.horizontal + rotatedBack.horizontal),
      vertical: normalizeZero(pivot.vertical + rotatedBack.vertical),
    };
    scaleX *= sx;
    scaleY *= sy;
  }

  if (options.deltaDeg !== undefined && options.deltaDeg !== 0) {
    position = rotatePointAround(position, pivot, options.deltaDeg);
    orientationDeg = normalizeZero(orientationDeg + options.deltaDeg);
  }

  return {
    position,
    orientationDeg,
    scaleX,
    scaleY,
  };
}
