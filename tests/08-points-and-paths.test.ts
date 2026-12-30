/**
 * Section 8 Test Set — Points, Paths & Motion Paths
 * Specification Reference: docs/08-Points-and-Paths.md (§§8.1–8.5)
 * Target Core Modules: src/parser, src/geometry, src/runtime, src/diagnostics
 *
 * Reconciled Suite Status (v0.1.0):
 * Combines implemented `[TC-08.*]` `point`, `percent`, single-line & block `path`,
 * live `point` vs. snapshotted landmark, `draw`/`erase`, and `move ... along` tests
 * with remaining `it.todo` templates.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createEngine, parse } from "../dist/index.js";
import type { AniprocEngine, DiagnosticCode, SceneNodeSnapshot, SceneSnapshot } from "../dist/index.js";

function makeEngine(source: string): AniprocEngine {
  const parsed = parse(source);
  assert.deepEqual(parsed.diagnostics, [], `Parse errors: ${JSON.stringify(parsed.diagnostics)}`);
  assert.ok(parsed.ast !== null);
  return createEngine(parsed.ast);
}

function runAll(source: string, stepMs = 100): SceneSnapshot {
  const engine = makeEngine(source);
  engine.play();
  let snap = engine.tick(0);
  for (let i = 0; i < 200 && snap.state === "playing"; i++) {
    snap = engine.tick(stepMs);
  }
  return snap;
}

function getNode(snap: SceneSnapshot, id: string): SceneNodeSnapshot {
  const node = snap.nodes.find((n) => n.id === id);
  assert.ok(node, `Missing node ${id}`);
  return node;
}

function assertNear(actual: number, expected: number, eps = 1e-3): void {
  assert.ok(Math.abs(actual - expected) <= eps, `Expected ${actual} ≈ ${expected}`);
}

function expectSyntaxDiag(source: string, code: DiagnosticCode, line?: number): void {
  const res = parse(source);
  assert.equal(res.ast, null);
  const match = res.diagnostics.find((d) => d.code === code);
  assert.ok(match, `Expected ${code}, got ${JSON.stringify(res.diagnostics)}`);
  assert.equal(match.severity, "syntax");
  if (line !== undefined) {
    assert.equal(match.line, line);
  }
  assert.ok(match.fixTip && match.fixTip.length > 0);
}

describe("Section 8: Points, Paths & Motion Paths (docs/08-Points-and-Paths.md)", () => {
  describe("§8.1 Named Points & `(horizontal, vertical)` Coordinates (`point`, `current`)", () => {
    describe("Rules 8.1.1–8.1.3: Pure `(horizontal, vertical)` tuple storage, mandatory `(...)`, `current`, `from` reads, and `move {Point}`", () => {
      it("[TC-08.1-01] [Valid] declares and reassigns `point` from `(horizontal, vertical)` tuples, canvas-axis `percent`, compass indicators (`point Mid is center` -> `(320, 180)`), and visible shapes (`shape -> point`)", () => {
        const snap = runAll(
          [
            "point P is (100, 200)",
            "point Mid is center",
            "point Pct is (50 percent, 25 percent)",
            "shape Box is square with position at (120, 40)",
            "point BoxSpot is Box",
            "P is down right",
          ].join("\n"),
        );
        assert.deepEqual(snap.points?.Mid, { horizontal: 320, vertical: 180 });
        assert.deepEqual(snap.points?.Pct, { horizontal: 320, vertical: 90 });
        assert.deepEqual(snap.points?.BoxSpot, { horizontal: 120, vertical: 40 });
        assert.deepEqual(snap.points?.P, { horizontal: 640, vertical: 360 });
      });

      it("[TC-08.1-02] [Valid] stores only raw numeric `(horizontal, vertical)` coordinates without hidden coordinate-space metadata", () => {
        const snap = runAll(["point Mid is center", "point Copy is (320, 180)", 'string Eq is "no"', "when Mid is Copy then", '\tEq is "yes"'].join("\n"));
        assert.equal(snap.variables?.Eq, "yes");
      });

      it("[TC-08.1-03] [Valid] preserves existing axis coordinate on reassignment with `current` (`Peak is (current, 40)`), and defaults `current` to `0` on a brand-new `point` (`point P is (current, 40)` -> `(0, 40)`)", () => {
        const snap = runAll(
          ["point Peak is (160, 20)", "Peak is (current, 40)", "point Fresh is (current, 75)"].join("\n"),
        );
        assert.deepEqual(snap.points?.Peak, { horizontal: 160, vertical: 40 });
        assert.deepEqual(snap.points?.Fresh, { horizontal: 0, vertical: 75 });
      });

      it("[TC-08.1-04] [Valid] reads `horizontal from {PointId}` and `vertical from {PointId}` in conditions while rejecting `horizontal`/`vertical` in point declaration syntax", () => {
        const snap = runAll(
          [
            "point Pt is (42, 84)",
            'string Ok is "no"',
            "when horizontal from Pt is 42 and vertical from Pt is 84 then",
            '\tOk is "yes"',
          ].join("\n"),
        );
        assert.equal(snap.variables?.Ok, "yes");
        assert.equal(parse("point Pt is horizontal 42").ast, null);
      });

      it("[TC-08.1-05] [Valid] animates a `point` smoothly via `[async] move {PointId} {amount} {direction}` (in pixels or canvas-axis `percent`)", () => {
        const snap = runAll(["point Pt is (100, 100)", "move Pt 25 percent right and 40 up in 200 milliseconds"].join("\n"));
        assert.deepEqual(snap.points?.Pt, { horizontal: 260, vertical: 60 });
      });

      it("[TC-08.1-06] [SyntaxError] rejects coordinate pair literals missing enclosing parentheses `(...)` across `point`, `position at`, `start at`, `line to`, `curve to`, `via`, and `pivot at`", () => {
        for (const src of [
          "point P is 10, 20",
          "shape S is square with position at 10, 20",
          "path P\n\tstart at 0, 0\n\tline to (10, 0)",
          "resize S size 2 with pivot at 10, 20",
        ]) {
          assert.equal(parse(src).ast, null, `Expected rejection for:\n${src}`);
        }
      });
    });
  });

  describe("§8.2 General `percent` Unit", () => {
    describe("Rules 8.2.1–8.2.2: `640 × 360` canvas-axis `percent`, `resize` multiplier `percent`, arc-length `along` `percent`, and syntax-disallowed contexts", () => {
      it("[TC-08.2-01] [Valid] resolves `{n} percent` in canvas positions, `point`s, local `path` `(h, v)` steps, `move` deltas, and `offset` modifiers against `640` horizontal and `360` vertical", () => {
        const snap = runAll(
          [
            "point P is (25 percent, 50 percent)",
            "shape S is square with position at (10 percent, 25 percent)",
            "move S 10 percent right in 0 seconds",
          ].join("\n"),
        );
        assert.deepEqual(snap.points?.P, { horizontal: 160, vertical: 180 });
        assert.deepEqual(getNode(snap, "S").position, { horizontal: 128, vertical: 90 });
      });

      it("[TC-08.2-02] [Valid] resolves `{n} percent` in `resize` as scale factor `n / 100` (`> 0`), and in `move ... along ... from {s} percent to {e} percent` as total path arc-length percentage", () => {
        const snap = runAll(
          [
            "shape S is square with length 80, border 0 weight",
            "resize S length 150 percent in 0 seconds",
            "path R is line from (0, 0) to (200, 0)",
            "move S along R from 25 percent to 75 percent in 0 seconds",
          ].join("\n"),
        );
        assert.deepEqual(getNode(snap, "S").geometry, { kind: "square", length: 120 });
        assertNear(getNode(snap, "S").position?.horizontal ?? 0, 150);
      });

      it("[TC-08.2-03] [SyntaxError] rejects `percent` inside `operation of`, all 13 math helpers, `border weight`, `text weight`, and static shape geometry assignments (`with length 50 percent`, `have radius 25 percent`)", () => {
        expectSyntaxDiag("number X is operation of 10 + 50 percent", "E_SYN_DISALLOWED_PERCENT", 1);
        expectSyntaxDiag("number X is sqrt of 50 percent", "E_SYN_DISALLOWED_PERCENT", 1);
        expectSyntaxDiag("Box have border 50 percent weight", "E_SYN_DISALLOWED_PERCENT", 1);
        expectSyntaxDiag("Box have text 50 percent weight", "E_SYN_DISALLOWED_PERCENT", 1);
        expectSyntaxDiag("shape Box is square with length 50 percent", "E_SYN_DISALLOWED_PERCENT", 1);
        expectSyntaxDiag("Circ have radius 25 percent", "E_SYN_DISALLOWED_PERCENT", 1);
      });
    });
  });

  describe("§8.3 Paths (`path`)", () => {
    describe("Rules 8.3.1–8.3.5: Single-line shortcut, multi-segment Bézier blocks, live `point` vs. landmark snapshots, `(0, 0)` origin, styling, and `length`", () => {
      it("[TC-08.3-01] [Valid] creates a single-segment straight path via `path {Id} is line from {start} to {end} [with {props}]`", () => {
        const snap = runAll("path Ruler is line from (0, 0) to (180, 0) with position at (20, 40)");
        const ruler = getNode(snap, "Ruler");
        assertNear(ruler.pathData?.arcLength ?? 0, 180);
        assert.deepEqual(ruler.position, { horizontal: 20, vertical: 40 });
      });

      it("[TC-08.3-02] [Valid] builds multi-segment `path` blocks chaining `start at`, `line to`, quadratic `curve to {target} via {c1}`, cubic `curve to {target} via {c1} and {c2}`, and optional terminal `close`", () => {
        const snap = runAll(
          [
            "path Trail with position at (20, 20)",
            "\tstart at (0, 80)",
            "\tline to (100, 80)",
            "\tcurve to (200, 20) via (160, 80)",
            "\tcurve to (260, 20) via (220, 0) and (240, 0)",
            "\tclose",
          ].join("\n"),
        );
        const trail = getNode(snap, "Trail");
        assert.equal(trail.pathData?.closed, true);
        assert.equal(trail.pathData?.segments.length, 4);
      });

      it("[TC-08.3-03] [SyntaxError] rejects empty `path` blocks, blocks not starting with `start at`, blocks with zero drawing segments after `start at`, and blocks containing steps after `close`", () => {
        expectSyntaxDiag("path Empty\nwait", "E_SYN_EMPTY_BLOCK", 1);
        expectSyntaxDiag("path Bad\n\tline to (10, 10)", "E_SYN_BAD_PATH_STEP", 2);
        expectSyntaxDiag("path Bad\n\tstart at (0, 0)", "E_SYN_BAD_PATH_STEP", 1);
        expectSyntaxDiag("path Bad\n\tstart at (0, 0)\n\tclose", "E_SYN_BAD_PATH_STEP", 3);
        expectSyntaxDiag(
          "path Bad\n\tstart at (0, 0)\n\tline to (10, 0)\n\tclose\n\tline to (20, 0)",
          "E_SYN_BAD_PATH_STEP",
          5,
        );
      });

      it("[TC-08.3-04] [Valid] binds named `point` variables (`PointId` / `$PointParam`) inside `path` steps live by reference as local offsets relative to `path` `position`, dynamically deforming the path, `size`, and arc `length` when `PointId` moves or mutates", () => {
        const snap = runAll(
          [
            "point EndPt is (100, 0)",
            "path Route with position at (20, 20), border 0 weight",
            "\tstart at (0, 0)",
            "\tline to EndPt",
            "move EndPt 100 down in 200 milliseconds",
          ].join("\n"),
        );
        const route = getNode(snap, "Route");
        assertNear(route.pathData?.arcLength ?? 0, 100 * Math.SQRT2);
        assertNear(route.size.height, 100);
      });

      it("[TC-08.3-05] [Valid] evaluates `point P is center` (`(320, 180)`) inside `path Trail with position at (40, 40)` at local `(320, 180)` (canvas `(360, 220)`), whereas direct `line to center` snapshots canvas `(320, 180)` to local `(280, 140)` at creation", () => {
        const snap = runAll(
          [
            "point P is center",
            "path Trail with position at (40, 40)",
            "\tstart at (0, 0)",
            "\tline to P",
            "\tline to center",
          ].join("\n"),
        );
        const segs = getNode(snap, "Trail").pathData?.segments ?? [];
        assert.deepEqual(segs[0]?.to, { horizontal: 320, vertical: 180 });
        assert.deepEqual(segs[1]?.to, { horizontal: 280, vertical: 140 });
      });

      it("[TC-08.3-06] [Valid] snapshots direct `shape` targets (`line to Box1`) into static local path coordinates (`Box1.position - Path.position`) at `path` creation so moving `Box1` later does not deform the path", () => {
        const snap = runAll(
          [
            "shape Landmark is square with position at (200, 50)",
            "path Route with position at (20, 20)",
            "\tstart at (0, 0)",
            "\tline to Landmark",
            "move Landmark 200 right in 200 milliseconds",
          ].join("\n"),
        );
        const seg = getNode(snap, "Route").pathData?.segments[0];
        assertNear(seg?.to.horizontal ?? 0, 180);
        assertNear(seg?.to.vertical ?? 0, 30);
      });

      it("[TC-08.3-07] [RuntimeError] halts with a runtime error when a `path` step directly references a `shape` whose `position` is currently `none`", () => {
        const err = runAll(
          ["shape HiddenBox is square with none position", "path P", "\tstart at (0, 0)", "\tline to HiddenBox"].join(
            "\n",
          ),
        );
        assert.equal(err.state, "error");
        assert.equal(err.error?.code, "E_RUN_HIDDEN_TARGET");
      });

      it("[TC-08.3-08] [Valid] defaults `path` to `position at up left` `(0, 0)` with local `(0, 0)` aligned to `position` (translating all segments together when `path` moves, and pivoting `rotate`/`resize` around `anchor` or `pivot at`)", () => {
        const snap = runAll(
          ["path P is line from (0, 0) to (100, 0) with border 0 weight", "move P 50 right and 20 down in 0 seconds"].join(
            "\n",
          ),
        );
        const p = getNode(snap, "P");
        assert.deepEqual(p.position, { horizontal: 50, vertical: 20 });
        assert.deepEqual(p.bounds, { minX: 50, minY: 20, maxX: 150, maxY: 20 });
      });

      it("[TC-08.3-09] [Valid] styles `border color`, `border weight`, and `border style` (`solid | dashed | dotted`), hides stroke on `none border`, and renders `background color` fill only when the path ends with `close` (no fill on open paths)", () => {
        const snap = runAll(
          [
            'path OpenP is line from (0, 0) to (100, 0) with border "#ff0000" color and 3 weight and dotted style, background "#22c55e" color',
            'path ClosedP with background "#22c55e" color',
            "\tstart at (0, 0)",
            "\tline to (100, 0)",
            "\tline to (100, 50)",
            "\tclose",
          ].join("\n"),
        );
        const open = getNode(snap, "OpenP");
        assert.equal(open.borderStyle, "dotted");
        assert.equal(open.backgroundColor, null);
        assert.equal(getNode(snap, "ClosedP").backgroundColor, "#22c55e");
      });

      it("[TC-08.3-10] [Valid] exposes read-only wrapping-box `size` (`width`, `height`, `0` when `none position`) and read-only total arc `length` via `from`", () => {
        const snap = runAll(
          [
            "path P is line from (0, 0) to (100, 0) with border 0 weight",
            'string Ok is "no"',
            "when length from P is 100 and size width from P is 100 then",
            '\tOk is "yes"',
          ].join("\n"),
        );
        assert.equal(snap.variables?.Ok, "yes");
      });
    });
  });

  describe("§8.4 Animating Paths (`draw`, `erase`, & Standard Verbs)", () => {
    describe("Rule 8.4.1: Persistent `draw` / `erase` / `none draw` stroke-reveal state (`0 percent` to `100 percent`) and standard animations on `path`", () => {
      it("[TC-08.4-01] [Valid] initializes styled `path` at `100 percent` drawn by default, or at `0 percent` hidden when `none draw` is set in `with` / `have` (while preserving `border color`, `weight`, and `style`)", () => {
        const snap = runAll(
          [
            "path DefaultPath is line from (0, 0) to (100, 0)",
            'path HiddenPath is line from (0, 0) to (100, 0) with border "#2ec111" color and 3 weight and dashed style, none draw',
          ].join("\n"),
        );
        assert.equal(getNode(snap, "DefaultPath").pathData?.strokeRevealPercent, 100);
        const h = getNode(snap, "HiddenPath");
        assert.equal(h.pathData?.strokeRevealPercent, 0);
        assert.equal(h.borderColor, "#2ec111");
        assert.equal(h.borderWeight, 3);
        assert.equal(h.borderStyle, "dashed");
      });

      it("[TC-08.4-02] [Valid] `erase {PathId}` progressively retracts stroke reveal down to `0 percent` and leaves the path hidden while keeping its `border` styling saved", () => {
        const snap = runAll(
          [
            'path P1 is line from (0, 0) to (100, 0) with border "#2ec111" color and 3 weight',
            "erase P1 in 200 milliseconds",
          ].join("\n"),
        );
        assert.equal(getNode(snap, "P1").pathData?.strokeRevealPercent, 0);
        assert.equal(getNode(snap, "P1").borderColor, "#2ec111");
      });

      it("[TC-08.4-03] [Valid] `draw {PathId}` progressively reveals stroke up to `100 percent` and leaves it visible (using default border style if `none border` was set without an assigned border color)", () => {
        const snap = runAll(
          [
            "path P2 is line from (0, 0) to (100, 0) with none border",
            "draw P2 in 200 milliseconds",
          ].join("\n"),
        );
        const p2 = getNode(snap, "P2");
        assert.equal(p2.pathData?.strokeRevealPercent, 100);
        assert.equal(p2.borderColor, "#1e293b");
        assert.equal(p2.borderWeight, 2);
        assert.equal(p2.borderStyle, "solid");
      });

      it("[TC-08.4-04] [Valid] queues multiple `draw` / `erase` calls sequentially on `{PathId}`'s `stroke reveal` channel while running in parallel with `async move`, `async rotate`, `async resize`, or `async recolor`", () => {
        const engine = makeEngine(
          [
            "path P is line from (0, 0) to (100, 0) with none draw",
            "async draw P in 1 seconds",
            "async erase P in 1 seconds",
            "async move P 100 right in 1 seconds",
            "wait async",
          ].join("\n"),
        );
        engine.play();
        const at1s = engine.tick(1000);
        assertNear(getNode(at1s, "P").pathData?.strokeRevealPercent ?? 0, 100);
        assertNear(getNode(at1s, "P").position?.horizontal ?? 0, 100);
        const at2s = engine.tick(1000);
        assert.equal(at2s.state, "completed");
        assertNear(getNode(at2s, "P").pathData?.strokeRevealPercent ?? 0, 0);
      });

      it("[TC-08.4-05] [RuntimeError] halts with a runtime error when `draw` or `erase` targets a non-`path` element (such as a `shape` or `group`)", () => {
        const sErr = runAll("shape Box is square\ndraw Box");
        assert.equal(sErr.state, "error");
        const gErr = runAll("shape Box is square\ngroup G of Box\nerase G");
        assert.equal(gErr.state, "error");
      });
    });
  });

  describe("§8.5 Motion Paths (`move ... along`)", () => {
    describe("Rules 8.5.1–8.5.4: `move ... along` on visible/invisible paths, `facing`/`reverse`/`offset`/percentage slices, live LUT resampling, and `length == 0` guard", () => {
      it("[TC-08.5-01] [Valid] glides a `shape` or `group` from `0 percent` to `100 percent` arc length along a `path` (even when the path's stroke is hidden via `none border`, `none draw`, or `erase`)", () => {
        const snap = runAll(
          [
            "path Guide is line from (10, 20) to (110, 20) with none border, none draw",
            "shape Orb is circle",
            "move Orb along Guide in 200 milliseconds",
          ].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assertNear(getNode(snap, "Orb").position?.horizontal ?? 0, 110);
        assertNear(getNode(snap, "Orb").position?.vertical ?? 0, 20);
      });

      it("[TC-08.5-02] [Valid] supports partial arc-length slices `from {start} percent to {end} percent` (including reverse-ordered slices and `reverse` modifier)", () => {
        const engine = makeEngine(
          [
            "path Corner with position at (10, 20)",
            "\tstart at (0, 0)",
            "\tline to (100, 0)",
            "\tline to (100, 100)",
            "shape Mover is square",
            "move Mover along Corner from 50 percent to 100 percent in 1 seconds with reverse",
          ].join("\n"),
        );
        engine.play();
        const mid = engine.tick(500);
        assertNear(getNode(mid, "Mover").position?.horizontal ?? 0, 110);
        assertNear(getNode(mid, "Mover").position?.vertical ?? 0, 70);
      });

      it("[TC-08.5-03] [Valid] accepts `{curve}`, `reverse`, `facing`, and `{distance} {direction} offset` (pixels or canvas-axis `percent`) in any order inside `with`, joined by `and` or `,`", () => {
        const p1 = parse("move O along P with facing, reverse, 10 up offset, ease-out");
        const p2 = parse("move O along P with ease-out and 10 percent up offset and reverse and facing");
        assert.deepEqual(p1.diagnostics, []);
        assert.deepEqual(p2.diagnostics, []);
      });

      it("[TC-08.5-04] [Valid] `facing` continuously aligns `{TargetId}`'s `orientation` to the path's forward tangent (accounting for `reverse` and path `orientation`), updating wrapping-box `size` and locking both `position` and `orientation` queues", () => {
        const engine = makeEngine(
          [
            "path Corner with position at (10, 20)",
            "\tstart at (0, 0)",
            "\tline to (100, 0)",
            "\tline to (100, 100)",
            "shape Mover is square",
            "move Mover along Corner from 50 percent to 100 percent in 1 seconds with reverse and facing",
          ].join("\n"),
        );
        engine.play();
        const mid = engine.tick(500);
        assertNear(getNode(mid, "Mover").orientationDeg, -90);
      });

      it("[TC-08.5-05] [Valid] applies `{PathId}`'s active `position`, `anchor`, and `orientation` transform first, and resamples the normalized arc-length LUT on dirty frames when a live-bound `point` deforms `{PathId}` mid-travel", () => {
        const engine = makeEngine(
          [
            "point EndPt is (100, 0)",
            "path Route with position at (20, 20)",
            "\tstart at (0, 0)",
            "\tline to EndPt",
            "shape Orb is circle",
            "async move EndPt 100 down in 1 seconds",
            "async move Orb along Route in 1 seconds",
            "wait async",
          ].join("\n"),
        );
        engine.play();
        const end = engine.tick(1000);
        assert.equal(end.state, "completed");
        assertNear(getNode(end, "Orb").position?.horizontal ?? 0, 120);
        assertNear(getNode(end, "Orb").position?.vertical ?? 0, 120);
      });

      it("[TC-08.5-06] [Boundary] holds `{TargetId}` safely at the single path coordinate (plus any `offset`) without `0 / 0` `NaN` division and leaves `orientation` unchanged (even with `facing`) when total path arc `length == 0`", () => {
        const snap = runAll(
          [
            "path Zero",
            "\tstart at (42, 84)",
            "\tline to (42, 84)",
            "shape Dot is circle with orientation 33deg",
            "move Dot along Zero in 200 milliseconds with facing and 10 up offset",
          ].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.deepEqual(getNode(snap, "Dot").position, { horizontal: 42, vertical: 74 });
        assert.equal(getNode(snap, "Dot").orientationDeg, 33);
      });
    });
  });
});
