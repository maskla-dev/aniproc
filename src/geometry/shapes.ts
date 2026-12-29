import type {
  BoundingBox2D,
  Point2D,
  ShapeGeometrySnapshot,
  WrappingBox,
} from "../types.js";
import { compassToFactors, rotatePoint } from "./compass.js";

export type ShapeDimensions =
  | { kind: "square"; length: number }
  | { kind: "rectangle"; width: number; height: number }
  | { kind: "circle"; radius: number }
  | { kind: "triangle"; hypotenuse: number; adjacent: number; opposite: number }
  | { kind: "oval"; major: number; minor: number };

export interface ShapeLayoutResult {
  bounds: BoundingBox2D | null;
  size: WrappingBox;
  center: Point2D | null;
  geometry: ShapeGeometrySnapshot;
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

export function isValidTriangleSides(
  hypotenuse: number,
  adjacent: number,
  opposite: number,
): boolean {
  return (
    Number.isFinite(hypotenuse) &&
    Number.isFinite(adjacent) &&
    Number.isFinite(opposite) &&
    hypotenuse > 0 &&
    adjacent > 0 &&
    opposite > 0 &&
    hypotenuse < adjacent + opposite &&
    adjacent < hypotenuse + opposite &&
    opposite < hypotenuse + adjacent
  );
}

/**
 * Returns stroke half-width padding when a border is visible (`borderColor !== null && borderWeight > 0`).
 */
export function computeStrokePadding(
  borderColor: string | null,
  borderWeight: number,
): number {
  return borderColor !== null && borderWeight > 0 ? borderWeight / 2 : 0;
}

/**
 * Computes unrotated SSS triangle vertices shifted so the unrotated AABB center is `(0, 0)`.
 * Vertex order: `[leftBottom, rightBottom, apex]`.
 */
export function computeLocalTriangleVertices(
  hypotenuse: number,
  adjacent: number,
  opposite: number,
): [Point2D, Point2D, Point2D] {
  if (!isValidTriangleSides(hypotenuse, adjacent, opposite)) {
    throw new Error(
      `Invalid triangle sides: hypotenuse=${hypotenuse}, adjacent=${adjacent}, opposite=${opposite}`,
    );
  }

  const a = adjacent;
  const h = hypotenuse;
  const o = opposite;

  const xC = (a * a + h * h - o * o) / (2 * a);
  const yC = -Math.sqrt(Math.max(0, h * h - xC * xC));

  const minX = Math.min(0, a, xC);
  const maxX = Math.max(0, a, xC);
  const minY = yC;
  const maxY = 0;

  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;

  return [
    { horizontal: normalizeZero(0 - cx), vertical: normalizeZero(0 - cy) },
    { horizontal: normalizeZero(a - cx), vertical: normalizeZero(0 - cy) },
    { horizontal: normalizeZero(xC - cx), vertical: normalizeZero(yC - cy) },
  ];
}

function boundsFromPoints(
  points: readonly Point2D[],
  pad: number,
): BoundingBox2D {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const pt of points) {
    if (pt.horizontal < minX) minX = pt.horizontal;
    if (pt.horizontal > maxX) maxX = pt.horizontal;
    if (pt.vertical < minY) minY = pt.vertical;
    if (pt.vertical > maxY) maxY = pt.vertical;
  }

  return {
    minX: normalizeZero(minX - pad),
    minY: normalizeZero(minY - pad),
    maxX: normalizeZero(maxX + pad),
    maxY: normalizeZero(maxY + pad),
  };
}

export interface LocalShapeBoundsResult {
  bounds: BoundingBox2D;
  triangleVertices?: [Point2D, Point2D, Point2D];
}

/**
 * Computes local rotated AABB (around the shape's unrotated center `(0, 0)`) plus stroke padding.
 */
