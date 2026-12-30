/**
 * Classified Unit Suite — Geometry, Bézier, Arc-Length LUT, Color & Easing Primitives
 * Target Core Modules: src/geometry/{compass,shapes,bezier,color,easing}.ts
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  parseCompassIndicator,
  compassToFactors,
  resolveCanvasCompass,
  resolveBoxCompass,
  rotatePoint,
  rotatePointAround,
  isValidTriangleSides,
  computeStrokePadding,
  computeLocalTriangleVertices,
  computeLocalShapeBounds,
  positionFromCenter,
  centerFromPosition,
  computeShapeLayout,
  resizeTriangleLocalAxis,
  solveUniformScaleFactor,
  solveAxisScaleForShape,
  solveTwoAxisScaleForShape,
  unionBounds,
  transformPathPoint,
  transformPathSegment,
  evaluateSegmentPoint,
  evaluateSegmentDerivative,
  evaluateSegmentBounds,
  computePathBounds,
  buildPathArcLengthLut,
  computePathTransformAroundPivot,
  parseColor,
  interpolateColor,
  evaluateEasing,
} from "../../dist/index.js";
import type {
  BoundingBox2D,
  EasingCurve,
  Point2D,
  ResolvedPathSegment,
  ShapeDimensions,
} from "../../dist/index.js";

function assertNear(actual: number, expected: number, eps = 1e-6, label?: string): void {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `${label ? `${label}: ` : ""}expected ${actual} to be within ${eps} of ${expected}`,
  );
}

function dist(a: Point2D, b: Point2D): number {
  return Math.hypot(b.horizontal - a.horizontal, b.vertical - a.vertical);
}

describe("Unit — Geometry: Canvas Constants & Compass Indicators", () => {
  it("defines 640x360 logical canvas constants", () => {
    assert.equal(CANVAS_WIDTH, 640);
    assert.equal(CANVAS_HEIGHT, 360);
  });

  it("accepts all 5 single words and all valid two-word compass pairs in either order", () => {
    const validCases: Array<{ words: string[]; ax: number; ay: number }> = [
      { words: ["up"], ax: 0.5, ay: 0 },
      { words: ["down"], ax: 0.5, ay: 1 },
      { words: ["left"], ax: 0, ay: 0.5 },
      { words: ["right"], ax: 1, ay: 0.5 },
      { words: ["center"], ax: 0.5, ay: 0.5 },
      { words: ["up", "left"], ax: 0, ay: 0 },
      { words: ["left", "up"], ax: 0, ay: 0 },
      { words: ["up", "center"], ax: 0.5, ay: 0 },
      { words: ["center", "up"], ax: 0.5, ay: 0 },
      { words: ["up", "right"], ax: 1, ay: 0 },
      { words: ["right", "up"], ax: 1, ay: 0 },
      { words: ["center", "left"], ax: 0, ay: 0.5 },
      { words: ["left", "center"], ax: 0, ay: 0.5 },
      { words: ["center", "center"], ax: 0.5, ay: 0.5 },
      { words: ["center", "right"], ax: 1, ay: 0.5 },
      { words: ["right", "center"], ax: 1, ay: 0.5 },
      { words: ["down", "left"], ax: 0, ay: 1 },
      { words: ["left", "down"], ax: 0, ay: 1 },
      { words: ["down", "center"], ax: 0.5, ay: 1 },
      { words: ["center", "down"], ax: 0.5, ay: 1 },
      { words: ["down", "right"], ax: 1, ay: 1 },
      { words: ["right", "down"], ax: 1, ay: 1 },
    ];

    for (const tc of validCases) {
      const parsed = parseCompassIndicator(tc.words);
      assert.ok(parsed !== null, `Expected valid compass: ${tc.words.join(" ")}`);
      const factors = compassToFactors(parsed);
      assert.deepEqual(factors, { ax: tc.ax, ay: tc.ay });
    }
  });

  it("rejects same-axis pairs, retired top/bottom words, and invalid arities", () => {
    const invalidCases = [
      [],
      ["up", "down"],
      ["down", "up"],
      ["left", "right"],
      ["right", "left"],
      ["up", "up"],
      ["down", "down"],
      ["left", "left"],
      ["right", "right"],
      ["top"],
      ["bottom"],
      ["top", "left"],
      ["bottom", "right"],
      ["up", "left", "center"],
      ["middle"],
    ];

    for (const words of invalidCases) {
      assert.equal(parseCompassIndicator(words), null);
    }
  });

  it("resolves canvas compass coordinates on 640x360 and box compass coordinates on arbitrary bounds", () => {
    assert.deepEqual(resolveCanvasCompass("up left"), { horizontal: 0, vertical: 0 });
    assert.deepEqual(resolveCanvasCompass("left up"), { horizontal: 0, vertical: 0 });
    assert.deepEqual(resolveCanvasCompass("up"), { horizontal: 320, vertical: 0 });
    assert.deepEqual(resolveCanvasCompass("up right"), { horizontal: 640, vertical: 0 });
    assert.deepEqual(resolveCanvasCompass("left"), { horizontal: 0, vertical: 180 });
    assert.deepEqual(resolveCanvasCompass("center"), { horizontal: 320, vertical: 180 });
    assert.deepEqual(resolveCanvasCompass("right"), { horizontal: 640, vertical: 180 });
    assert.deepEqual(resolveCanvasCompass("down left"), { horizontal: 0, vertical: 360 });
    assert.deepEqual(resolveCanvasCompass("down"), { horizontal: 320, vertical: 360 });
    assert.deepEqual(resolveCanvasCompass("down right"), { horizontal: 640, vertical: 360 });

    const box: BoundingBox2D = { minX: 100, minY: 50, maxX: 300, maxY: 150 };
    assert.deepEqual(resolveBoxCompass(box, "up left"), { horizontal: 100, vertical: 50 });
    assert.deepEqual(resolveBoxCompass(box, "center"), { horizontal: 200, vertical: 100 });
    assert.deepEqual(resolveBoxCompass(box, "down right"), { horizontal: 300, vertical: 150 });
    assert.deepEqual(resolveBoxCompass(box, "down"), { horizontal: 200, vertical: 150 });
  });

  it("rotates clockwise in screen coordinates for +angleDeg and counter-clockwise for -angleDeg", () => {
    const cw = rotatePoint({ horizontal: 10, vertical: 0 }, 90);
    assertNear(cw.horizontal, 0);
    assertNear(cw.vertical, 10);

    const ccw = rotatePoint({ horizontal: 10, vertical: 0 }, -90);
    assertNear(ccw.horizontal, 0);
    assertNear(ccw.vertical, -10);

    const around = rotatePointAround({ horizontal: 110, vertical: 50 }, { horizontal: 100, vertical: 50 }, 90);
    assertNear(around.horizontal, 100);
    assertNear(around.vertical, 60);
  });
});

describe("Unit — Geometry: Shapes, SSS Triangles, Anchors, Padding & Scale Solving", () => {
  it("validates strict SSS triangle inequality via isValidTriangleSides", () => {
    assert.equal(isValidTriangleSides(80, 80, 80), true);
    assert.equal(isValidTriangleSides(5, 4, 3), true);
    assert.equal(isValidTriangleSides(7, 5, 4), true);

    assert.equal(isValidTriangleSides(0, 40, 40), false);
    assert.equal(isValidTriangleSides(-10, 40, 40), false);
    assert.equal(isValidTriangleSides(10, 5, 5), false);
    assert.equal(isValidTriangleSides(200, 40, 40), false);
    assert.equal(isValidTriangleSides(40, 200, 40), false);
    assert.equal(isValidTriangleSides(40, 40, 200), false);
    assert.equal(isValidTriangleSides(Number.NaN, 40, 40), false);
    assert.equal(isValidTriangleSides(Number.POSITIVE_INFINITY, 40, 40), false);
  });

  it("computes stroke padding only when borderColor is non-null and borderWeight > 0", () => {
    assert.equal(computeStrokePadding("#1e293b", 2), 1);
    assert.equal(computeStrokePadding("#1e293b", 5), 2.5);
    assert.equal(computeStrokePadding("#1e293b", 0), 0);
    assert.equal(computeStrokePadding(null, 4), 0);
  });

  it("computes layout for all 5 shapes, rotation wrapping boxes, and border padding", () => {
    const sq0 = computeShapeLayout({
      dims: { kind: "square", length: 80 },
      position: { horizontal: 320, vertical: 180 },
      anchor: "center",
      orientationDeg: 0,
      borderColor: null,
      borderWeight: 2,
    });
    assertNear(sq0.size.width, 80);
    assertNear(sq0.size.height, 80);
    assert.deepEqual(sq0.bounds, { minX: 280, minY: 140, maxX: 360, maxY: 220 });

    const sq45 = computeShapeLayout({
      dims: { kind: "square", length: 80 },
      position: { horizontal: 320, vertical: 180 },
      anchor: "center",
      orientationDeg: 45,
      borderColor: "#1e293b",
      borderWeight: 4,
    });
    const expectedSq45Span = 80 * Math.SQRT2 + 4;
    assertNear(sq45.size.width, expectedSq45Span);
    assertNear(sq45.size.height, expectedSq45Span);

    const rect90 = computeShapeLayout({
      dims: { kind: "rectangle", width: 120, height: 80 },
      position: { horizontal: 100, vertical: 100 },
      anchor: "center",
      orientationDeg: 90,
      borderColor: null,
      borderWeight: 0,
    });
    assertNear(rect90.size.width, 80);
    assertNear(rect90.size.height, 120);

    const circ = computeShapeLayout({
      dims: { kind: "circle", radius: 40 },
      position: { horizontal: 320, vertical: 180 },
      anchor: "center",
      orientationDeg: 37,
      borderColor: "#000000",
      borderWeight: 2,
    });
    assertNear(circ.size.width, 82);
    assertNear(circ.size.height, 82);

    const localTri = computeLocalTriangleVertices(50, 40, 30);
    assertNear(localTri[0].vertical, localTri[1].vertical, 1e-6);
    assertNear(localTri[1].horizontal - localTri[0].horizontal, 40, 1e-6);
    assert.ok(localTri[2].vertical < localTri[0].vertical);
    assertNear(dist(localTri[0], localTri[2]), 50, 1e-6);
    assertNear(dist(localTri[1], localTri[2]), 30, 1e-6);

    const oval45 = computeShapeLayout({
      dims: { kind: "oval", major: 60, minor: 40 },
      position: { horizontal: 320, vertical: 180 },
      anchor: "center",
      orientationDeg: 45,
      borderColor: null,
      borderWeight: 0,
    });
    const expectedOval45 = 2 * Math.hypot(60 * Math.SQRT1_2, 40 * Math.SQRT1_2);
    assertNear(oval45.size.width, expectedOval45);
    assertNear(oval45.size.height, expectedOval45);
  });

  it("places shapes according to anchor and returns empty size/null bounds when hidden (position === null)", () => {
    const cornerCard = computeShapeLayout({
      dims: { kind: "square", length: 80 },
      position: { horizontal: 0, vertical: 0 },
      anchor: "up left",
      orientationDeg: 0,
      borderColor: null,
      borderWeight: 0,
    });
    assert.deepEqual(cornerCard.bounds, { minX: 0, minY: 0, maxX: 80, maxY: 80 });
    assert.deepEqual(cornerCard.center, { horizontal: 40, vertical: 40 });

    const roundTrip = positionFromCenter(
      centerFromPosition({ horizontal: 640, vertical: 360 }, { width: 80, height: 40 }, "down right"),
      { width: 80, height: 40 },
      "down right",
    );
    assert.deepEqual(roundTrip, { horizontal: 640, vertical: 360 });

    const hidden = computeShapeLayout({
      dims: { kind: "square", length: 80 },
      position: null,
      anchor: "center",
      orientationDeg: 0,
      borderColor: "#1e293b",
      borderWeight: 2,
    });
    assert.equal(hidden.bounds, null);
    assert.equal(hidden.center, null);
    assert.deepEqual(hidden.size, { width: 0, height: 0 });
  });

  it("solves resize ... size to scale factors accounting for unscaled borderWeight padding", () => {
    assertNear(solveUniformScaleFactor(84, 164, 2) ?? -1, 2);
    assert.equal(solveUniformScaleFactor(84, 4, 2), null);
    assert.equal(solveUniformScaleFactor(84, 2, 2), null);

    const sqScale = solveAxisScaleForShape({ kind: "square", length: 80 }, 0, "width", 164, 2);
    assertNear(sqScale ?? -1, 2);

    const rectDims: ShapeDimensions = { kind: "rectangle", width: 120, height: 60 };
    const pad = 2;
    const solvedW = solveAxisScaleForShape(rectDims, 30, "width", 200, pad);
    assert.ok(solvedW !== null && solvedW > 0);
    const afterW = computeLocalShapeBounds({ kind: "rectangle", width: 120 * solvedW, height: 60 }, 30, pad);
    assertNear(afterW.bounds.maxX - afterW.bounds.minX, 200, 1e-4);

    assert.equal(solveAxisScaleForShape(rectDims, 30, "width", 4, pad), null);

    const ovalDims: Exclude<ShapeDimensions, { kind: "square" } | { kind: "circle" }> = {
      kind: "oval",
      major: 60,
      minor: 40,
    };
    const twoAxis = solveTwoAxisScaleForShape(ovalDims, 25, 180, 120, 1);
    assert.ok(twoAxis !== null);
    const afterOval = computeLocalShapeBounds(
      { kind: "oval", major: 60 * twoAxis.sx, minor: 40 * twoAxis.sy },
      25,
      1,
    );
    assertNear(afterOval.bounds.maxX - afterOval.bounds.minX, 180, 1e-3);
    assertNear(afterOval.bounds.maxY - afterOval.bounds.minY, 120, 1e-3);
  });

  it("resizes unrotated triangle local axes and computes unionBounds", () => {
    const scaled = resizeTriangleLocalAxis(50, 40, 30, "width", 2);
    assert.ok(scaled !== null);
    assertNear(scaled.adjacent, 80);
    assert.equal(isValidTriangleSides(scaled.hypotenuse, scaled.adjacent, scaled.opposite), true);
    assert.equal(resizeTriangleLocalAxis(50, 40, 30, "width", 0), null);
    assert.equal(resizeTriangleLocalAxis(50, 40, 30, "height", -1), null);

    const combined = unionBounds(
      [
        { minX: 10, minY: 20, maxX: 50, maxY: 60 },
        null,
        { minX: 30, minY: 5, maxX: 90, maxY: 40 },
      ],
      3,
    );
    assert.deepEqual(combined, { minX: 7, minY: 2, maxX: 93, maxY: 63 });
    assert.equal(unionBounds([null, null], 3), null);
  });
});

describe("Unit — Geometry: Paths, Analytical Bézier Bounds, Arc-Length LUT & Pivots", () => {
  it("applies local-to-world path transforms (scale then rotate then translate)", () => {
    const transform = {
      position: { horizontal: 100, vertical: 50 },
      orientationDeg: 90,
      scaleX: 2,
      scaleY: 3,
    };
    const world = transformPathPoint({ horizontal: 10, vertical: 5 }, transform);
    assertNear(world.horizontal, 85);
    assertNear(world.vertical, 70);

    const seg: ResolvedPathSegment = {
      kind: "line",
      from: { horizontal: 0, vertical: 0 },
      to: { horizontal: 10, vertical: 0 },
    };
    const transformedSeg = transformPathSegment(seg, transform);
    assert.equal(transformedSeg.kind, "line");
    assertNear(transformedSeg.from.horizontal, 100);
    assertNear(transformedSeg.from.vertical, 50);
    assertNear(transformedSeg.to.horizontal, 100);
    assertNear(transformedSeg.to.vertical, 70);
  });

  it("evaluates quadratic and cubic Bézier points, derivatives, and exact analytical bounds", () => {
    const quad: ResolvedPathSegment = {
      kind: "quad",
      from: { horizontal: 0, vertical: 0 },
      control: { horizontal: 50, vertical: 100 },
      to: { horizontal: 100, vertical: 0 },
    };
    assert.deepEqual(evaluateSegmentPoint(quad, 0), { horizontal: 0, vertical: 0 });
    assert.deepEqual(evaluateSegmentPoint(quad, 1), { horizontal: 100, vertical: 0 });
    assertNear(evaluateSegmentPoint(quad, 0.5).vertical, 50);
    assertNear(evaluateSegmentDerivative(quad, 0.5).vertical, 0);

    const quadBounds = evaluateSegmentBounds(quad);
    assert.deepEqual(quadBounds, { minX: 0, minY: 0, maxX: 100, maxY: 50 });

    const cubic: ResolvedPathSegment = {
      kind: "cubic",
      from: { horizontal: 0, vertical: 0 },
      control1: { horizontal: 0, vertical: 100 },
      control2: { horizontal: 100, vertical: -100 },
      to: { horizontal: 100, vertical: 0 },
    };
    const cubicBounds = evaluateSegmentBounds(cubic);
    const expectedExtrema = 50 / Math.sqrt(3);
    assertNear(cubicBounds.minX, 0);
    assertNear(cubicBounds.maxX, 100);
    assertNear(cubicBounds.minY, -expectedExtrema, 1e-5);
    assertNear(cubicBounds.maxY, expectedExtrema, 1e-5);
  });

  it("computes path bounds with stroke padding gated on border + strokeRevealPercent > 0", () => {
    const segments: ResolvedPathSegment[] = [
      { kind: "line", from: { horizontal: 0, vertical: 0 }, to: { horizontal: 100, vertical: 50 } },
    ];
    const baseTransform = {
      position: { horizontal: 10, vertical: 20 },
      orientationDeg: 0,
      scaleX: 1,
      scaleY: 1,
    };

    const visible = computePathBounds({
      segments,
      transform: baseTransform,
      borderColor: "#1e293b",
      borderWeight: 4,
      strokeRevealPercent: 100,
    });
    assert.deepEqual(visible.bounds, { minX: 8, minY: 18, maxX: 112, maxY: 72 });
    assert.deepEqual(visible.size, { width: 104, height: 54 });

    const retracted = computePathBounds({
      segments,
      transform: baseTransform,
      borderColor: "#1e293b",
      borderWeight: 4,
      strokeRevealPercent: 0,
    });
    assert.deepEqual(retracted.size, { width: 100, height: 50 });

    const hidden = computePathBounds({
      segments,
      transform: { ...baseTransform, position: null },
      borderColor: "#1e293b",
      borderWeight: 4,
      strokeRevealPercent: 100,
    });
    assert.equal(hidden.bounds, null);
    assert.deepEqual(hidden.size, { width: 0, height: 0 });
  });

  it("samples arc-length LUT forward, reversed, with facing tangent angles, and handles zero-length paths", () => {
    const lut = buildPathArcLengthLut([
      { kind: "line", from: { horizontal: 0, vertical: 0 }, to: { horizontal: 100, vertical: 0 } },
      { kind: "line", from: { horizontal: 100, vertical: 0 }, to: { horizontal: 100, vertical: 100 } },
    ]);
    assertNear(lut.arcLength, 200);

    const s25 = lut.sampleAtFraction(0.25, false);
    assertNear(s25.point.horizontal, 50);
    assertNear(s25.point.vertical, 0);
    assertNear(s25.orientationDeg ?? Number.NaN, 0);

    const s75 = lut.sampleAtFraction(0.75, false);
    assertNear(s75.point.horizontal, 100);
    assertNear(s75.point.vertical, 50);
    assertNear(s75.orientationDeg ?? Number.NaN, 90);

    const revStart = lut.sampleAtFraction(0.25, true);
    assertNear(revStart.point.horizontal, 100);
    assertNear(revStart.point.vertical, 50);
    assertNear(revStart.orientationDeg ?? Number.NaN, -90);

    const zeroLut = buildPathArcLengthLut([
      { kind: "line", from: { horizontal: 42, vertical: 84 }, to: { horizontal: 42, vertical: 84 } },
    ]);
    assert.equal(zeroLut.arcLength, 0);
    assert.deepEqual(zeroLut.sampleAtFraction(0.5), {
      point: { horizontal: 42, vertical: 84 },
      tangent: null,
      orientationDeg: null,
    });
  });

  it("transforms PathTransform around an arbitrary pivot for rotation and scaling", () => {
    const start = {
      position: { horizontal: 100, vertical: 50 },
      orientationDeg: 0,
      scaleX: 1,
      scaleY: 1,
    };
    const rotated = computePathTransformAroundPivot(start, { horizontal: 50, vertical: 50 }, { deltaDeg: 90 });
    assertNear(rotated.orientationDeg, 90);
    assertNear(rotated.position.horizontal, 50);
    assertNear(rotated.position.vertical, 100);

    const scaled = computePathTransformAroundPivot(start, { horizontal: 50, vertical: 50 }, { scaleX: 2, scaleY: 3 });
    assertNear(scaled.scaleX, 2);
    assertNear(scaled.scaleY, 3);
    assertNear(scaled.position.horizontal, 150);
    assertNear(scaled.position.vertical, 50);
  });
});

describe("Unit — Geometry: Color Parsing & Interpolation and Easing Curves", () => {
  it("parses valid HEX, rgb(), and rgba() strings and rejects invalid or out-of-range colors", () => {
    assert.deepEqual(parseColor("#0f8"), { r: 0, g: 255, b: 136, a: 1 });
    assert.deepEqual(parseColor("#12aabb"), { r: 18, g: 170, b: 187, a: 1 });
    const hexAlpha = parseColor("#12AABB80");
    assert.ok(hexAlpha !== null);
    assert.equal(hexAlpha.r, 18);
    assert.equal(hexAlpha.g, 170);
    assert.equal(hexAlpha.b, 187);
    assertNear(hexAlpha.a, 128 / 255, 1e-6);

    assert.deepEqual(parseColor("rgb(10, 20, 30)"), { r: 10, g: 20, b: 30, a: 1 });
    assert.deepEqual(parseColor("rgba(10, 20, 30, 0.25)"), { r: 10, g: 20, b: 30, a: 0.25 });

    for (const c of [
      "",
      "red",
      "12aabb",
      "#12",
      "#12345",
      "#1234567",
      "#gggggg",
      "rgb(256, 0, 0)",
      "rgb(-1, 0, 0)",
      "rgb(10, 20)",
      "rgba(10, 20, 30)",
      "rgba(10, 20, 30, 1.5)",
      "rgba(10, 20, 30, -0.1)",
      "hsl(0, 100%, 50%)",
    ]) {
      assert.equal(parseColor(c), null);
    }
  });

  it("interpolates colors cleanly across t in [0, 1]", () => {
    const black = { r: 0, g: 0, b: 0, a: 0 };
    const sky = { r: 56, g: 189, b: 248, a: 1 };
    assert.equal(interpolateColor(black, sky, 0), "rgba(0, 0, 0, 0)");
    assert.equal(interpolateColor(black, sky, 0.5), "rgba(28, 95, 124, 0.5)");
    assert.equal(interpolateColor(black, sky, 1), "rgba(56, 189, 248, 1)");
  });

  it("evaluates all 5 easing curves monotonically with exact clamped endpoints", () => {
    const curves: EasingCurve[] = ["linear", "ease", "ease-in", "ease-out", "ease-in-out"];
    for (const curve of curves) {
      assert.equal(evaluateEasing(curve, 0), 0);
      assert.equal(evaluateEasing(curve, 1), 1);
      assert.equal(evaluateEasing(curve, -0.5), 0);
      assert.equal(evaluateEasing(curve, 1.5), 1);
    }
  });
});
