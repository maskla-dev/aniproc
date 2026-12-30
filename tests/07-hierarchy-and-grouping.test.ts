/**
 * Section 7 Test Set — Visual Hierarchy & Shape Grouping
 * Specification Reference: docs/07-Hierarchy-and-Grouping.md (§§7.1–7.2)
 * Target Core Modules: src/parser, src/geometry, src/runtime, src/diagnostics
 *
 * Reconciled Suite Status (v0.1.0):
 * Combines implemented `[TC-07.*]` z-order layering (`goes`, `front`, `back`) and
 * composite `group` visibility, membership, styling, and rigid-transform tests
 * with remaining `it.todo` templates.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createEngine, parse } from "../dist/index.js";
import type { AniprocEngine, SceneNodeSnapshot, SceneSnapshot } from "../dist/index.js";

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

describe("Section 7: Visual Hierarchy & Shape Grouping (docs/07-Hierarchy-and-Grouping.md)", () => {
  describe("§7.1 Visual Hierarchy & Layering (`front`, `back`, `goes`)", () => {
    describe("Rules 7.1.1–7.1.3: Newest-over-oldest default order, targeted/global `goes`, `with`/`have` layering, and `is front/back from` checks", () => {
      it("[TC-07.1-01] [Valid] stacks newly declared visual elements (`shape`, `group`, `path`) in front of earlier declarations by default", () => {
        const snap = runAll(
          [
            "shape A is square",
            "shape B is circle",
            "group G of B",
            "path P is line from (0, 0) to (50, 0)",
          ].join("\n"),
        );
        const zA = getNode(snap, "A").zIndex ?? -1;
        const zG = getNode(snap, "G").zIndex ?? -1;
        const zP = getNode(snap, "P").zIndex ?? -1;
        assert.ok(zA < zG && zG < zP);
      });

      it("[TC-07.1-02] [Valid] `{A} goes back from {B}` inserts `{A}` immediately behind `{B}` without disturbing the relative order of unrelated elements", () => {
        const snap = runAll(
          ["shape A is square", "shape B is circle", "shape C is oval", "C goes back from B"].join("\n"),
        );
        const zA = getNode(snap, "A").zIndex ?? -1;
        const zB = getNode(snap, "B").zIndex ?? -1;
        const zC = getNode(snap, "C").zIndex ?? -1;
        assert.ok(zA < zC && zC < zB);
      });

      it("[TC-07.1-03] [Valid] `{A} goes front from {B}` inserts `{A}` immediately in front of `{B}` without disturbing unrelated elements", () => {
        const snap = runAll(
          ["shape A is square", "shape B is circle", "shape C is oval", "A goes front from B"].join("\n"),
        );
        const zA = getNode(snap, "A").zIndex ?? -1;
        const zB = getNode(snap, "B").zIndex ?? -1;
        const zC = getNode(snap, "C").zIndex ?? -1;
        assert.ok(zB < zA && zA < zC);
      });

      it("[TC-07.1-04] [Valid] `{A} goes back` sends `{A}` to the very back of its current layer scope, and `{A} goes front` brings `{A}` to the very front", () => {
        const snap = runAll(
          [
            "shape A is square",
            "shape B is circle",
            "shape C is oval",
            "C goes back",
            "A goes front",
          ].join("\n"),
        );
        const zA = getNode(snap, "A").zIndex ?? -1;
        const zB = getNode(snap, "B").zIndex ?? -1;
        const zC = getNode(snap, "C").zIndex ?? -1;
        assert.ok(zC < zB && zB < zA);
      });

      it("[TC-07.1-05] [Valid] executes `goes` instantly (`0ms`) mid-script between timed animations (e.g., planet passing in front of sun then returning behind sun)", () => {
        const engine = makeEngine(
          [
            'shape Sun is circle with background "#ffcc00" color, position at (140, 100)',
            'shape Planet is circle with background "#38bdf8" color, position at (60, 100)',
            "move Planet 160 right in 2 seconds",
            "Planet goes back from Sun",
            "move Planet 160 left in 2 seconds",
          ].join("\n"),
        );
        engine.play();
        const mid = engine.tick(1000);
        assert.ok((getNode(mid, "Planet").zIndex ?? 0) > (getNode(mid, "Sun").zIndex ?? 0));
        const end = engine.tick(3000);
        assert.equal(end.state, "completed");
        assert.equal(end.elapsedMs, 4000);
        assert.ok((getNode(end, "Planet").zIndex ?? 0) < (getNode(end, "Sun").zIndex ?? 0));
      });

      it("[TC-07.1-06] [Valid] applies `front`, `back`, `front from {Ref}`, and `back from {Ref}` inside `with` and `have` property assignments", () => {
        const snap = runAll(
          [
            "shape A is square",
            "shape B is circle",
            "shape C is oval with back from A",
            "A have front",
          ].join("\n"),
        );
        const zA = getNode(snap, "A").zIndex ?? -1;
        const zB = getNode(snap, "B").zIndex ?? -1;
        const zC = getNode(snap, "C").zIndex ?? -1;
        assert.ok(zC < zB && zB < zA);
      });

      it("[TC-07.1-07] [Valid] evaluates `when {A} is back from {B} then`, `is front from`, `is not back from`, and `is not front from` inside `when` / `while`", () => {
        const snap = runAll(
          [
            "shape S1 is square",
            "shape S2 is circle",
            'string Ok is "no"',
            "when S1 is back from S2 and S2 is front from S1 and S1 is not front from S2 and S2 is not back from S1 then",
            '\tOk is "yes"',
          ].join("\n"),
        );
        assert.equal(snap.variables?.Ok, "yes");
      });

      it("[TC-07.1-08] [Boundary] handles self-referential `{A} goes front from {A}` (no-op or explicit runtime diagnostic) deterministically without corrupting layer order", () => {
        const snap = runAll(["shape A is square", "shape B is circle", "A goes front from A"].join("\n"));
        assert.ok(snap.state === "completed" || snap.state === "error");
        if (snap.state === "completed") {
          assert.ok((getNode(snap, "A").zIndex ?? -1) < (getNode(snap, "B").zIndex ?? -1));
        }
      });
    });
  });

  describe("§7.2 Shape Grouping (`group`)", () => {
    describe("Rules 7.2.1–7.2.2: `group ... of`, `add`/`remove`, empty-group non-display (`size = 0`), single-parent rule, and nested groups", () => {
      it("[TC-07.2-01] [Valid] binds shapes and nested `group`s into `group {GroupId} of [{Member1}, ...]` keeping relative member spacing intact", () => {
        const snap = runAll(
          [
            "shape W1 is circle with position at (100, 100)",
            "shape W2 is circle with position at (180, 100)",
            "group Wheels of W1, W2",
            "shape Cabin is square with position at (140, 60)",
            "group Car of Cabin, Wheels",
          ].join("\n"),
        );
        assert.deepEqual(getNode(snap, "W1").position, { horizontal: 100, vertical: 100 });
        assert.deepEqual(getNode(snap, "W2").position, { horizontal: 180, vertical: 100 });
        assert.deepEqual(getNode(snap, "Cabin").position, { horizontal: 140, vertical: 60 });
      });

      it("[TC-07.2-02] [Valid] `add {Member} to {GroupId}` joins `{Member}` at its current canvas position at the front of `{GroupId}`'s internal draw order and recomputes `size`", () => {
        const snap = runAll(
          [
            "shape A is square with length 40, border 0 weight, position at (100, 100)",
            "shape B is square with length 40, border 0 weight, position at (200, 100)",
            "group G of A",
            "add B to G",
          ].join("\n"),
        );
        const g = getNode(snap, "G");
        assertNear(g.size.width, 140);
        assertNear(g.size.height, 40);
        assert.ok((getNode(snap, "B").zIndex ?? 0) > (getNode(snap, "A").zIndex ?? 0));
      });

      it("[TC-07.2-03] [Valid] `remove {Member} from {GroupId}` detaches `{Member}` back into the top-level viewport at its current rendered canvas position and orientation", () => {
        const snap = runAll(
          [
            "shape Cabin is square with position at (50, 40)",
            "shape Trailer is square with position at (10, 60)",
            "group Car of Cabin, Trailer",
            "move Car 120 right in 500 milliseconds",
            "remove Trailer from Car",
            "move Car 80 right in 500 milliseconds",
          ].join("\n"),
        );
        assertNear(getNode(snap, "Trailer").position?.horizontal ?? 0, 130);
        assertNear(getNode(snap, "Cabin").position?.horizontal ?? 0, 250);
      });

      it("[TC-07.2-04] [RuntimeError] halts with an explicit runtime error when `remove` targets an element not currently inside `{GroupId}`", () => {
        const err = runAll("shape A is square\nshape B is square\ngroup G of A\nremove B from G");
        assert.equal(err.state, "error");
        assert.equal(err.error?.code, "E_RUN_MISSING_REMOVE");
      });

      it("[TC-07.2-05] [Valid] hides a `group` completely (including outer container `border`, `background`, and `contains` caption) with `size = { width: 0, height: 0 }` whenever it has zero visible members (all removed or all `none position`), and displays it again when a visible member is `add`ed", () => {
        const engine = makeEngine(
          [
            "shape A is square with length 40, border 0 weight, position at (100, 100)",
            'group G of A with border "#94a3b8" color and 2 weight, background "#111827" color',
            'G contains "Group Label"',
            "remove A from G",
            "wait 100 milliseconds",
            "add A to G",
          ].join("\n"),
        );
        engine.play();
        const emptySnap = engine.tick(50);
        const gEmpty = getNode(emptySnap, "G");
        assert.equal(gEmpty.visible, false);
        assert.equal(gEmpty.bounds, null);
        assert.deepEqual(gEmpty.size, { width: 0, height: 0 });

        const restored = engine.tick(100);
        assert.equal(restored.state, "completed");
        assert.equal(getNode(restored, "G").visible, true);
        assertNear(getNode(restored, "G").size.width, 42);
      });

      it("[TC-07.2-06] [RuntimeError] enforces the single-parent rule by halting with a runtime error when adding a shape/group that already belongs to another `group` (or creating a group cycle)", () => {
        const dupParent = runAll("shape A is square\ngroup G1 of A\ngroup G2 of A");
        assert.equal(dupParent.state, "error");
        assert.equal(dupParent.error?.code, "E_RUN_GROUP_MEMBERSHIP");

        const cycle = runAll("shape A is square\ngroup G of A\nadd G to G");
        assert.equal(cycle.state, "error");
        assert.equal(cycle.error?.code, "E_RUN_GROUP_MEMBERSHIP");
      });

      it("[TC-07.2-07] [Valid] supports nested groups (`group Wheels of W1, W2` inside `group Car of Cabin, Wheels`) propagating transforms recursively", () => {
        const snap = runAll(
          [
            "shape W1 is circle with position at (100, 100)",
            "shape W2 is circle with position at (180, 100)",
            "group Wheels of W1, W2",
            "shape Cabin is square with position at (140, 60)",
            "group Car of Cabin, Wheels",
            "move Car 50 right and 20 down in 0 seconds",
          ].join("\n"),
        );
        assert.deepEqual(getNode(snap, "W1").position, { horizontal: 150, vertical: 120 });
        assert.deepEqual(getNode(snap, "W2").position, { horizontal: 230, vertical: 120 });
        assert.deepEqual(getNode(snap, "Cabin").position, { horizontal: 190, vertical: 80 });
      });

      it("[TC-07.2-08] [RuntimeError] rejects non-visual scalar/collection members (`number`, `string`, `set`) in `group ... of` or `add ... to {Group}` and rejects any implicit `group` type conversion", () => {
        const scalarMember = runAll("number N is 10\ngroup G of N");
        assert.equal(scalarMember.state, "error");

        const castGroup = runAll("shape A is square\ngroup G of A\nnumber X is operation of $G + 1");
        assert.equal(castGroup.state, "error");
        assert.equal(castGroup.error?.code, "E_RUN_TYPE_CONVERSION");
      });
    });

    describe("Rules 7.2.3–7.2.4: No-jump initial group `position`, combined wrapping-box `size`, and container-only styling (no inheritance)", () => {
      it("[TC-07.2-09] [Valid] sets a newly declared `group`'s initial `position` to its combined wrapping-box `anchor` (default `center`) so member shapes do not jump on creation", () => {
        const snap = runAll(
          [
            "shape A is square with length 40, border 0 weight, position at (100, 100)",
            "shape B is square with length 40, border 0 weight, position at (200, 100)",
            "group G of A, B",
          ].join("\n"),
        );
        assert.deepEqual(getNode(snap, "G").position, { horizontal: 150, vertical: 100 });
        assert.deepEqual(getNode(snap, "A").position, { horizontal: 100, vertical: 100 });
        assert.deepEqual(getNode(snap, "B").position, { horizontal: 200, vertical: 100 });
      });

      it("[TC-07.2-10] [Valid] computes read-only `size width` and `size height` across the outermost rendered pixels of the container box and all visible members", () => {
        const snap = runAll(
          [
            "shape A is square with length 40, border 0 weight, position at (100, 100)",
            "shape B is square with length 40, border 0 weight, position at (200, 140)",
            'group G of A, B with border "#94a3b8" color and 4 weight',
          ].join("\n"),
        );
        // Members span x:[80..220] (140), y:[80..160] (80); +4 border weight -> 144 x 84
        assertNear(getNode(snap, "G").size.width, 144);
        assertNear(getNode(snap, "G").size.height, 84);
      });

      it("[TC-07.2-11] [Valid] translates all members together preserving relative offsets on `{Group} have position at ...` (including `current`), and hides container + all members on `{Group} have none position`", () => {
        const moved = runAll(
          [
            "shape A is square with length 40, border 0 weight, position at (100, 100)",
            "shape B is square with length 40, border 0 weight, position at (200, 100)",
            "group G of A, B",
            "G have position at (current, 200)",
          ].join("\n"),
        );
        assert.deepEqual(getNode(moved, "A").position, { horizontal: 100, vertical: 200 });
        assert.deepEqual(getNode(moved, "B").position, { horizontal: 200, vertical: 200 });

        const hidden = runAll(
          ["shape A is square", "group G of A", "G have none position"].join("\n"),
        );
        assert.equal(getNode(hidden, "G").visible, false);
        assert.equal(getNode(hidden, "A").visible, false);
      });

      it("[TC-07.2-12] [Valid] initializes new `group` container with `none border` (`weight 0`) and `none background`, and applies group `border`, `background`, `text`, `contains`, and `recolor` strictly to the outer container box without overriding member styles", () => {
        const bare = runAll('shape A is square with background "#ff0000" color\ngroup G of A');
        assert.equal(getNode(bare, "G").borderColor, null);
        assert.equal(getNode(bare, "G").borderWeight, 0);
        assert.equal(getNode(bare, "G").backgroundColor, null);

        const styled = runAll(
          [
            'shape A is square with background "#ff0000" color',
            'group G of A with border "#94a3b8" color and 2 weight, background "#111827" color',
            'G contains "Frame"',
            'recolor G background "#22c55e" in 0 seconds',
          ].join("\n"),
        );
        assert.equal(getNode(styled, "G").backgroundColor, "#22c55e");
        assert.equal(getNode(styled, "G").text, "Frame");
        assert.equal(getNode(styled, "A").backgroundColor, "#ff0000");
      });
    });

    describe("Rules 7.2.5–7.2.6: Rigid group `move`/`rotate`/`resize` around `anchor` (or `pivot at`), concurrent member `async` motion, and atomic layer slots", () => {
      it("[TC-07.2-13] [Valid] `move {Group}` translates container and all members in lockstep (including `move ... to` and `move ... along`)", () => {
        const snap = runAll(
          [
            "shape A is square with length 40, border 0 weight, position at (100, 100)",
            "shape B is square with length 40, border 0 weight, position at (200, 100)",
            "group G of A, B",
            "move G to (300, 200) in 0 seconds",
          ].join("\n"),
        );
        assertNear(getNode(snap, "G").position?.horizontal ?? 0, 300);
        assertNear(getNode(snap, "A").position?.horizontal ?? 0, 250);
        assertNear(getNode(snap, "B").position?.horizontal ?? 0, 350);
      });

      it("[TC-07.2-14] [Valid] `rotate {Group}` rotates the entire arrangement rigidly around the group's `anchor`, updating member canvas positions, member orientations, and wrapping-box `size`", () => {
        const snap = runAll(
          [
            "shape Left is square with length 20, border 0 weight, position at (100, 100)",
            "shape Right is square with length 20, border 0 weight, position at (200, 100)",
            "group Car of Left, Right",
            "rotate Car 90deg right in 0 seconds",
          ].join("\n"),
        );
        assertNear(getNode(snap, "Left").position?.horizontal ?? 0, 150);
        assertNear(getNode(snap, "Left").position?.vertical ?? 0, 50);
        assertNear(getNode(snap, "Right").position?.horizontal ?? 0, 150);
        assertNear(getNode(snap, "Right").position?.vertical ?? 0, 150);
        assertNear(getNode(snap, "Left").orientationDeg, 90);
        assertNear(getNode(snap, "Car").size.width, 20);
        assertNear(getNode(snap, "Car").size.height, 120);
      });

      it("[TC-07.2-15] [Valid] `resize {Group} size [width | height]` scales container, member dimensions, and relative member offsets around group `anchor` or `with pivot at {pivot}` without shearing rotated groups", () => {
        const snap = runAll(
          [
            "shape Left is square with length 20, border 0 weight, position at (100, 100)",
            "shape Right is square with length 20, border 0 weight, position at (200, 100)",
            "group Car of Left, Right",
            "resize Car size 2 in 0 seconds",
          ].join("\n"),
        );
        assertNear(getNode(snap, "Left").position?.horizontal ?? 0, 50);
        assertNear(getNode(snap, "Right").position?.horizontal ?? 0, 250);
        assertNear(getNode(snap, "Left").size.width, 40);
        assertNear(getNode(snap, "Car").size.width, 240);
      });

      it("[TC-07.2-16] [Valid] composes `async` group motion (`async move Car 180 right`) cleanly with simultaneous `async` member motion (`async rotate WheelLeft 360deg right`)", () => {
        const snap = runAll(
          [
            "shape Cabin is square with position at (100, 100)",
            "shape WheelLeft is circle with position at (100, 140)",
            "group Car of Cabin, WheelLeft",
            "async move Car 180 right in 1 seconds",
            "async rotate WheelLeft 360deg right in 1 seconds",
            "wait async",
          ].join("\n"),
        );
        assertNear(getNode(snap, "Cabin").position?.horizontal ?? 0, 280);
        assertNear(getNode(snap, "WheelLeft").position?.horizontal ?? 0, 280);
        assertNear(getNode(snap, "WheelLeft").orientationDeg, 360);
      });

      it("[TC-07.2-17] [Valid] treats a `group` as one atomic layer slot in the viewport (`Car goes back from Tree` moves container + all members without outside interleaving) while stacking members internally in declaration/`add` order", () => {
        const snap = runAll(
          [
            "shape Tree is square",
            "shape Cabin is square",
            "shape Wheel is circle",
            "group Car of Cabin, Wheel",
            "Car goes back from Tree",
          ].join("\n"),
        );
        const zTree = getNode(snap, "Tree").zIndex ?? -1;
        const zCar = getNode(snap, "Car").zIndex ?? -1;
        const zCabin = getNode(snap, "Cabin").zIndex ?? -1;
        const zWheel = getNode(snap, "Wheel").zIndex ?? -1;
        assert.ok(zCar < zTree && zCabin < zTree && zWheel < zTree && zCabin < zWheel);
      });

      it("[TC-07.2-18] [Valid] reorders two sibling members inside the same group locally via `goes` (`Cabin goes front from WheelLeft`) without detaching them from the group", () => {
        const snap = runAll(
          ["shape A is square", "shape B is circle", "group G of A, B", "A goes front from B"].join("\n"),
        );
        assert.ok((getNode(snap, "A").zIndex ?? 0) > (getNode(snap, "B").zIndex ?? 0));
      });

      it("[TC-07.2-19] [RuntimeError] halts with an explicit runtime error when comparing or reordering a grouped child directly against an outside element (`WheelLeft goes front from Tree` while inside `Car`)", () => {
        const err = runAll(
          ["shape WheelLeft is circle", "shape Tree is square", "group Car of WheelLeft", "WheelLeft goes front from Tree"].join(
            "\n",
          ),
        );
        assert.equal(err.state, "error");
        assert.equal(err.error?.code, "E_RUN_GROUP_MEMBERSHIP");
      });
    });
  });
});