export function computeLocalShapeBounds(
  dims: ShapeDimensions,
  orientationDeg: number,
  pad: number,
): LocalShapeBoundsResult {
  switch (dims.kind) {
    case "square": {
      const half = dims.length / 2;
      const theta = (orientationDeg * Math.PI) / 180;
      const absCos = Math.abs(Math.cos(theta));
      const absSin = Math.abs(Math.sin(theta));
      const halfSpan = half * (absCos + absSin) + pad;
      return {
        bounds: {
          minX: normalizeZero(-halfSpan),
          minY: normalizeZero(-halfSpan),
          maxX: normalizeZero(halfSpan),
          maxY: normalizeZero(halfSpan),
        },
      };
    }
    case "rectangle": {
      const hw = dims.width / 2;
      const hh = dims.height / 2;
      const theta = (orientationDeg * Math.PI) / 180;
      const absCos = Math.abs(Math.cos(theta));
      const absSin = Math.abs(Math.sin(theta));
      const halfW = hw * absCos + hh * absSin + pad;
      const halfH = hw * absSin + hh * absCos + pad;
      return {
        bounds: {
          minX: normalizeZero(-halfW),
          minY: normalizeZero(-halfH),
          maxX: normalizeZero(halfW),
          maxY: normalizeZero(halfH),
        },
      };
    }
    case "circle": {
      const extent = dims.radius + pad;
      return {
        bounds: {
          minX: normalizeZero(-extent),
          minY: normalizeZero(-extent),
          maxX: normalizeZero(extent),
          maxY: normalizeZero(extent),
        },
      };
    }
    case "oval": {
      const rx = dims.major;
      const ry = dims.minor;
      const theta = (orientationDeg * Math.PI) / 180;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const halfW = Math.hypot(rx * cosT, ry * sinT) + pad;
      const halfH = Math.hypot(rx * sinT, ry * cosT) + pad;
      return {
        bounds: {
          minX: normalizeZero(-halfW),
          minY: normalizeZero(-halfH),
          maxX: normalizeZero(halfW),
          maxY: normalizeZero(halfH),
        },
      };
    }
    case "triangle": {
      const localVerts = computeLocalTriangleVertices(
        dims.hypotenuse,
        dims.adjacent,
        dims.opposite,
      );
      const rotatedVerts: [Point2D, Point2D, Point2D] = [
        rotatePoint(localVerts[0], orientationDeg),
        rotatePoint(localVerts[1], orientationDeg),
        rotatePoint(localVerts[2], orientationDeg),
      ];
      return {
        bounds: boundsFromPoints(rotatedVerts, pad),
        triangleVertices: rotatedVerts,
      };
    }
  }
}

/**
 * Converts a wrapping-box geometric center to the anchor `position`.
 */
export function positionFromCenter(
  center: Point2D,
  size: WrappingBox,
  anchor: string,
): Point2D {
  const { ax, ay } = compassToFactors(anchor);
  return {
    horizontal: normalizeZero(center.horizontal + (ax - 0.5) * size.width),
    vertical: normalizeZero(center.vertical + (ay - 0.5) * size.height),
  };
}

/**
 * Converts an anchor `position` to the wrapping-box geometric center.
 */
export function centerFromPosition(
  position: Point2D,
  size: WrappingBox,
  anchor: string,
): Point2D {
  const { ax, ay } = compassToFactors(anchor);
  return {
    horizontal: normalizeZero(position.horizontal - (ax - 0.5) * size.width),
    vertical: normalizeZero(position.vertical - (ay - 0.5) * size.height),
  };
}

/**
 * Computes canvas bounds, wrapping-box size, geometric center, and snapshot geometry for a shape.
 * When `position === null`, returns `bounds: null`, `size: { width: 0, height: 0 }`, `center: null`.
 */
