/**
 * Section 4 Test Set — Animations & Transitions
 * Specification Reference: docs/04-Animations.md (§§4.1–4.5)
 * Target Core Modules: src/parser, src/geometry, src/runtime, src/diagnostics
 *
 * Reconciled Suite Status (v0.1.0):
 * Combines implemented `[TC-04.*]` `move`, `resize`, `rotate`, `recolor`, duration,
 * easing curve, and `to` / `offset` matching tests with remaining `it.todo` templates.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createEngine, evaluateEasing, parse } from "../dist/index.js";
import type { AniprocEngine, EasingCurve, SceneNodeSnapshot, SceneSnapshot } from "../dist/index.js";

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

function assertNear(actual: number, expected: number, eps = 1e-4): void {
  assert.ok(Math.abs(actual - expected) <= eps, `Expected ${actual} ≈ ${expected}`);
}

describe("Section 4: Animations & Transitions (docs/04-Animations.md)", () => {
  describe("§4.1 Instant Updates vs. Animated Changes", () => {
    describe("Rule 4.1.1: `with`/`have` apply in `0ms` without duration/curves; animation verbs interpolate over `0.3s` `linear` by default", () => {
      it.todo("[TC-04.1-01] [Valid] applies `with` and `have` mutations immediately at the current virtual timestamp without consuming frame time");
      it.todo("[TC-04.1-02] [Valid] runs `move`, `resize`, `rotate`, and `recolor` over `300ms` (`0.3 seconds`) with `linear` pacing when `in` and `with` are omitted");
      it.todo("[TC-04.1-03] [SyntaxError] rejects `in {duration}` and transition curve keywords on instant `have` instructions");
    });
  });

  describe("§4.2 Animation Instructions (`move`, `resize`, `rotate`, `recolor`)", () => {
    describe("Rule 4.2.1: Directional `move` (`up`, `down`, `left`, `right`), compound `and`, canvas-axis `percent`, negative deltas, and hidden-target guard", () => {
      it.todo("[TC-04.2-01] [Valid] `move ... right` increases `horizontal`, `left` decreases `horizontal`, `down` increases `vertical`, and `up` decreases `vertical`");

      it("[TC-04.2-02] [Valid] interpolates compound multi-direction `move A_circle 20 up and 10 left` diagonally over a single shared duration and curve", () => {
        const engine = makeEngine(
          ["shape A_circle is circle with position at (100, 100)", "move A_circle 20 up and 10 left in 1 seconds"].join(
            "\n",
          ),
        );
        engine.play();
        const mid = engine.tick(500);
        assertNear(getNode(mid, "A_circle").position?.horizontal ?? 0, 95);
        assertNear(getNode(mid, "A_circle").position?.vertical ?? 0, 90);
        const end = engine.tick(500);
        assert.equal(end.state, "completed");
        assertNear(getNode(end, "A_circle").position?.horizontal ?? 0, 90);
        assertNear(getNode(end, "A_circle").position?.vertical ?? 0, 80);
      });

      it("[TC-04.2-03] [Valid] resolves `percent` movement distances against the `640 × 360` canvas axis (`25 percent right` = `+160px`; `50 percent down` = `+180px`)", () => {
        const snap = runAll(
          ["shape Box is square with position at (100, 20)", "move Box 25 percent right and 50 percent down"].join("\n"),
        );
        assertNear(getNode(snap, "Box").position?.horizontal ?? 0, 260);
        assertNear(getNode(snap, "Box").position?.vertical ?? 0, 200);
      });

      it.todo("[TC-04.2-04] [Valid] reverses movement direction when distance is negative (`move Box -10 right` decreases `horizontal` by `10`)");

      it("[TC-04.2-05] [RuntimeError] halts with an explicit runtime error when attempting to `move` an element whose `position` is currently `none`", () => {
        const err = runAll("shape A is square\nA have none position\nmove A 10 right");
        assert.equal(err.state, "error");
        assert.equal(err.error?.code, "E_RUN_HIDDEN_TARGET");
      });
    });

    describe("Rule 4.2.2: `resize` explicit property target, strict positivity (`> 0`), SSS `triangle`, symmetrical replication, local-axis rotated scaling, and `pivot at`", () => {
      it.todo("[TC-04.2-06] [Valid] scales intrinsic geometry properties (`length`, `radius`, `width`, `height`, `hypotenuse`, `adjacent`, `opposite`, `major`, `minor`) by decimal (`1.5`) or `percent` (`150 percent`)");
      it.todo("[TC-04.2-07] [SyntaxError] rejects `resize` without an explicit geometry property or `size` target (`resize Card 1.5`)");

      it("[TC-04.2-08] [RuntimeError] halts with an explicit runtime error when `{scaleFactor}` is `0`, negative (`-1.5`, `0 percent`, `-50 percent`), or non-finite", () => {
        for (const bad of ["size 0", "length -1.5", "size 0 percent", "size -50 percent"]) {
          const snap = runAll(`shape A is square\nresize A ${bad}`);
          assert.equal(snap.state, "error");
          assert.equal(snap.error?.code, "E_RUN_INVALID_SCALE");
        }
      });

      it.todo("[TC-04.2-09] [Valid] scales a single `triangle` side (`resize Tri hypotenuse 1.2`) and recomputes SSS vertices smoothly across intermediate frames");
      it.todo("[TC-04.2-10] [RuntimeError] halts with a triangle-inequality runtime error when `resize` stretches or shrinks a `triangle` side past valid SSS bounds");

      it("[TC-04.2-11] [Valid] replicates single-axis `resize ... size width` and `resize ... size height` uniformly onto both axes on symmetrical shapes (`square` and `circle`)", () => {
        const snap = runAll(
          [
            "shape Sq is square with length 80, border 0 weight",
            "shape Circ is circle with radius 40, border 0 weight",
            "resize Sq size width 2 in 200 milliseconds",
            "resize Circ size height 1.5 in 200 milliseconds",
          ].join("\n"),
        );
        assertNear(getNode(snap, "Sq").size.width, 160);
        assertNear(getNode(snap, "Sq").size.height, 160);
        assertNear(getNode(snap, "Circ").size.width, 120);
        assertNear(getNode(snap, "Circ").size.height, 120);
      });

      it.todo("[TC-04.2-12] [Valid] scales rotated non-symmetrical elements (`rectangle`, `oval`, `triangle`, `group`) along their unrotated local width/height axes without shearing corners into a parallelogram");

      it("[TC-04.2-13] [Valid] pivots wrapping-box `size` scaling around the element's current `anchor` by default, or around `with pivot at {compass | PointId | (h, v)}` when specified", () => {
        const snap = runAll(
          [
            "shape Card is square with length 80, border 0 weight, position at (100, 100), anchor up left",
            "resize Card size 150 percent in 500 milliseconds with pivot at up left",
          ].join("\n"),
        );
        const card = getNode(snap, "Card");
        assertNear(card.size.width, 120);
        assertNear(card.size.height, 120);
        assertNear(card.bounds?.minX ?? -1, 100);
        assertNear(card.bounds?.minY ?? -1, 100);
      });

      it("[TC-04.2-14] [Valid] accepts `pivot at {pivot}` and `{curve}` in either order inside `with`, joined by `and` or `,`", () => {
        const p1 = parse("resize Card size 150 percent with pivot at up left and ease-out");
        const p2 = parse("resize Card size 150 percent with ease, pivot at (40, 20)");
        assert.deepEqual(p1.diagnostics, []);
        assert.deepEqual(p2.diagnostics, []);
      });

      it.todo("[TC-04.2-15] [SyntaxError] rejects `pivot at` on intrinsic geometry property resizes (`resize Box length 1.5 with pivot at up left`)");
    });

    describe("Rule 4.2.3: `rotate {ShapeId} {angle}{deg | rad} {left | right}`", () => {
      it("[TC-04.2-16] [Valid] rotates `right` (clockwise) and `left` (counter-clockwise) by `deg` and `rad` angles around the target's `anchor`", () => {
        const snap = runAll(
          [
            "shape A is square",
            "rotate A 90deg right in 200 milliseconds",
            "rotate A 30deg left in 200 milliseconds",
          ].join("\n"),
        );
        assertNear(getNode(snap, "A").orientationDeg, 60);
      });

      it.todo("[TC-04.2-17] [Valid] supports negative angle deltas (`rotate Dial -45deg right`) and numeric/angle `$Var` substitutions");
      it.todo("[TC-04.2-18] [SyntaxError] rejects `rotate` missing direction (`rotate Dial 45deg`) or using vertical directions (`rotate Dial 45deg up`)");
    });

    describe("Rule 4.2.4: `recolor {ShapeId} {background | border | text} {colorString | $ColorVar}`", () => {
      it("[TC-04.2-19] [Valid] smoothly interpolates RGBA channels across HEX (`\"#ff0000\"`), RGB (`\"rgb(255, 204, 0)\"`), and RGBA (`\"rgba(10, 20, 30, 0.5)\"`) color strings on `background`, `border`, and `text`", () => {
        const engine = makeEngine(
          [
            'shape Box is square with background "#000000" color',
            'Box contains "Hi"',
            'async recolor Box background "#ff0000" in 1 seconds',
            'async recolor Box border "rgb(255, 204, 0)" in 1 seconds',
            'async recolor Box text "rgba(10, 20, 30, 0.5)" in 1 seconds',
          ].join("\n"),
        );
        engine.play();
        const mid = engine.tick(500);
        assert.ok(getNode(mid, "Box").backgroundColor?.startsWith("rgba("));
        assert.ok(getNode(mid, "Box").borderColor?.startsWith("rgba("));
        assert.ok(getNode(mid, "Box").textColor?.startsWith("rgba("));
        const end = engine.tick(500);
        assert.equal(getNode(end, "Box").backgroundColor, "#ff0000");
        assert.equal(getNode(end, "Box").borderColor, "rgb(255, 204, 0)");
        assert.equal(getNode(end, "Box").textColor, "rgba(10, 20, 30, 0.5)");
      });

      it.todo("[TC-04.2-20] [SyntaxError] rejects `recolor` missing the required color channel (`recolor Card \"#ff0000\"`) with a fixTip naming `background`, `border`, or `text`");

      it("[TC-04.2-21] [RuntimeError] halts with a plain-English runtime error when `recolor` receives a malformed non-color string (`recolor Card background \"not-a-color\"`)", () => {
        const bad = runAll('shape Card is square\nrecolor Card background "not-a-color"');
        assert.equal(bad.state, "error");
        assert.equal(bad.error?.code, "E_RUN_INVALID_COLOR");
      });
    });
  });

  describe("§4.3 Timing & Duration (`in`)", () => {
    describe("Rule 4.3.1: `milliseconds`, `seconds`, `minutes`, `0` duration instant snap, and `< 0` runtime error", () => {
      it.todo("[TC-04.3-01] [Valid] converts `milliseconds` (`1ms`), `seconds` (`1000ms`), and `minutes` (`60000ms`) accurately including fractional values (`0.5 seconds` = `500ms`)");

      it("[TC-04.3-02] [Boundary] completes `in 0 seconds` / `in 0 milliseconds` immediately in `0ms` while still preserving per-property FIFO queue ordering", () => {
        const engine = makeEngine(
          [
            "shape Box is square with position at (100, 100)",
            "async move Box 100 right in 1 seconds",
            "async move Box 50 down in 0 seconds",
            "wait async",
          ].join("\n"),
        );
        engine.play();
        const mid = engine.tick(500);
        assertNear(getNode(mid, "Box").position?.horizontal ?? 0, 150);
        assertNear(getNode(mid, "Box").position?.vertical ?? 0, 100);
        const done = engine.tick(500);
        assert.equal(done.state, "completed");
        assertNear(getNode(done, "Box").position?.horizontal ?? 0, 200);
        assertNear(getNode(done, "Box").position?.vertical ?? 0, 150);
      });

      it.todo("[TC-04.3-03] [SyntaxError] rejects single-`l` `miliseconds`, singular `second`/`minute`/`millisecond`, and shorthand `ms`/`s`/`m`");

      it("[TC-04.3-04] [RuntimeError] halts playback with an explicit runtime error when duration evaluates to `< 0` (`in -2 seconds` or negative `$Duration`)", () => {
        const neg1 = runAll("shape A is square\nmove A 10 right in -2 seconds");
        assert.equal(neg1.state, "error");
        assert.equal(neg1.error?.code, "E_RUN_NEGATIVE_DURATION");

        const neg2 = runAll("number D is -1\nshape A is square\nmove A 10 right in $D seconds");
        assert.equal(neg2.state, "error");
        assert.equal(neg2.error?.code, "E_RUN_NEGATIVE_DURATION");
      });
    });
  });

  describe("§4.4 Transition Curves (`with`)", () => {
    describe("Rule 4.4.1: `linear` (default), `ease`, `ease-in`, `ease-out`, `ease-in-out`, and single-curve constraint", () => {
      it("[TC-04.4-01] [Boundary] guarantees exact endpoints `curve(0) == 0` and `curve(1) == 1` and monotonic progression on `[0, 1]` for all 5 curves", () => {
        const curves: EasingCurve[] = ["linear", "ease", "ease-in", "ease-out", "ease-in-out"];
        for (const curve of curves) {
          assert.equal(evaluateEasing(curve, 0), 0);
          assert.equal(evaluateEasing(curve, 1), 1);
          let prev = 0;
          for (let i = 1; i <= 20; i++) {
            const y = evaluateEasing(curve, i / 20);
            assert.ok(y >= prev - 1e-12);
            prev = y;
          }
        }
      });

      it("[TC-04.4-02] [Valid] distinguishes acceleration/deceleration profiles across `linear` (`f(0.5) == 0.5`), `ease-in` (`f(0.25) < 0.25`), `ease-out` (`f(0.75) > 0.75`), `ease`, and symmetric `ease-in-out` (`f(0.5) == 0.5`)", () => {
        assertNear(evaluateEasing("linear", 0.5), 0.5);
        assert.ok(evaluateEasing("ease-in", 0.25) < 0.25);
        assert.ok(evaluateEasing("ease-out", 0.75) > 0.75);
        assert.ok(evaluateEasing("ease", 0.25) > 0.25);
        assertNear(evaluateEasing("ease-in-out", 0.5), 0.5, 1e-3);
      });

      it("[TC-04.4-03] [SyntaxError] rejects specifying more than one transition curve on the same animation instruction (`with ease-in and ease-out`)", () => {
        const res = parse("move Box 10 right with ease-in and ease-out");
        assert.equal(res.ast, null);
        assert.ok(res.diagnostics.some((d) => d.code === "E_SYN_DUPLICATE_MODIFIER"));
      });

      it.todo("[TC-04.4-04] [SyntaxError] rejects unknown curve names (`with cubic-bezier`, `with bounce`, `with spring`)");
    });
  });

  describe("§4.5 Matching Another Shape (`to` and `offset`)", () => {
    describe("Rules 4.5.1–4.5.5: Start-of-execution target sampling, anchor-to-anchor `move to` + `offset`, `rotate to`, `resize to`, and `recolor to`", () => {
      it.todo("[TC-04.5-01] [Valid] samples `{ReferenceTarget}`'s target property at the exact tick the animation starts executing at the head of its queue (reflecting earlier mutations/animations on `{ReferenceTarget}`)");

      it("[TC-04.5-02] [Valid] `move {Source} to {Target}` aligns `{Source}`'s `position` (`anchor`) directly to `{Target}`'s active `(horizontal, vertical)` `position` (or named `point` / compass indicator)", () => {
        const snap = runAll(
          [
            "shape A is square with position at (50, 50)",
            "shape B is circle with position at (400, 120)",
            "move A to B in 200 milliseconds",
          ].join("\n"),
        );
        assertNear(getNode(snap, "A").position?.horizontal ?? 0, 400);
        assertNear(getNode(snap, "A").position?.vertical ?? 0, 120);
      });

      it("[TC-04.5-03] [Valid] applies `{distance} {up | down | left | right} offset` (in pixels or canvas-axis `percent`) in either `with` order alongside `{curve}` on `move ... to`", () => {
        const snap = runAll(
          [
            "shape Box is square with position at (100, 100)",
            "shape Target is circle with position at (400, 100)",
            "move Box to Target in 200 milliseconds with ease-out and 10 percent left offset",
          ].join("\n"),
        );
        assertNear(getNode(snap, "Box").position?.horizontal ?? 0, 336);
        assertNear(getNode(snap, "Box").position?.vertical ?? 0, 100);
      });

      it.todo("[TC-04.5-04] [RuntimeError] halts `move {Source} to {Target}` with a runtime error if `{Source}` or `{Target}` has `none position` or if `{Target}` is an empty `group`");

      it("[TC-04.5-05] [Valid] `rotate {Source} to {Target}` transitions `{Source}`'s `orientation` to `{Target}`'s active numeric `orientation` across `shape`, `group`, and `path` targets", () => {
        const snap = runAll(
          [
            "shape A is square",
            "shape B is square with orientation 45deg",
            "rotate A to B in 200 milliseconds",
          ].join("\n"),
        );
        assertNear(getNode(snap, "A").orientationDeg, 45);
      });

      it.todo("[TC-04.5-06] [Valid] `resize {Source} {geometryProp} to {Target}` matches intrinsic geometry when both shapes share `{geometryProp}` (enforcing triangle inequality on `triangle` sides)");

      it("[TC-04.5-07] [RuntimeError] halts `resize SquareA length to CircleB` with a plain-English runtime error advising `size`, `size width`, or `size height`", () => {
        const err = runAll("shape SquareA is square\nshape CircleB is circle\nresize SquareA length to CircleB");
        assert.equal(err.state, "error");
        assert.equal(err.error?.code, "E_RUN_MISSING_PROPERTY");
      });

      it("[TC-04.5-08] [Valid] `resize {Source} size width | size height to {Target}` matches wrapping-box pixel span across any visible `shape`, `group`, or `path` (replicating uniformly on `square`/`circle`)", () => {
        const snap = runAll(
          [
            "shape A is square with length 80, border 4 weight",
            "shape B is rectangle with width 164, height 100, border 0 weight",
            "resize A size width to B in 200 milliseconds",
          ].join("\n"),
        );
        assertNear(getNode(snap, "A").size.width, 164);
        assertNear(getNode(snap, "A").size.height, 164);
      });

      it.todo("[TC-04.5-09] [Valid] `resize {Source} size to {Target}` scales 2-axis targets along both local axes and scales symmetrical `square`/`circle` uniformly to `min(Target.size.width, Target.size.height)`");
      it.todo("[TC-04.5-10] [RuntimeError] halts `resize ... size ... to {Target}` when `{Target}` is hidden (`none position`), an empty `group`, or has `0` pixel span on the matched axis");
      it.todo("[TC-04.5-11] [Valid] `recolor {Source} {channel} to {Target}` smoothly transitions `{Source}`'s `background`, `border`, or `text` color to `{Target}`'s active color on that channel");

      it("[TC-04.5-12] [RuntimeError] halts `recolor {Source} {channel} to {Target}` with an explicit runtime error when `{Target}` currently has `none` on `{channel}`", () => {
        const err = runAll("shape A is square\nshape B is square with none border\nrecolor A border to B");
        assert.equal(err.state, "error");
        assert.equal(err.error?.code, "E_RUN_NONE_PROPERTY");
      });
    });
  });
});
