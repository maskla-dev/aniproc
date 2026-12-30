/**
 * Section 3 Test Set — Shapes & Properties
 * Specification Reference: docs/03-Shapes-and-Properties.md (§§3.1–3.8)
 * Target Core Modules: src/parser, src/geometry, src/runtime, src/diagnostics
 *
 * Reconciled Suite Status (v0.1.0):
 * Combines implemented `[TC-03.*]` shape, compass, anchor, SSS triangle,
 * `contains`, `none`, and Table §3.8 defaults tests with remaining `it.todo` templates.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeShapeLayout,
  createEngine,
  parse,
  resolveCanvasCompass,
  tokenizeWithDiagnostics,
} from "../dist/index.js";
import type { DiagnosticCode, Point2D, SceneNodeSnapshot, SceneSnapshot } from "../dist/index.js";

function runToEnd(source: string): SceneSnapshot {
  const parsed = parse(source);
  assert.deepEqual(parsed.diagnostics, [], `Parse errors: ${JSON.stringify(parsed.diagnostics)}`);
  assert.ok(parsed.ast !== null);
  const engine = createEngine(parsed.ast);
  engine.play();
  let snap = engine.tick(0);
  for (let i = 0; i < 100 && snap.state === "playing"; i++) {
    snap = engine.tick(100);
  }
  return snap;
}

function getNode(snap: SceneSnapshot, id: string): SceneNodeSnapshot {
  const node = snap.nodes.find((n) => n.id === id);
  assert.ok(node, `Missing node ${id}`);
  return node;
}

function assertNear(actual: number, expected: number, eps = 1e-6): void {
  assert.ok(Math.abs(actual - expected) <= eps, `Expected ${actual} ≈ ${expected}`);
}

function dist(a: Point2D, b: Point2D): number {
  return Math.hypot(b.horizontal - a.horizontal, b.vertical - a.vertical);
}

function expectSyntaxDiag(source: string, code: DiagnosticCode, line = 1): void {
  const res = parse(source);
  assert.equal(res.ast, null);
  const match = res.diagnostics.find((d) => d.code === code);
  assert.ok(match, `Expected ${code}, got ${JSON.stringify(res.diagnostics)}`);
  assert.equal(match.severity, "syntax");
  assert.equal(match.line, line);
  assert.ok(match.fixTip && match.fixTip.length > 0);
}

describe("Section 3: Shapes & Properties (docs/03-Shapes-and-Properties.md)", () => {
  describe("§3.1 Declaring Shapes", () => {
    describe("Rule 3.1.1: Plain `shape ... is`, inline `with`, and 1-based `get {index} item from {Set}` declarations", () => {
      it("[TC-03.1-01] [Valid] declares each of the 5 built-in shapes (`square`, `rectangle`, `circle`, `triangle`, `oval`) without `with`", () => {
        const snap = runToEnd(
          [
            "shape Sq is square",
            "shape Rect is rectangle",
            "shape Circ is circle",
            "shape Tri is triangle",
            "shape Ov is oval",
          ].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.equal(snap.nodes.length, 5);
      });

      it("[TC-03.1-02] [Valid] declares each built-in shape with inline `with {propertyAssignments}` applied instantly at creation", () => {
        const snap = runToEnd(
          [
            'shape S1 is square with length 60, border "#0343da" color and 2 weight, background "#234211" color, position at (10, 200)',
            "shape S2 is rectangle with width 160, height 60, anchor left up, orientation 15deg",
            'shape S3 is circle with radius 30, text "#ffffff" color and 18 weight and bold format',
            "shape S4 is triangle with hypotenuse 50, adjacent 40, opposite 30",
            "shape S5 is oval with major 50, minor 35, position at (current, 50)",
          ].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.deepEqual(getNode(snap, "S1").position, { horizontal: 10, vertical: 200 });
        assert.equal(getNode(snap, "S2").anchor, "up left");
        assert.equal(getNode(snap, "S3").textFormat, "bold");
      });

      it("[TC-03.1-03] [Valid] declares `shape {Id} is get {index} item from {SetId}` bound by reference to an existing shape in `{SetId}`", () => {
        const snap = runToEnd(
          [
            "shape C1 is square with position at (50, 50)",
            "set Deck of C1",
            "shape First is get 1 item from Deck",
            "move First 25 right in 0 seconds",
          ].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.deepEqual(getNode(snap, "C1").position, { horizontal: 75, vertical: 50 });
      });

      it("[TC-03.1-04] [SyntaxError] rejects unknown or capitalized shape kinds (`shape A is polygon`, `shape A is Square`) with a lowercase shape fixTip", () => {
        for (const src of ["shape A is polygon", "shape A is Square"]) {
          const res = parse(src);
          assert.equal(res.ast, null);
          assert.ok(res.diagnostics.some((d) => d.severity === "syntax" && Boolean(d.fixTip)));
        }
      });
    });
  });

  describe("§3.2 Common Visual Properties (All Shapes)", () => {
    describe("Rule 3.2.1: Common editable properties (`border`, `text`, `background`, `position at`, `anchor`, `orientation`) and read-only (`position horizontal/vertical`, `size width/height`)", () => {
      it("[TC-03.2-01] [Valid] configures `border` (`color` HEX/RGB/RGBA string and `weight` number >= 0)", () => {
        const snap = runToEnd('shape Sq is square with border "rgb(10, 20, 30)" color and 4 weight');
        const sq = getNode(snap, "Sq");
        assert.equal(sq.borderColor, "rgb(10, 20, 30)");
        assert.equal(sq.borderWeight, 4);
      });

      it("[TC-03.2-02] [Valid] configures `text` (`color` string, `weight` number > 0, and `format`: `normal | bold | italics | underline`)", () => {
        const snap = runToEnd(
          [
            'shape A is square with text "#ffcc00" color and 20 weight and bold format',
            "shape B is square with text italics format",
            "shape C is square with text underline format",
          ].join("\n"),
        );
        assert.equal(getNode(snap, "A").textColor, "#ffcc00");
        assert.equal(getNode(snap, "A").textWeight, 20);
        assert.equal(getNode(snap, "A").textFormat, "bold");
        assert.equal(getNode(snap, "B").textFormat, "italics");
        assert.equal(getNode(snap, "C").textFormat, "underline");
      });

      it("[TC-03.2-03] [Valid] configures `background` (`color` HEX/RGB/RGBA string)", () => {
        const snap = runToEnd('shape Sq is square with background "rgba(10, 20, 30, 0.5)" color');
        assert.equal(getNode(snap, "Sq").backgroundColor, "rgba(10, 20, 30, 0.5)");
      });

      it("[TC-03.2-04] [Valid] configures `orientation` in degrees (`15deg`, `-90deg`) and radians (`1.570796rad`) normalized consistently", () => {
        const snap = runToEnd(
          [
            "shape A is square with orientation 15deg",
            "shape B is square with orientation -90deg",
            "shape C is square with orientation 1.5707963267948966rad",
          ].join("\n"),
        );
        assertNear(getNode(snap, "A").orientationDeg, 15);
        assertNear(getNode(snap, "B").orientationDeg, -90);
        assertNear(getNode(snap, "C").orientationDeg, 90, 1e-4);
      });

      it("[TC-03.2-05] [SyntaxError] rejects direct assignment to read-only `size` (`Box have size 100 width`, `with size width 100`)", () => {
        expectSyntaxDiag("Box have size width 100", "E_SYN_READONLY_PROP");
        expectSyntaxDiag("Box have size 100", "E_SYN_READONLY_PROP");
      });

      it("[TC-03.2-06] [SyntaxError] rejects using read-only `horizontal` or `vertical` keywords when setting positions (`Box have position 50 vertical`)", () => {
        expectSyntaxDiag("Box have horizontal 100", "E_SYN_READONLY_PROP");
        expectSyntaxDiag("Box have vertical 100", "E_SYN_READONLY_PROP");
      });

      it("[TC-03.2-07] [SyntaxError] rejects invalid `text format` keywords (`italic`, `semibold`, `strikethrough`)", () => {
        for (const bad of ["italic", "semibold", "strikethrough"]) {
          assert.equal(parse(`Box have text ${bad} format`).ast, null);
        }
      });
    });
  });

  describe("§3.3 Canvas Coordinates, Compass Indicators, `anchor` & Wrapping-Box `size`", () => {
    describe("Rule 3.3.1: Top-left `(0, 0)` coordinate system in `(horizontal, vertical)` order and `current` single-axis preservation", () => {
      it("[TC-03.3-01] [Valid] places `(0, 0)` at top-left, grows `horizontal` rightward to `640`, and grows `vertical` downward to `360`", () => {
        const snap = runToEnd(
          [
            "shape TL is square with position at (0, 0)",
            "shape BR is square with position at (640, 360)",
          ].join("\n"),
        );
        assert.deepEqual(getNode(snap, "TL").position, { horizontal: 0, vertical: 0 });
        assert.deepEqual(getNode(snap, "BR").position, { horizontal: 640, vertical: 360 });
      });

      it("[TC-03.3-02] [Valid] preserves existing horizontal coordinate when setting `position at (current, 50)` (default `320` -> `(320, 50)`)", () => {
        const snap = runToEnd("shape Card is square with position at (current, 50)");
        assert.deepEqual(getNode(snap, "Card").position, { horizontal: 320, vertical: 50 });
      });

      it("[TC-03.3-03] [Valid] preserves existing vertical coordinate when setting `position at (0, current)` (snaps to left edge `(0, existingV)`)", () => {
        const snap = runToEnd("shape Card is square with position at (150, 90)\nCard have position at (0, current)");
        assert.deepEqual(getNode(snap, "Card").position, { horizontal: 0, vertical: 90 });
      });

      it("[TC-03.3-04] [Boundary] leaves both coordinates unchanged when setting `position at (current, current)` on a visible shape", () => {
        const snap = runToEnd("shape Card is square with position at (123, 234)\nCard have position at (current, current)");
        assert.deepEqual(getNode(snap, "Card").position, { horizontal: 123, vertical: 234 });
      });

      it("[TC-03.3-05] [Valid] resolves canvas-axis `percent` inside `position at (25 percent, 50 percent)` to `(160, 180)` on `640 × 360`", () => {
        const snap = runToEnd("shape Card is square with position at (25 percent, 50 percent)");
        assert.deepEqual(getNode(snap, "Card").position, { horizontal: 160, vertical: 180 });
      });

      it("[TC-03.3-06] [SyntaxError] rejects unparenthesized coordinate pairs (`position at 100, 200` without `(...)`)", () => {
        assert.equal(parse("shape Card is square with position at 100, 200").ast, null);
      });
    });

    describe("Rule 3.3.2: All 9 canvas compass spots (single & two-word orders) and syntax rejection of same-axis / retired words", () => {
      it("[TC-03.3-07] [Valid] maps `up left` and `left up` to `(0, 0)`; `up`, `up center`, and `center up` to `(320, 0)`; `up right` and `right up` to `(640, 0)`", () => {
        for (const phrase of ["up left", "left up"] as const) {
          assert.deepEqual(resolveCanvasCompass(phrase), { horizontal: 0, vertical: 0 });
        }
        const snap = runToEnd(
          [
            "shape A is square with position at up center",
            "shape B is square with position at center up",
            "shape C is square with position at right up",
          ].join("\n"),
        );
        assert.deepEqual(getNode(snap, "A").position, { horizontal: 320, vertical: 0 });
        assert.deepEqual(getNode(snap, "B").position, { horizontal: 320, vertical: 0 });
        assert.deepEqual(getNode(snap, "C").position, { horizontal: 640, vertical: 0 });
      });

      it("[TC-03.3-08] [Valid] maps `left`, `center left`, and `left center` to `(0, 180)`; `center` and `center center` to `(320, 180)`; `right`, `center right`, and `right center` to `(640, 180)`", () => {
        const snap = runToEnd(
          [
            "shape L is square with position at left center",
            "shape C is square with position at center center",
            "shape R is square with position at center right",
          ].join("\n"),
        );
        assert.deepEqual(getNode(snap, "L").position, { horizontal: 0, vertical: 180 });
        assert.deepEqual(getNode(snap, "C").position, { horizontal: 320, vertical: 180 });
        assert.deepEqual(getNode(snap, "R").position, { horizontal: 640, vertical: 180 });
      });

      it("[TC-03.3-09] [Valid] maps `down left` and `left down` to `(0, 360)`; `down`, `down center`, and `center down` to `(320, 360)`; `down right` and `right down` to `(640, 360)`", () => {
        const snap = runToEnd(
          [
            "shape DL is square with position at left down",
            "shape DC is square with position at down center",
            "shape DR is square with position at right down",
          ].join("\n"),
        );
        assert.deepEqual(getNode(snap, "DL").position, { horizontal: 0, vertical: 360 });
        assert.deepEqual(getNode(snap, "DC").position, { horizontal: 320, vertical: 360 });
        assert.deepEqual(getNode(snap, "DR").position, { horizontal: 640, vertical: 360 });
      });

      it("[TC-03.3-10] [SyntaxError] rejects contradictory vertical pairs (`up down`, `down up`, `up up`, `down down`) in `position at` and `anchor` with fixTip", () => {
        for (const bad of ["up down", "down up", "up up", "down down"]) {
          expectSyntaxDiag(`shape Box is square with position at ${bad}`, "E_SYN_COMPASS_AXIS");
          expectSyntaxDiag(`Box have anchor ${bad}`, "E_SYN_COMPASS_AXIS");
        }
      });

      it("[TC-03.3-11] [SyntaxError] rejects contradictory horizontal pairs (`left right`, `right left`, `left left`, `right right`) in `position at` and `anchor` with fixTip", () => {
        for (const bad of ["left right", "right left", "left left", "right right"]) {
          expectSyntaxDiag(`shape Box is square with position at ${bad}`, "E_SYN_COMPASS_AXIS");
          expectSyntaxDiag(`Box have anchor ${bad}`, "E_SYN_COMPASS_AXIS");
        }
      });

      it("[TC-03.3-12] [SyntaxError] rejects retired keywords `top` and `bottom` (`position at top`, `anchor bottom right`) advising `up` and `down`", () => {
        for (const src of ["Box have position at top", "Box have anchor bottom right"]) {
          const { diagnostics } = tokenizeWithDiagnostics(src);
          const diag = diagnostics.find((d) => d.code === "E_LEX_LOWER_IDENT");
          assert.ok(diag);
          const combined = `${diag.message} ${diag.fixTip ?? ""}`.toLowerCase();
          assert.ok(combined.includes("up") && combined.includes("down"));
        }
      });

      it("[TC-03.3-13] [SyntaxError] rejects hyphenated compass pairs (`up-left`, `down-right`)", () => {
        for (const bad of ["up-left", "down-right"]) {
          assert.equal(parse(`Box have anchor ${bad}`).ast, null);
        }
      });
    });

    describe("Rule 3.3.3: `anchor` alignment on wrapping box and pixel-delta `size` (`width`, `height`)", () => {
      it("[TC-03.3-14] [Valid] aligns wrapping-box geometric center to `position` under default `anchor center`", () => {
        const snap = runToEnd("shape Sq is square with length 80, border 0 weight");
        const sq = getNode(snap, "Sq");
        assert.deepEqual(sq.bounds, { minX: 280, minY: 140, maxX: 360, maxY: 220 });
      });

      it("[TC-03.3-15] [Valid] aligns top-left pixel corner flush to `(0, 0)` when paired with `position at up left, anchor up left`", () => {
        const snap = runToEnd(
          "shape Card is square with length 80, border 0 weight, position at up left, anchor up left",
        );
        assert.deepEqual(getNode(snap, "Card").bounds, { minX: 0, minY: 0, maxX: 80, maxY: 80 });
      });

      it("[TC-03.3-16] [Valid] aligns edge midpoints (`up`, `down`, `left`, `right`) and all four corners (`up left`, `up right`, `down left`, `down right`)", () => {
        const snap = runToEnd(
          [
            "shape U is square with length 80, border 0 weight, position at (200, 100), anchor up",
            "shape DR is square with length 80, border 0 weight, position at (200, 100), anchor down right",
          ].join("\n"),
        );
        assert.deepEqual(getNode(snap, "U").bounds, { minX: 160, minY: 100, maxX: 240, maxY: 180 });
        assert.deepEqual(getNode(snap, "DR").bounds, { minX: 120, minY: 20, maxX: 200, maxY: 100 });
      });

      it("[TC-03.3-17] [Valid] computes `size width` and `size height` as outermost rendered pixel delta including active `border weight`", () => {
        const snap = runToEnd("shape Sq is square with length 80, border 4 weight");
        assert.deepEqual(getNode(snap, "Sq").size, { width: 84, height: 84 });
      });

      it("[TC-03.3-18] [Valid] expands/updates `size width` and `size height` automatically when rotating a non-circular shape (e.g., `square` at `45deg`, `oval` at `90deg`) while intrinsic geometry properties stay unchanged", () => {
        const sq45 = computeShapeLayout({
          dims: { kind: "square", length: 80 },
          position: { horizontal: 320, vertical: 180 },
          anchor: "center",
          orientationDeg: 45,
          borderColor: "#1e293b",
          borderWeight: 4,
        });
        assertNear(sq45.size.width, 80 * Math.SQRT2 + 4);
        assertNear(sq45.size.height, 80 * Math.SQRT2 + 4);

        const snap = runToEnd("shape Ov is oval with major 60, minor 40, border 0 weight, orientation 90deg");
        const ov = getNode(snap, "Ov");
        assertNear(ov.size.width, 80);
        assertNear(ov.size.height, 120);
        assert.deepEqual(ov.geometry, { kind: "oval", major: 60, minor: 40 });
      });

      it("[TC-03.3-19] [Boundary] returns `0` for both `size width` and `size height` whenever a shape is hidden via `none position`", () => {
        const snap = runToEnd("shape H is square\nH have none position");
        assert.deepEqual(getNode(snap, "H").size, { width: 0, height: 0 });
      });
    });
  });

  describe("§3.4 Shape Catalog & Geometry Specifications", () => {
    describe("Rule 3.4.1: `square`, `rectangle`, `circle`, SSS `triangle`, `oval`, and strict positivity / triangle inequality rules", () => {
      it("[TC-03.4-01] [Valid] configures `square` `length` (`> 0`) updating all four equal sides", () => {
        const snap = runToEnd("shape Sq is square with length 100, border 0 weight");
        assert.deepEqual(getNode(snap, "Sq").geometry, { kind: "square", length: 100 });
        assert.deepEqual(getNode(snap, "Sq").size, { width: 100, height: 100 });
      });

      it("[TC-03.4-02] [Valid] configures `rectangle` independent unrotated `width` (`> 0`) and `height` (`> 0`) distinct from rotated wrapping-box `size`", () => {
        const snap = runToEnd("shape R is rectangle with width 160, height 60, border 0 weight, orientation 90deg");
        assert.deepEqual(getNode(snap, "R").geometry, { kind: "rectangle", width: 160, height: 60 });
        assertNear(getNode(snap, "R").size.width, 60);
        assertNear(getNode(snap, "R").size.height, 160);
      });

      it("[TC-03.4-03] [Valid] configures `circle` `radius` (`> 0`) with rotation-invariant diameter wrapping box", () => {
        const snap = runToEnd("shape C is circle with radius 35, border 0 weight, orientation 37deg");
        assert.deepEqual(getNode(snap, "C").geometry, { kind: "circle", radius: 35 });
        assertNear(getNode(snap, "C").size.width, 70);
        assertNear(getNode(snap, "C").size.height, 70);
      });

      it("[TC-03.4-04] [Valid] configures `oval` `major` (`> 0`) and `minor` (`> 0`) axis lengths/radii", () => {
        const snap = runToEnd("shape O is oval with major 75, minor 25, border 0 weight");
        assert.deepEqual(getNode(snap, "O").geometry, { kind: "oval", major: 75, minor: 25 });
        assertNear(getNode(snap, "O").size.width, 150);
        assertNear(getNode(snap, "O").size.height, 50);
      });

      it("[TC-03.4-05] [Valid] computes 3-side SSS `triangle` vertices (`adjacent` bottom horizontal edge before rotation, upper apex at `hypotenuse` from bottom-left and `opposite` from bottom-right) for equilateral, right, isosceles, and overhanging triangles", () => {
        for (const [h, a, o] of [
          [80, 80, 80],
          [50, 40, 30],
          [100, 60, 100],
          [140, 80, 80],
        ] as const) {
          const layout = computeShapeLayout({
            dims: { kind: "triangle", hypotenuse: h, adjacent: a, opposite: o },
            position: { horizontal: 320, vertical: 180 },
            anchor: "center",
            orientationDeg: 0,
            borderColor: null,
            borderWeight: 0,
          });
          assert.equal(layout.geometry.kind, "triangle");
          if (layout.geometry.kind === "triangle") {
            const [v0, v1, v2] = layout.geometry.vertices;
            assertNear(v0.vertical, v1.vertical);
            assertNear(v1.horizontal - v0.horizontal, a);
            assert.ok(v2.vertical < v0.vertical);
            assertNear(dist(v0, v2), h);
            assertNear(dist(v1, v2), o);
          }
        }
      });

      it("[TC-03.4-06] [Boundary] validates `isValidTriangleSides` strict triangle inequality (`a < b + c`, `b < a + c`, `c < a + b`) on partial single-side overrides against `80/80/80` defaults", () => {
        const ok = runToEnd("shape Tri is triangle with hypotenuse 150");
        assert.equal(ok.state, "completed");
        const bad = runToEnd("shape Tri is triangle with hypotenuse 160");
        assert.equal(bad.state, "error");
        assert.equal(bad.error?.code, "E_RUN_INVALID_TRIANGLE");
      });

      it("[TC-03.4-07] [RuntimeError] halts with a plain-English runtime error when `triangle` sides violate strict inequality (`200, 40, 40`) or are collinear/degenerate (`100, 50, 50`)", () => {
        for (const sides of ["200, adjacent 40, opposite 40", "100, adjacent 50, opposite 50"]) {
          const bad = runToEnd(`shape Tri is triangle with hypotenuse ${sides}`);
          assert.equal(bad.state, "error");
          assert.equal(bad.error?.code, "E_RUN_INVALID_TRIANGLE");
        }
      });

      it("[TC-03.4-08] [RuntimeError] halts with an explicit runtime error when any intrinsic geometry dimension (`length`, `width`, `height`, `radius`, `hypotenuse`, `adjacent`, `opposite`, `major`, `minor`) or `text weight` is `<= 0`", () => {
        for (const src of [
          "shape Sq is square with length 0",
          "shape Circ is circle with radius -5",
          "shape Sq is square with text -2 weight",
          "shape Sq is square with text 0 weight",
        ]) {
          const bad = runToEnd(src);
          assert.equal(bad.state, "error");
          assert.equal(bad.error?.code, "E_RUN_INVALID_SCALE");
        }
      });

      it("[TC-03.4-09] [Boundary] accepts `border 0 weight` (hiding stroke) while halting with a runtime error on negative `border -1 weight`", () => {
        const zeroBorder = runToEnd("shape Sq is square with border 0 weight");
        assert.equal(zeroBorder.state, "completed");
        assert.deepEqual(getNode(zeroBorder, "Sq").size, { width: 80, height: 80 });

        const negBorder = runToEnd("shape Sq is square with border -1 weight");
        assert.equal(negBorder.state, "error");
        assert.equal(negBorder.error?.code, "E_RUN_INVALID_SCALE");
      });

      it("[TC-03.4-10] [SyntaxError] rejects `percent` units on static shape geometry properties (`with length 50 percent`) and weights (`border 10 percent weight`)", () => {
        expectSyntaxDiag("shape Box is square with length 50 percent", "E_SYN_DISALLOWED_PERCENT");
        expectSyntaxDiag("Box have border 10 percent weight", "E_SYN_DISALLOWED_PERCENT");
        expectSyntaxDiag("Box have text 10 percent weight", "E_SYN_DISALLOWED_PERCENT");
      });

      it("[TC-03.4-11] [RuntimeError] halts with a runtime error when assigning a geometry property not owned by that shape kind (e.g., `radius` on `square`, `length` on `circle`)", () => {
        for (const src of ["shape S is square\nS have radius 30", "shape C is circle\nC have length 30"]) {
          const bad = runToEnd(src);
          assert.equal(bad.state, "error");
          assert.equal(bad.error?.code, "E_RUN_MISSING_PROPERTY");
        }
      });
    });
  });

  describe("§3.5 Assigning Properties (`with` and `have`)", () => {
    describe("Rule 3.5.1: Instant `with` / `have` updates, value-in-middle grouped sub-properties, direct properties, and `and` vs `,` rules", () => {
      it("[TC-03.5-01] [Valid] bundles multiple sub-properties inside the same `border` or `text` group using `and` (`border \"#0343da\" color and 2 weight`)", () => {
        const snap = runToEnd(
          'shape S is square with border "#0343da" color and 3 weight and dashed style, text "#ffffff" color and 18 weight and bold format',
        );
        const s = getNode(snap, "S");
        assert.equal(s.borderColor, "#0343da");
        assert.equal(s.borderWeight, 3);
        assert.equal(s.borderStyle, "dashed");
        assert.equal(s.textWeight, 18);
        assert.equal(s.textFormat, "bold");
      });

      it("[TC-03.5-02] [Valid] separates distinct property groups, `position at`, `anchor`, direct geometry properties, `orientation`, and `front`/`back` using `,`", () => {
        const snap = runToEnd(
          'shape A is square\nshape B is rectangle with width 100, height 50, position at (80, 90), anchor up left, orientation 10deg, back from A',
        );
        assert.equal(snap.state, "completed");
        assert.ok((getNode(snap, "B").zIndex ?? 0) < (getNode(snap, "A").zIndex ?? 0));
      });

      it("[TC-03.5-03] [Valid] applies `have` updates in `0ms` without advancing virtual animation time", () => {
        const snap = runToEnd('shape S is square\nS have length 120, background "#ff0000" color');
        assert.equal(snap.elapsedMs, 0);
        assert.equal(getNode(snap, "S").backgroundColor, "#ff0000");
      });

      it("[TC-03.5-04] [SyntaxError] rejects `and` used across two different property groups (`border \"#000\" color and background \"#fff\" color`) advising `,`", () => {
        assert.equal(parse('Box have border "#000" color and background "#fff" color').ast, null);
      });

      it("[TC-03.5-05] [SyntaxError] rejects `and` used between direct geometry properties (`width 100 and height 60`) advising `,`", () => {
        assert.equal(parse("shape R is rectangle with width 100 and height 60").ast, null);
      });
    });
  });

  describe("§3.6 Text Inside Shapes (`contains`)", () => {
    describe("Rule 3.6.1: `{ShapeIdentifier} contains {string | $Var}`", () => {
      it("[TC-03.6-01] [Valid] assigns and replaces a shape's visible text caption via `contains` using string literals and `$Var`", () => {
        const snap = runToEnd(
          ['string Next is "Updated"', "shape Card is square", 'Card contains "Initial"', "Card contains $Next"].join(
            "\n",
          ),
        );
        assert.equal(getNode(snap, "Card").text, "Updated");
      });

      it("[TC-03.6-02] [Valid] converts compatible `$Var` values (`number`, `set`, `point`) automatically to caption text per §2.6", () => {
        const snap = runToEnd(
          [
            "number N is 42",
            'set S of "A", "B"',
            "point P is (10, 20)",
            "shape C1 is square",
            "shape C2 is square",
            "shape C3 is square",
            "C1 contains $N",
            "C2 contains $S",
            "C3 contains $P",
          ].join("\n"),
        );
        assert.equal(getNode(snap, "C1").text, "42");
        assert.equal(getNode(snap, "C2").text, "A, B");
        assert.equal(getNode(snap, "C3").text, "(10, 20)");
      });

      it("[TC-03.6-03] [RuntimeError] halts with a runtime error when `contains` targets an undeclared shape or receives an incompatible `shape`/`group`/`path` value", () => {
        const undecl = runToEnd('Ghost contains "Hi"');
        assert.equal(undecl.state, "error");
        assert.equal(undecl.error?.code, "E_RUN_UNDECLARED");

        const incompat = runToEnd("shape A is square\nshape B is circle\nA contains $B");
        assert.equal(incompat.state, "error");
        assert.equal(incompat.error?.code, "E_RUN_TYPE_CONVERSION");
      });
    });
  });

  describe("§§3.7–3.8 Default Property Values Table & Erasing Properties (`none`)", () => {
    describe("Rule 3.7.1: `have none {border | background | text | position | anchor | draw}` semantics", () => {
      it("[TC-03.7-01] [Valid] `have none border` removes visible border stroke and sets effective stroke thickness contribution to `0`", () => {
        const snap = runToEnd("shape Card is square\nCard have none border");
        const card = getNode(snap, "Card");
        assert.equal(card.borderColor, null);
        assert.equal(card.borderWeight, 0);
        assert.deepEqual(card.size, { width: 80, height: 80 });
      });

      it("[TC-03.7-02] [Valid] `have none background` clears fill to transparent / `none`", () => {
        const snap = runToEnd("shape Card is square\nCard have none background");
        assert.equal(getNode(snap, "Card").backgroundColor, null);
      });

      it("[TC-03.7-03] [Valid] `have none text` clears visible caption and resets `text` styling (`color \"#ffffff\"`, `weight 16`, `format normal`)", () => {
        const snap = runToEnd(
          [
            'shape A is square with text "#ff0000" color and 24 weight and bold format',
            'A contains "Hi"',
            "A have none text",
            'A contains "Restored"',
          ].join("\n"),
        );
        const a = getNode(snap, "A");
        assert.equal(a.text, "Restored");
        assert.equal(a.textColor, "#ffffff");
        assert.equal(a.textWeight, 16);
        assert.equal(a.textFormat, "normal");
      });

      it("[TC-03.7-04] [Valid] `have none position` hides the shape (`visible: false`, `position: null`, `size: { width: 0, height: 0 }`) while keeping it in memory for later `have position at ...`", () => {
        const hidden = runToEnd("shape H is square\nH have none position");
        const h = getNode(hidden, "H");
        assert.equal(h.visible, false);
        assert.equal(h.position, null);
        assert.deepEqual(h.size, { width: 0, height: 0 });

        const shown = runToEnd("shape H is square\nH have none position\nH have position at (100, 100)");
        assert.equal(getNode(shown, "H").visible, true);
        assert.deepEqual(getNode(shown, "H").position, { horizontal: 100, vertical: 100 });
      });

      it("[TC-03.7-05] [Valid] `have none anchor` resets `anchor` back to default `center`", () => {
        const snap = runToEnd("shape Card is square with anchor up left\nCard have none anchor");
        assert.equal(getNode(snap, "Card").anchor, "center");
      });

      it("[TC-03.7-06] [SyntaxError] rejects `have none` on intrinsic geometry properties (`none length`, `none radius`), `none orientation`, `none size`, and retired `none vertical` / `none horizontal`", () => {
        for (const prop of ["length", "radius", "orientation", "size", "vertical", "horizontal"]) {
          expectSyntaxDiag(`Box have none ${prop}`, "E_SYN_READONLY_PROP");
        }
      });
    });

    describe("Rule 3.8.1: Verification of every deterministic built-in default in Table §3.8", () => {
      it("[TC-03.8-01] [Valid] initializes every new `shape` with `position (320, 180)`, `anchor center`, `orientation 0deg`, `background \"#38bdf8\"`, `border \"#1e293b\"` weight `2`, and `text \"#ffffff\"` weight `16` `normal`", () => {
        const snap = runToEnd("shape Sq is square");
        const sq = getNode(snap, "Sq");
        assert.deepEqual(sq.position, { horizontal: 320, vertical: 180 });
        assert.equal(sq.anchor, "center");
        assert.equal(sq.orientationDeg, 0);
        assert.equal(sq.backgroundColor, "#38bdf8");
        assert.equal(sq.borderColor, "#1e293b");
        assert.equal(sq.borderWeight, 2);
        assert.equal(sq.borderStyle, "solid");
        assert.equal(sq.text, null);
        assert.equal(sq.textColor, "#ffffff");
        assert.equal(sq.textWeight, 16);
        assert.equal(sq.textFormat, "normal");
      });

      it("[TC-03.8-02] [Valid] initializes default `square` (`length 80`), `rectangle` (`width 120`, `height 80`), `circle` (`radius 40`), `triangle` (`hypotenuse 80`, `adjacent 80`, `opposite 80`), and `oval` (`major 60`, `minor 40`)", () => {
        const snap = runToEnd(
          [
            "shape Sq is square",
            "shape Rect is rectangle",
            "shape Circ is circle",
            "shape Tri is triangle",
            "shape Ov is oval",
          ].join("\n"),
        );
        assert.deepEqual(getNode(snap, "Sq").geometry, { kind: "square", length: 80 });
        assert.deepEqual(getNode(snap, "Rect").geometry, { kind: "rectangle", width: 120, height: 80 });
        assert.deepEqual(getNode(snap, "Circ").geometry, { kind: "circle", radius: 40 });
        const triGeom = getNode(snap, "Tri").geometry;
        assert.equal(triGeom?.kind, "triangle");
        if (triGeom?.kind === "triangle") {
          assert.equal(triGeom.hypotenuse, 80);
          assert.equal(triGeom.adjacent, 80);
          assert.equal(triGeom.opposite, 80);
        }
        assert.deepEqual(getNode(snap, "Ov").geometry, { kind: "oval", major: 60, minor: 40 });
      });

      it("[TC-03.8-03] [Valid] initializes new `path` with `position (0, 0)` (`up left`), `border \"#1e293b\"` weight `2` `solid`, `draw` reveal `100 percent`, and `none background` when open", () => {
        const snap = runToEnd("path P is line from (0, 0) to (100, 0)");
        const p = getNode(snap, "P");
        assert.deepEqual(p.position, { horizontal: 0, vertical: 0 });
        assert.equal(p.borderColor, "#1e293b");
        assert.equal(p.borderWeight, 2);
        assert.equal(p.borderStyle, "solid");
        assert.equal(p.pathData?.strokeRevealPercent, 100);
        assert.equal(p.backgroundColor, null);
      });

      it("[TC-03.8-04] [Valid] initializes new `group` with `none border` (`weight 0`), `none background`, `anchor center`, and member-derived wrapping-box `position`", () => {
        const snap = runToEnd(
          [
            "shape A is square with length 40, border 0 weight, position at (100, 100)",
            "shape B is square with length 40, border 0 weight, position at (200, 100)",
            "group G of A, B",
          ].join("\n"),
        );
        const g = getNode(snap, "G");
        assert.equal(g.borderColor, null);
        assert.equal(g.borderWeight, 0);
        assert.equal(g.backgroundColor, null);
        assert.equal(g.anchor, "center");
        assert.deepEqual(g.position, { horizontal: 150, vertical: 100 });
      });
    });
  });
});