export function computeShapeLayout(params: {
  dims: ShapeDimensions;
  position: Point2D | null;
  anchor: string;
  orientationDeg: number;
  borderColor: string | null;
  borderWeight: number;
}): ShapeLayoutResult {
  const { dims, position, anchor, orientationDeg, borderColor, borderWeight } =
    params;

  if (position === null) {
    let geometry: ShapeGeometrySnapshot;
    switch (dims.kind) {
      case "square":
        geometry = { kind: "square", length: dims.length };
        break;
      case "rectangle":
        geometry = {
          kind: "rectangle",
          width: dims.width,
          height: dims.height,
        };
        break;
      case "circle":
        geometry = { kind: "circle", radius: dims.radius };
        break;
      case "oval":
        geometry = { kind: "oval", major: dims.major, minor: dims.minor };
        break;
      case "triangle":
        geometry = {
          kind: "triangle",
          hypotenuse: dims.hypotenuse,
          adjacent: dims.adjacent,
          opposite: dims.opposite,
          vertices: computeLocalTriangleVertices(
            dims.hypotenuse,
            dims.adjacent,
            dims.opposite,
          ),
        };
        break;
    }

    return {
      bounds: null,
      size: { width: 0, height: 0 },
      center: null,
      geometry,
    };
  }

  const pad = computeStrokePadding(borderColor, borderWeight);
  const local = computeLocalShapeBounds(dims, orientationDeg, pad);
  const width = normalizeZero(local.bounds.maxX - local.bounds.minX);
  const height = normalizeZero(local.bounds.maxY - local.bounds.minY);

  const { ax, ay } = compassToFactors(anchor);
  const localAnchorX = local.bounds.minX + ax * width;
  const localAnchorY = local.bounds.minY + ay * height;
  const tx = position.horizontal - localAnchorX;
  const ty = position.vertical - localAnchorY;

  const bounds: BoundingBox2D = {
    minX: normalizeZero(local.bounds.minX + tx),
    minY: normalizeZero(local.bounds.minY + ty),
    maxX: normalizeZero(local.bounds.maxX + tx),
    maxY: normalizeZero(local.bounds.maxY + ty),
  };

  const center: Point2D = {
    horizontal: normalizeZero((bounds.minX + bounds.maxX) / 2),
    vertical: normalizeZero((bounds.minY + bounds.maxY) / 2),
  };

  let geometry: ShapeGeometrySnapshot;
  switch (dims.kind) {
    case "square":
      geometry = { kind: "square", length: dims.length };
      break;
    case "rectangle":
      geometry = {
        kind: "rectangle",
        width: dims.width,
        height: dims.height,
      };
      break;
    case "circle":
      geometry = { kind: "circle", radius: dims.radius };
      break;
    case "oval":
      geometry = { kind: "oval", major: dims.major, minor: dims.minor };
      break;
    case "triangle": {
      const verts = local.triangleVertices;
      if (verts === undefined) {
        throw new Error("Missing triangle vertices in local bounds result");
      }
      const canvasVerts: [Point2D, Point2D, Point2D] = [
        {
          horizontal: normalizeZero(verts[0].horizontal + tx),
          vertical: normalizeZero(verts[0].vertical + ty),
        },
        {
          horizontal: normalizeZero(verts[1].horizontal + tx),
          vertical: normalizeZero(verts[1].vertical + ty),
        },
        {
          horizontal: normalizeZero(verts[2].horizontal + tx),
          vertical: normalizeZero(verts[2].vertical + ty),
        },
      ];
      geometry = {
        kind: "triangle",
        hypotenuse: dims.hypotenuse,
        adjacent: dims.adjacent,
        opposite: dims.opposite,
        vertices: canvasVerts,
      };
      break;
    }
  }

  return {
    bounds,
    size: { width, height },
    center,
    geometry,
  };
}

/**
 * Scales an unrotated triangle's vertices along its local `width` (`x`) or `height` (`y`) axis
 * and recomputes the SSS side lengths (`hypotenuse`, `adjacent`, `opposite`).
 * Returns `null` if the scale is non-positive or resulting sides violate triangle inequality.
 */
