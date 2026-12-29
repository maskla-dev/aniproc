import type { BoundingBox2D, Point2D } from "../types.js";

export const CANVAS_WIDTH = 640;
export const CANVAS_HEIGHT = 360;

const VERTICAL_WORDS = new Set(["up", "center", "down"]);
const HORIZONTAL_WORDS = new Set(["left", "center", "right"]);

export interface CompassFactors {
  ax: number;
  ay: number;
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

/**
 * Validates and canonicalizes a 1-word or 2-word compass indicator.
 * Valid words are `up`, `down`, `left`, `right`, `center`.
 * Rejects same-axis pairs (e.g. `up down`, `left right`, `up up`) and `top`/`bottom`.
 */
export function parseCompassIndicator(words: readonly string[]): string | null {
  if (words.length === 1) {
    const word = words[0];
    if (word === undefined) {
      return null;
    }
    if (VERTICAL_WORDS.has(word) || HORIZONTAL_WORDS.has(word)) {
      return word;
    }
    return null;
  }

  if (words.length === 2) {
    const w0 = words[0];
    const w1 = words[1];
    if (w0 === undefined || w1 === undefined) {
      return null;
    }

    let vert: string | null = null;
    let horiz: string | null = null;

    if (w0 === "center" && w1 === "center") {
      return "center";
    }

    if (VERTICAL_WORDS.has(w0) && w0 !== "center" && HORIZONTAL_WORDS.has(w1)) {
      vert = w0;
      horiz = w1;
    } else if (
      HORIZONTAL_WORDS.has(w0) &&
      w0 !== "center" &&
      VERTICAL_WORDS.has(w1)
    ) {
      horiz = w0;
      vert = w1;
    } else if (w0 === "center" && HORIZONTAL_WORDS.has(w1)) {
      vert = "center";
      horiz = w1;
    } else if (w0 === "center" && VERTICAL_WORDS.has(w1)) {
      horiz = "center";
      vert = w1;
    } else if (w1 === "center" && HORIZONTAL_WORDS.has(w0)) {
      vert = "center";
      horiz = w0;
    } else if (w1 === "center" && VERTICAL_WORDS.has(w0)) {
      horiz = "center";
      vert = w0;
    }

    if (vert === null || horiz === null) {
      return null;
    }

    if (vert === "center") {
      return horiz;
    }
    if (horiz === "center") {
      return vert;
    }
    return `${vert} ${horiz}`;
  }

  return null;
}

/**
 * Converts a compass indicator into normalized `(ax, ay)` factors in `{0, 0.5, 1}`.
 */
export function compassToFactors(indicator: string): CompassFactors {
  const parts = indicator.trim().split(/\s+/).filter((p) => p.length > 0);
  if (parts.length === 0 || parts.length > 2) {
    throw new Error(`Invalid compass indicator: "${indicator}"`);
  }

  if (parts.length === 1) {
    const w = parts[0];
    switch (w) {
      case "left":
        return { ax: 0, ay: 0.5 };
      case "right":
        return { ax: 1, ay: 0.5 };
      case "up":
        return { ax: 0.5, ay: 0 };
      case "down":
        return { ax: 0.5, ay: 1 };
      case "center":
        return { ax: 0.5, ay: 0.5 };
      default:
        throw new Error(`Invalid compass indicator: "${indicator}"`);
    }
  }

  const canonical = parseCompassIndicator(parts);
  if (canonical === null) {
    throw new Error(`Invalid compass indicator: "${indicator}"`);
  }

  const canonParts = canonical.split(" ");
  if (canonParts.length === 1) {
    return compassToFactors(canonical);
  }

  const vert = canonParts[0];
  const horiz = canonParts[1];
  const ay = vert === "up" ? 0 : vert === "down" ? 1 : 0.5;
  const ax = horiz === "left" ? 0 : horiz === "right" ? 1 : 0.5;
  return { ax, ay };
}

/**
 * Resolves a compass indicator against the 640x360 logical canvas.
 */
export function resolveCanvasCompass(indicator: string): Point2D {
  const { ax, ay } = compassToFactors(indicator);
  return {
    horizontal: ax * CANVAS_WIDTH,
    vertical: ay * CANVAS_HEIGHT,
  };
}

/**
 * Resolves a compass indicator against an arbitrary axis-aligned bounding box.
 */
export function resolveBoxCompass(
  bounds: BoundingBox2D,
  indicator: string,
): Point2D {
  const { ax, ay } = compassToFactors(indicator);
  return {
    horizontal: bounds.minX + ax * (bounds.maxX - bounds.minX),
    vertical: bounds.minY + ay * (bounds.maxY - bounds.minY),
  };
}

/**
 * Rotates a 2D point around `(0, 0)` clockwise in screen space (`+Y` down).
 */
export function rotatePoint(pt: Point2D, angleDeg: number): Point2D {
  if (angleDeg === 0) {
    return {
      horizontal: normalizeZero(pt.horizontal),
      vertical: normalizeZero(pt.vertical),
    };
  }
  const theta = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  return {
    horizontal: normalizeZero(pt.horizontal * cos - pt.vertical * sin),
    vertical: normalizeZero(pt.horizontal * sin + pt.vertical * cos),
  };
}

/**
 * Rotates a 2D point clockwise in screen space around a given pivot point.
 */
export function rotatePointAround(
  pt: Point2D,
  pivot: Point2D,
  angleDeg: number,
): Point2D {
  const rel: Point2D = {
    horizontal: pt.horizontal - pivot.horizontal,
    vertical: pt.vertical - pivot.vertical,
  };
  const rotated = rotatePoint(rel, angleDeg);
  return {
    horizontal: normalizeZero(pivot.horizontal + rotated.horizontal),
    vertical: normalizeZero(pivot.vertical + rotated.vertical),
  };
}