export function resizeTriangleLocalAxis(
  hypotenuse: number,
  adjacent: number,
  opposite: number,
  axis: "width" | "height",
  scale: number,
): { hypotenuse: number; adjacent: number; opposite: number } | null {
  if (!Number.isFinite(scale) || scale <= 0) {
    return null;
  }
  if (!isValidTriangleSides(hypotenuse, adjacent, opposite)) {
    return null;
  }

  const [v0, v1, v2] = computeLocalTriangleVertices(
    hypotenuse,
    adjacent,
    opposite,
  );
  const sx = axis === "width" ? scale : 1;
  const sy = axis === "height" ? scale : 1;

  const p0 = { horizontal: v0.horizontal * sx, vertical: v0.vertical * sy };
  const p1 = { horizontal: v1.horizontal * sx, vertical: v1.vertical * sy };
  const p2 = { horizontal: v2.horizontal * sx, vertical: v2.vertical * sy };

  const newAdjacent = Math.hypot(
    p1.horizontal - p0.horizontal,
    p1.vertical - p0.vertical,
  );
  const newHypotenuse = Math.hypot(
    p2.horizontal - p0.horizontal,
    p2.vertical - p0.vertical,
  );
  const newOpposite = Math.hypot(
    p2.horizontal - p1.horizontal,
    p2.vertical - p1.vertical,
  );

  if (!isValidTriangleSides(newHypotenuse, newAdjacent, newOpposite)) {
    return null;
  }

  return {
    hypotenuse: newHypotenuse,
    adjacent: newAdjacent,
    opposite: newOpposite,
  };
}

/**
 * Solves for a uniform positive scale factor accounting for unscaled `sourcePad`.
 * Returns `null` if `targetSpan <= 2 * sourcePad` or `currentSpan <= 2 * sourcePad`.
 */
export function solveUniformScaleFactor(
  currentSpan: number,
  targetSpan: number,
  sourcePad: number,
): number | null {
  if (
    !Number.isFinite(currentSpan) ||
    !Number.isFinite(targetSpan) ||
    !Number.isFinite(sourcePad)
  ) {
    return null;
  }
  const desiredContent = targetSpan - 2 * sourcePad;
  const currentContent = currentSpan - 2 * sourcePad;
  if (desiredContent <= 0 || currentContent <= 0) {
    return null;
  }
  const scale = desiredContent / currentContent;
  return Number.isFinite(scale) && scale > 0 ? scale : null;
}

/**
 * Solves for a strictly positive local axis scale factor `s > 0` such that
 * `measureContentSpan(s) + 2 * sourcePad === targetSpan`.
 * Supports convex/monotonic AABB span functions (rotated triangles, groups, paths).
 */
export function solveMonotonicAxisScale(
  measureContentSpan: (scale: number) => number | null,
  targetSpan: number,
  sourcePad: number,
): number | null {
  if (!Number.isFinite(targetSpan) || !Number.isFinite(sourcePad)) {
    return null;
  }
  const targetContent = targetSpan - 2 * sourcePad;
  if (targetContent <= 0) {
    return null;
  }

  const f1 = measureContentSpan(1);
  if (f1 === null || !Number.isFinite(f1)) {
    return null;
  }
  if (Math.abs(f1 - targetContent) <= 1e-9) {
    return 1;
  }

  if (f1 < targetContent) {
    let lo = 1;
    let hi = 2;
    let fHi = measureContentSpan(hi);
    for (let i = 0; i < 45; i++) {
      if (fHi === null || !Number.isFinite(fHi)) {
        return null;
      }
      if (fHi >= targetContent) {
        break;
      }
      lo = hi;
      hi *= 2;
      fHi = measureContentSpan(hi);
    }
    if (fHi === null || !Number.isFinite(fHi) || fHi < targetContent) {
      return null;
    }

    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2;
      const fMid = measureContentSpan(mid);
      if (fMid === null || !Number.isFinite(fMid)) {
        return null;
      }
      if (Math.abs(fMid - targetContent) <= 1e-9) {
        return mid;
      }
      if (fMid < targetContent) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    return (lo + hi) / 2;
  }

  // f1 > targetContent: search inside (0, 1]
  const eps = 1e-9;
  const fEps = measureContentSpan(eps);
  if (fEps === null || !Number.isFinite(fEps)) {
    return null;
  }

  let searchLo = eps;
  if (fEps >= targetContent) {
    // Golden-section search for minimum of convex span on [eps, 1]
    const phi = (Math.sqrt(5) - 1) / 2;
    let a = eps;
    let b = 1;
    let x1 = b - phi * (b - a);
    let x2 = a + phi * (b - a);
    let fx1 = measureContentSpan(x1);
    let fx2 = measureContentSpan(x2);
    for (let i = 0; i < 64; i++) {
      if (fx1 === null || fx2 === null) {
        return null;
      }
      if (fx1 < fx2) {
        b = x2;
        x2 = x1;
        fx2 = fx1;
        x1 = b - phi * (b - a);
        fx1 = measureContentSpan(x1);
      } else {
        a = x1;
        x1 = x2;
        fx1 = fx2;
        x2 = a + phi * (b - a);
        fx2 = measureContentSpan(x2);
      }
    }
    const sMin = (a + b) / 2;
    const fMin = measureContentSpan(sMin);
    if (fMin === null || !Number.isFinite(fMin) || fMin > targetContent + 1e-9) {
      return null;
    }
    if (Math.abs(fMin - targetContent) <= 1e-9) {
      return sMin;
    }
    searchLo = sMin;
  }

  let lo = searchLo;
  let hi = 1;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    const fMid = measureContentSpan(mid);
    if (fMid === null || !Number.isFinite(fMid)) {
      return null;
    }
    if (Math.abs(fMid - targetContent) <= 1e-9) {
      return mid;
    }
    if (fMid < targetContent) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  const result = (lo + hi) / 2;
  return result > 0 ? result : null;
}

/**
 * Solves for a single positive local axis scale factor (`width` or `height`) so that
 * the shape's rotated wrapping-box span on that axis equals `targetSpan`.
 * For symmetrical shapes (`square`, `circle`), solves the uniform scale factor.
 */
export function solveAxisScaleForShape(
  dims: ShapeDimensions,
  orientationDeg: number,
  axis: "width" | "height",
  targetSpan: number,
  sourcePad: number,
): number | null {
  if (!Number.isFinite(targetSpan) || targetSpan <= 2 * sourcePad) {
    return null;
  }

  switch (dims.kind) {
    case "square":
    case "circle": {
      const local = computeLocalShapeBounds(dims, orientationDeg, sourcePad);
      const currentSpan =
        axis === "width"
          ? local.bounds.maxX - local.bounds.minX
          : local.bounds.maxY - local.bounds.minY;
      return solveUniformScaleFactor(currentSpan, targetSpan, sourcePad);
    }
    case "rectangle": {
      const desired = targetSpan - 2 * sourcePad;
      const theta = (orientationDeg * Math.PI) / 180;
      const c = Math.abs(Math.cos(theta));
      const s = Math.abs(Math.sin(theta));
      if (axis === "width") {
        const denom = dims.width * c;
        if (denom <= 1e-12) return null;
        const sx = (desired - dims.height * s) / denom;
        return Number.isFinite(sx) && sx > 0 ? sx : null;
      }
      const denom = dims.height * c;
      if (denom <= 1e-12) return null;
      const sy = (desired - dims.width * s) / denom;
      return Number.isFinite(sy) && sy > 0 ? sy : null;
    }
    case "oval": {
      const desiredHalf = (targetSpan - 2 * sourcePad) / 2;
      const theta = (orientationDeg * Math.PI) / 180;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      if (axis === "width") {
        if (Math.abs(cosT) <= 1e-12) return null;
        const rem = desiredHalf * desiredHalf - (dims.minor * sinT) ** 2;
        if (rem <= 0) return null;
        const sx = Math.sqrt(rem) / (dims.major * Math.abs(cosT));
        return Number.isFinite(sx) && sx > 0 ? sx : null;
      }
      if (Math.abs(cosT) <= 1e-12) return null;
      const rem = desiredHalf * desiredHalf - (dims.major * sinT) ** 2;
      if (rem <= 0) return null;
      const sy = Math.sqrt(rem) / (dims.minor * Math.abs(cosT));
      return Number.isFinite(sy) && sy > 0 ? sy : null;
    }
    case "triangle": {
      return solveMonotonicAxisScale(
        (scale) => {
          const resized = resizeTriangleLocalAxis(
            dims.hypotenuse,
            dims.adjacent,
            dims.opposite,
            axis,
            scale,
          );
          if (resized === null) return null;
          const local = computeLocalShapeBounds(
            { kind: "triangle", ...resized },
            orientationDeg,
            0,
          );
          return axis === "width"
            ? local.bounds.maxX - local.bounds.minX
            : local.bounds.maxY - local.bounds.minY;
        },
        targetSpan,
        sourcePad,
      );
    }
  }
}

/**
 * Solves for positive `(sx, sy)` local axis scales on a 2-axis shape (`rectangle`, `oval`, `triangle`)
 * to match both `targetWidth` and `targetHeight` simultaneously, accounting for `sourcePad`.
 */
export function solveTwoAxisScaleForShape(
  dims: Exclude<ShapeDimensions, { kind: "square" } | { kind: "circle" }>,
  orientationDeg: number,
  targetWidth: number,
  targetHeight: number,
  sourcePad: number,
): { sx: number; sy: number } | null {
  if (
    !Number.isFinite(targetWidth) ||
    !Number.isFinite(targetHeight) ||
    targetWidth <= 2 * sourcePad ||
    targetHeight <= 2 * sourcePad
  ) {
    return null;
  }

  const desiredW = targetWidth - 2 * sourcePad;
  const desiredH = targetHeight - 2 * sourcePad;
  const theta = (orientationDeg * Math.PI) / 180;

  if (dims.kind === "rectangle") {
    const c = Math.abs(Math.cos(theta));
    const s = Math.abs(Math.sin(theta));
    const det = dims.width * dims.height * (c * c - s * s);
    if (Math.abs(det) > 1e-9) {
      const sx = (desiredW * dims.height * c - desiredH * dims.height * s) / det;
      const sy = (dims.width * c * desiredH - dims.width * s * desiredW) / det;
      if (Number.isFinite(sx) && Number.isFinite(sy) && sx > 0 && sy > 0) {
        return { sx, sy };
      }
      return null;
    }
    // 45-degree degenerate case: only uniform scaling can work when desiredW == desiredH
    if (Math.abs(desiredW - desiredH) <= 1e-7) {
      const sUniform = desiredW / ((dims.width + dims.height) * c);
      return Number.isFinite(sUniform) && sUniform > 0
        ? { sx: sUniform, sy: sUniform }
        : null;
    }
    return null;
  }

  if (dims.kind === "oval") {
    const c2 = Math.cos(theta) ** 2;
    const s2 = Math.sin(theta) ** 2;
    const u = (desiredW / 2) ** 2;
    const v = (desiredH / 2) ** 2;
    const det = c2 - s2;
    if (Math.abs(det) > 1e-9) {
      const xSq = (u * c2 - v * s2) / det;
      const ySq = (v * c2 - u * s2) / det;
      if (xSq > 0 && ySq > 0) {
        const sx = Math.sqrt(xSq) / dims.major;
        const sy = Math.sqrt(ySq) / dims.minor;
        if (Number.isFinite(sx) && Number.isFinite(sy) && sx > 0 && sy > 0) {
          return { sx, sy };
        }
      }
      return null;
    }
    if (Math.abs(desiredW - desiredH) <= 1e-7) {
      const sUniform =
        desiredW / (2 * Math.hypot(dims.major * Math.cos(theta), dims.minor * Math.sin(theta)));
      return Number.isFinite(sUniform) && sUniform > 0
        ? { sx: sUniform, sy: sUniform }
        : null;
    }
    return null;
  }

  // Triangle: solve sequentially / iteratively if rotated, or exact per-axis when axis-aligned
  const sinT = Math.abs(Math.sin(theta));
  const cosT = Math.abs(Math.cos(theta));
  if (sinT <= 1e-9) {
    // 0 or 180 deg: axes decouple completely
    const sx = solveAxisScaleForShape(
      dims,
      orientationDeg,
      "width",
      targetWidth,
      sourcePad,
    );
    const sy = solveAxisScaleForShape(
      dims,
      orientationDeg,
      "height",
      targetHeight,
      sourcePad,
    );
    return sx !== null && sy !== null ? { sx, sy } : null;
  }
  if (cosT <= 1e-9) {
    // +/-90 deg: local width maps to canvas height, local height maps to canvas width
    const sx = solveAxisScaleForShape(
      dims,
      0,
      "width",
      targetHeight,
      sourcePad,
    );
    const sy = solveAxisScaleForShape(
      dims,
      0,
      "height",
      targetWidth,
      sourcePad,
    );
    return sx !== null && sy !== null ? { sx, sy } : null;
  }

  // General rotated triangle: alternating coordinate descent on (sx, sy)
  let sx = 1;
  let sy = 1;
  for (let iter = 0; iter < 40; iter++) {
    const nextSx = solveMonotonicAxisScale(
      (candidateSx) => {
        const step1 = resizeTriangleLocalAxis(
          dims.hypotenuse,
          dims.adjacent,
          dims.opposite,
          "width",
          candidateSx,
        );
        if (!step1) return null;
        const step2 = resizeTriangleLocalAxis(
          step1.hypotenuse,
          step1.adjacent,
          step1.opposite,
          "height",
          sy,
        );
        if (!step2) return null;
        const b = computeLocalShapeBounds(
          { kind: "triangle", ...step2 },
          orientationDeg,
          0,
        ).bounds;
        return b.maxX - b.minX;
      },
      targetWidth,
      sourcePad,
    );
    if (nextSx === null) return null;
    sx = nextSx;

    const nextSy = solveMonotonicAxisScale(
      (candidateSy) => {
        const step1 = resizeTriangleLocalAxis(
          dims.hypotenuse,
          dims.adjacent,
          dims.opposite,
          "width",
          sx,
        );
        if (!step1) return null;
        const step2 = resizeTriangleLocalAxis(
          step1.hypotenuse,
          step1.adjacent,
          step1.opposite,
          "height",
          candidateSy,
        );
        if (!step2) return null;
        const b = computeLocalShapeBounds(
          { kind: "triangle", ...step2 },
          orientationDeg,
          0,
        ).bounds;
        return b.maxY - b.minY;
      },
      targetHeight,
      sourcePad,
    );
    if (nextSy === null) return null;
    sy = nextSy;

    const check1 = resizeTriangleLocalAxis(
      dims.hypotenuse,
      dims.adjacent,
      dims.opposite,
      "width",
      sx,
    );
    const check2 = check1
      ? resizeTriangleLocalAxis(
          check1.hypotenuse,
          check1.adjacent,
          check1.opposite,
          "height",
          sy,
        )
      : null;
    if (!check2) return null;
    const b = computeLocalShapeBounds(
      { kind: "triangle", ...check2 },
      orientationDeg,
      0,
    ).bounds;
    if (
      Math.abs(b.maxX - b.minX - desiredW) <= 1e-6 &&
      Math.abs(b.maxY - b.minY - desiredH) <= 1e-6
    ) {
      return { sx, sy };
    }
  }

  return null;
}

/**
 * Combines a list of bounding boxes (ignoring `null` entries) and expands by optional container padding.
 */
export function unionBounds(
  boxes: readonly (BoundingBox2D | null)[],
  pad = 0,
): BoundingBox2D | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let found = false;

  for (const box of boxes) {
    if (box === null) continue;
    found = true;
    if (box.minX < minX) minX = box.minX;
    if (box.minY < minY) minY = box.minY;
    if (box.maxX > maxX) maxX = box.maxX;
    if (box.maxY > maxY) maxY = box.maxY;
  }

  if (!found) {
    return null;
  }

  return {
    minX: normalizeZero(minX - pad),
    minY: normalizeZero(minY - pad),
    maxX: normalizeZero(maxX + pad),
    maxY: normalizeZero(maxY + pad),
  };
}
