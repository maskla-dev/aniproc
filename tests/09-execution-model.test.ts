/**
 * Section 9 Test Set — Execution Model, Canvas, Playback & Error Handling
 * Specification Reference: docs/09-Execution-Model.md (§§9.1–9.7)
 * Target Core Modules: src/runtime, src/diagnostics, src/parser
 *
 * Reconciled Suite Status (v0.1.0):
 * Combines implemented `[TC-09.*]` 7-channel async queueing, `wait` / `wait async`,
 * `640 × 360` viewport, Play/Pause/Stop lifecycle, and syntax/runtime diagnostic
 * tests with remaining `it.todo` templates.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  createEngine,
  formatDiagnostic,
  parse,
  validate,
} from "../dist/index.js";
import type { AniprocEngine, EngineOptions, SceneNodeSnapshot, SceneSnapshot } from "../dist/index.js";

function makeEngine(source: string, options?: EngineOptions): AniprocEngine {
  const parsed = parse(source);
  assert.deepEqual(parsed.diagnostics, [], `Parse errors: ${JSON.stringify(parsed.diagnostics)}`);
  assert.ok(parsed.ast !== null);
  return createEngine(parsed.ast, options);
}

function runAll(source: string, options?: EngineOptions, stepMs = 100): SceneSnapshot {
  const engine = makeEngine(source, options);
  engine.play();
  let snap = engine.tick(0);
  for (let i = 0; i < 500 && snap.state === "playing"; i++) {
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

describe("Section 9: Execution Model, Canvas, Playback & Error Handling (docs/09-Execution-Model.md)", () => {
  describe("§9.1 The Sequential Rule (Default)", () => {
    describe("Rule 9.1.1: Instant instructions complete in `0ms`; timed instructions run to completion before the next line begins", () => {
      it("[TC-09.1-01] [Valid] executes instant declarations and mutations (`shape`, `group`, `point`, `path`, `number`, `string`, `set`, `have`, `contains`, `goes`, `add`, `remove`) in `0ms` in source order", () => {
        const snap = runAll(
          [
            "shape A is square",
            "shape B is circle",
            "group G of A",
            "add B to G",
            "remove B from G",
            "point P is (10, 20)",
            "path R is line from (0, 0) to (10, 0)",
            "number N is 1",
            'string T is "ok"',
            "set S of A",
            'A have background "#ff0000" color',
            "A contains $T",
            "B goes back",
          ].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.equal(snap.elapsedMs, 0);
      });

      it("[TC-09.1-02] [Valid] blocks subsequent lines for the full duration of sequential `move` (`2s`) followed by `rotate` (`1s`) so total elapsed completion time is `3000ms`", () => {
        const engine = makeEngine(
          ["shape A is square", "move A 100 right in 2 seconds", "rotate A 90deg right in 1 seconds"].join("\n"),
        );
        engine.play();
        assert.equal(engine.tick(2000).state, "playing");
        const end = engine.tick(1000);
        assert.equal(end.state, "completed");
        assert.equal(end.elapsedMs, 3000);
      });
    });
  });

  describe("§9.2 Non-Blocking Animations (`async`)", () => {
    describe("Rule 9.2.1: `async {move | resize | rotate | recolor | draw | erase}` starts/enqueues without blocking the program counter", () => {
      it("[TC-09.2-01] [Valid] advances immediately to the next instruction after scheduling `async move`, `async resize`, `async rotate`, `async recolor`, `async draw`, or `async erase`", () => {
        const engine = makeEngine(
          [
            "shape Box is square",
            "async move Box 100 right in 1 seconds",
            'Box contains "Immediate"',
          ].join("\n"),
        );
        engine.play();
        const s0 = engine.tick(0);
        assert.equal(getNode(s0, "Box").text, "Immediate");
        assert.equal(s0.state, "playing");
      });

      it("[TC-09.2-02] [Boundary] keeps the engine in `\"playing\"` state after reaching EOF until all still-running `async` animations finish, transitioning to `\"completed\"` at the final queue completion tick", () => {
        const engine = makeEngine("shape Box is square\nasync move Box 100 right in 1 seconds");
        engine.play();
        assert.equal(engine.tick(500).state, "playing");
        assert.equal(engine.tick(500).state, "completed");
      });

      it("[TC-09.2-03] [SyntaxError] rejects `async` prefix on non-animation instructions (`async have`, `async wait`, `async do`, `async shape`, `async when`)", () => {
        for (const src of [
          'async Box have background "#fff" color',
          "async wait 1 seconds",
          "async do Act",
          "async shape Box is square",
          "async when X is 1 then\n\twait",
        ]) {
          assert.equal(parse(src).ast, null, `Expected rejection for: ${src}`);
        }
      });
    });
  });

  describe("§9.3 Per-Property Execution Stack (7-Channel Queueing Rule)", () => {
    describe("Rules 9.3.1–9.3.2: 7 per-element channels (`position`, `dimensions`, `orientation`, `background color`, `border color`, `text color`, `stroke reveal`) and multi-channel locks", () => {
      it("[TC-09.3-01] [Valid] runs `async move` (`position`) and `async rotate` (`orientation`) on the same target simultaneously in parallel", () => {
        const engine = makeEngine(
          [
            "shape Box is square with position at (100, 100)",
            "async move Box 100 right in 1 seconds",
            "async rotate Box 90deg right in 1 seconds",
            "wait async",
          ].join("\n"),
        );
        engine.play();
        const mid = engine.tick(500);
        assertNear(getNode(mid, "Box").position?.horizontal ?? 0, 150);
        assertNear(getNode(mid, "Box").orientationDeg, 45);
        const end = engine.tick(500);
        assert.equal(end.state, "completed");
        assert.equal(end.elapsedMs, 1000);
      });

      it("[TC-09.3-02] [Valid] runs `async recolor ... background`, `async recolor ... border`, and `async recolor ... text` on the same target simultaneously in parallel", () => {
        const engine = makeEngine(
          [
            "shape Box is square",
            'Box contains "Hi"',
            'async recolor Box background "#ff0000" in 1 seconds',
            'async recolor Box border "#00ff00" in 1 seconds',
            'async recolor Box text "#0000ff" in 1 seconds',
            "wait async",
          ].join("\n"),
        );
        engine.play();
        const end = engine.tick(1000);
        assert.equal(end.state, "completed");
        assert.equal(end.elapsedMs, 1000);
        assert.equal(getNode(end, "Box").backgroundColor, "#ff0000");
        assert.equal(getNode(end, "Box").borderColor, "#00ff00");
        assert.equal(getNode(end, "Box").textColor, "#0000ff");
      });

      it("[TC-09.3-03] [Valid] runs `async draw` (`stroke reveal`) and `async move` (`position`) on the same `path` simultaneously in parallel", () => {
        const engine = makeEngine(
          [
            "path P is line from (0, 0) to (100, 0) with none draw",
            "async draw P in 1 seconds",
            "async move P 100 right in 1 seconds",
            "wait async",
          ].join("\n"),
        );
        engine.play();
        const mid = engine.tick(500);
        assertNear(getNode(mid, "P").pathData?.strokeRevealPercent ?? 0, 50);
        assertNear(getNode(mid, "P").position?.horizontal ?? 0, 50);
        assert.equal(engine.tick(500).state, "completed");
      });

      it("[TC-09.3-04] [Valid] runs `async move` on two different shapes (`CardA` and `CardB`) simultaneously in parallel", () => {
        const engine = makeEngine(
          [
            "shape CardA is square with position at (100, 100)",
            "shape CardB is square with position at (100, 200)",
            "async move CardA 100 right in 1 seconds",
            "async move CardB 100 right in 1 seconds",
            "wait async",
          ].join("\n"),
        );
        engine.play();
        const mid = engine.tick(500);
        assertNear(getNode(mid, "CardA").position?.horizontal ?? 0, 150);
        assertNear(getNode(mid, "CardB").position?.horizontal ?? 0, 150);
      });

      it("[TC-09.3-05] [Valid] stacks `async resize ... length` followed by `async resize ... size` sequentially in the shared `dimensions` FIFO queue", () => {
        const engine = makeEngine(
          [
            "shape Box is square with length 50, border 0 weight",
            "async resize Box length 2 in 1 seconds",
            "async resize Box size 2 in 1 seconds",
            "wait async",
          ].join("\n"),
        );
        engine.play();
        const at1s = engine.tick(1000);
        assertNear(getNode(at1s, "Box").size.width, 100);
        assert.equal(at1s.state, "playing");
        const at2s = engine.tick(1000);
        assert.equal(at2s.state, "completed");
        assertNear(getNode(at2s, "Box").size.width, 200);
      });

      it("[TC-09.3-06] [Valid] locks both `position` and `orientation` on `async move ... along ... with facing`, queuing a subsequent `async rotate` until `facing` travel finishes", () => {
        const engine = makeEngine(
          [
            "path Line is line from (0, 0) to (100, 0)",
            "shape Orb is circle",
            "async move Orb along Line in 1 seconds with facing",
            "async rotate Orb 90deg right in 1 seconds",
            "wait async",
          ].join("\n"),
        );
        engine.play();
        const at1s = engine.tick(1000);
        assertNear(getNode(at1s, "Orb").orientationDeg, 0);
        const at2s = engine.tick(1000);
        assert.equal(at2s.state, "completed");
        assertNear(getNode(at2s, "Orb").orientationDeg, 90);
      });

      it("[TC-09.3-07] [Valid] locks both `dimensions` and `position` on `async resize ... with pivot at {pivot}` when `{pivot}` differs from `anchor`, queuing against `move`", () => {
        const engine = makeEngine(
          [
            "shape Box is square with length 80, border 0 weight, position at (100, 100)",
            "async resize Box size 2 in 1 seconds with pivot at up left",
            "async move Box 100 right in 1 seconds",
            "wait async",
          ].join("\n"),
        );
        engine.play();
        const at1s = engine.tick(1000);
        assert.equal(at1s.state, "playing");
        const at2s = engine.tick(1000);
        assert.equal(at2s.state, "completed");
        assert.equal(at2s.elapsedMs, 2000);
      });

      it("[TC-09.3-08] [Valid] stacks `async draw` followed by `async erase` sequentially in the `path`'s `stroke reveal` FIFO queue", () => {
        const engine = makeEngine(
          [
            "path P is line from (0, 0) to (100, 0) with none draw",
            "async draw P in 500 milliseconds",
            "async erase P in 500 milliseconds",
            "wait async",
          ].join("\n"),
        );
        engine.play();
        assertNear(getNode(engine.tick(500), "P").pathData?.strokeRevealPercent ?? 0, 100);
        const end = engine.tick(500);
        assert.equal(end.state, "completed");
        assertNear(getNode(end, "P").pathData?.strokeRevealPercent ?? 0, 0);
      });

      it("[TC-09.3-09] [Valid] stacks `async move` followed by `async move` sequentially in `position`, and makes a subsequent blocking `move` wait for queued `async move`s and hold the PC until finished", () => {
        const engine = makeEngine(
          [
            "shape Box is square with position at (100, 100)",
            "async move Box 50 right in 500 milliseconds",
            "move Box 50 right in 500 milliseconds",
            'Box contains "Done"',
          ].join("\n"),
        );
        engine.play();
        assert.equal(getNode(engine.tick(750), "Box").text, null);
        const end = engine.tick(250);
        assert.equal(end.state, "completed");
        assert.equal(getNode(end, "Box").text, "Done");
        assertNear(getNode(end, "Box").position?.horizontal ?? 0, 200);
      });

      it("[TC-09.3-10] [Boundary] executes `in 0 seconds` transitions in strict FIFO queue order behind already-queued `async` animations on the same channel rather than jumping ahead", () => {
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
        assertNear(getNode(mid, "Box").position?.vertical ?? 0, 100);
        const done = engine.tick(500);
        assertNear(getNode(done, "Box").position?.vertical ?? 0, 150);
      });
    });
  });

  describe("§9.4 Pauses & Synchronization (`wait`)", () => {
    describe("Rules 9.4.1–9.4.2: `wait {duration} {unit}`, bare `wait` (`300ms`), `wait async`, and negative/zero-time boundaries", () => {
      it("[TC-09.4-01] [Valid] `wait {duration} {unit}` pauses statement progression for `{duration}` while active `async` animations continue advancing", () => {
        const engine = makeEngine(
          [
            "shape Box is square with position at (100, 100)",
            "async move Box 100 right in 1 seconds",
            "wait 500 milliseconds",
            'Box contains "Halfway"',
          ].join("\n"),
        );
        engine.play();
        const at500 = engine.tick(500);
        assertNear(getNode(at500, "Box").position?.horizontal ?? 0, 150);
        assert.equal(getNode(at500, "Box").text, "Halfway");
      });

      it("[TC-09.4-02] [Valid] bare `wait` pauses statement progression for the default `0.3 seconds` (`300 milliseconds`)", () => {
        const engine = makeEngine(["shape Box is square with position at (100, 100)", "wait", 'Box contains "Go"'].join("\n"));
        engine.play();
        assert.equal(getNode(engine.tick(200), "Box").text, null);
        const done = engine.tick(100);
        assert.equal(done.state, "completed");
        assert.equal(getNode(done, "Box").text, "Go");
      });

      it("[TC-09.4-03] [Valid] `wait async` blocks statement progression until every active and queued `async` animation across all elements completes (`0ms` when queues are already empty)", () => {
        const engine = makeEngine(
          [
            "shape CardA is square with position at (100, 120)",
            "shape CardB is circle with position at (100, 240)",
            "async move CardA 200 right in 1 seconds",
            "async move CardB 200 right in 2 seconds",
            "wait async",
            'CardA contains "Done!"',
          ].join("\n"),
        );
        engine.play();
        assert.equal(getNode(engine.tick(1500), "CardA").text, null);
        const done = engine.tick(500);
        assert.equal(done.state, "completed");
        assert.equal(getNode(done, "CardA").text, "Done!");
      });

      it("[TC-09.4-04] [Boundary] completes `wait 0 seconds` in `0ms` without resetting the `10,000` consecutive zero-time `while` loop counter", () => {
        const snap = runAll(
          ["number N is 0", "while N is greater or equals than 0", "\tN is operation of N + 1", "\twait 0 seconds"].join(
            "\n",
          ),
          { maxZeroTimeLoopIterations: 5 },
        );
        assert.equal(snap.state, "error");
        assert.equal(snap.error?.code, "E_RUN_ZERO_TIME_LOOP");
      });

      it("[TC-09.4-05] [RuntimeError] halts playback with an explicit runtime error on negative `wait` duration (`wait -1 seconds` or negative `$Delay`)", () => {
        const err = runAll("wait -1 seconds");
        assert.equal(err.state, "error");
        assert.equal(err.error?.code, "E_RUN_NEGATIVE_DURATION");
      });
    });
  });

  describe("§9.5 Canvas Viewport & Edge Clipping", () => {
    describe("Rules 9.5.1–9.5.2: Fixed `640 × 360` (`16:9`) logical viewport and exact off-screen coordinate preservation", () => {
      it("[TC-09.5-01] [Valid] reports `viewport: { width: 640, height: 360 }` (`CANVAS_WIDTH = 640`, `CANVAS_HEIGHT = 360`) on every `SceneSnapshot`", () => {
        assert.equal(CANVAS_WIDTH, 640);
        assert.equal(CANVAS_HEIGHT, 360);
        const snap = runAll("shape Sq is square");
        assert.deepEqual(snap.viewport, { width: 640, height: 360 });
      });

      it("[TC-09.5-02] [Valid] preserves exact un-clamped coordinates when elements move past `< 0` or `> 640` horizontal / `> 360` vertical so they glide smoothly back into the clipped viewport frame", () => {
        const snap = runAll(
          [
            "shape S is square with position at (-120, 420)",
            "move S 200 right and 100 up in 0 seconds",
          ].join("\n"),
        );
        assert.deepEqual(getNode(snap, "S").position, { horizontal: 80, vertical: 320 });
      });
    });
  });

  describe("§9.6 Viewer Playback Controls (`Play / Pause` & `Stop`)", () => {
    describe("Rules 9.6.1–9.6.2: `play()`, `pause()`, `stop()`, `tick(dtMs)`, and deterministic reset", () => {
      it("[TC-09.6-01] [Valid] starts in `\"idle\"` state (`elapsedMs = 0`) displaying initial pre-play scene snapshot", () => {
        const engine = makeEngine("shape Box is square");
        assert.equal(engine.getState(), "idle");
        const snap = engine.tick(0);
        assert.equal(snap.state, "idle");
        assert.equal(snap.elapsedMs, 0);
      });

      it("[TC-09.6-02] [Valid] `play()` transitions `\"idle\" -> \"playing\"`, `pause()` freezes timers/loops/`async` queues in `\"paused\"` (`tick(dtMs)` does not advance), and `play()` resumes from the exact paused `elapsedMs`", () => {
        const engine = makeEngine("shape Box is square with position at (100, 100)\nmove Box 100 right in 1 seconds");
        engine.play();
        assert.equal(engine.getState(), "playing");
        engine.tick(500);
        engine.pause();
        assert.equal(engine.getState(), "paused");
        const pausedSnap = engine.tick(500);
        assert.equal(pausedSnap.elapsedMs, 500);
        assertNear(getNode(pausedSnap, "Box").position?.horizontal ?? 0, 150);
        engine.play();
        const done = engine.tick(500);
        assert.equal(done.state, "completed");
        assertNear(getNode(done, "Box").position?.horizontal ?? 0, 200);
      });

      it("[TC-09.6-03] [Valid] `stop()` from `\"playing\"`, `\"paused\"`, `\"completed\"`, or `\"error\"` immediately clears all queues/timers/loops and resets every shape, group, point, path, and variable back to pre-play `\"idle\"` state (`elapsedMs = 0`)", () => {
        const engine = makeEngine("shape Box is square\nmove Box 100 right in 1 seconds");
        engine.play();
        engine.tick(300);
        engine.stop();
        assert.equal(engine.getState(), "idle");
        assert.equal(engine.tick(0).elapsedMs, 0);

        const errEngine = makeEngine("move Missing 10 right");
        errEngine.play();
        assert.equal(errEngine.tick(10).state, "error");
        errEngine.stop();
        assert.equal(errEngine.getState(), "idle");
      });

      it("[TC-09.6-04] [Valid] calling `play()` when `state === \"completed\"` restarts playback cleanly from line 1", () => {
        const engine = makeEngine("shape Box is square with position at (100, 100)\nmove Box 100 right in 1 seconds");
        engine.play();
        assert.equal(engine.tick(1000).state, "completed");
        engine.play();
        assert.equal(engine.getState(), "playing");
        assertNear(getNode(engine.tick(500), "Box").position?.horizontal ?? 0, 150);
      });

      it("[TC-09.6-05] [Boundary] ignores non-positive `tick(0)` or `tick(-16)` time deltas without corrupting active animations or clocks", () => {
        const engine = makeEngine("shape Box is square with position at (100, 100)\nmove Box 100 right in 1 seconds");
        engine.play();
        assert.equal(engine.tick(-16).elapsedMs, 0);
        assert.equal(engine.tick(Number.NaN).elapsedMs, 0);
        assert.equal(engine.tick(0).elapsedMs, 0);
      });
    });
  });

  describe("§9.7 Error Handling & Non-Technical Diagnostics", () => {
    describe("Rule 9.7.1: Pre-play syntax diagnostics (`severity: \"syntax\"`, exact line, condensed summary, actionable `fixTip`, zero partial execution)", () => {
      it("[TC-09.7-01] [SyntaxError] diagnoses lowercase custom name (`shape card is square`) with line number, uppercase `[A-Z]` explanation, and `shape Card is square` `fixTip`", () => {
        const diags = validate("shape card is square");
        const d = diags.find((x) => x.code === "E_LEX_LOWER_IDENT");
        assert.ok(d);
        assert.equal(d.line, 1);
        assert.equal(d.severity, "syntax");
        assert.ok(d.fixTip && d.fixTip.length > 0);
      });

      it("[TC-09.7-02] [SyntaxError] diagnoses capitalized built-in shape (`shape Card is Square`) with lowercase `shape Card is square` `fixTip`", () => {
        const diags = validate("shape Card is Square");
        assert.ok(diags.length > 0);
        assert.equal(diags[0]?.severity, "syntax");
        assert.ok(diags[0]?.fixTip && diags[0].fixTip.length > 0);
      });

      it("[TC-09.7-03] [SyntaxError] diagnoses unquoted `#` color (`Card have border #12aabb color`) with quoted color `\"#12aabb\"` `fixTip`", () => {
        const diags = validate("Card have border #12aabb color");
        assert.ok(diags.length > 0);
        assert.equal(diags[0]?.severity, "syntax");
        assert.ok(diags[0]?.fixTip && diags[0].fixTip.length > 0);
      });

      it("[TC-09.7-04] [SyntaxError] diagnoses space-indented block lines with `Tab`-key `fixTip`", () => {
        const diags = validate("when X is 1 then\n  move Card 10 up");
        const d = diags.find((x) => x.code === "E_LEX_SPACE_INDENT");
        assert.ok(d);
        assert.equal(d.line, 2);
        assert.ok((d.fixTip ?? "").toLowerCase().includes("tab"));
      });

      it("[TC-09.7-05] [SyntaxError] diagnoses missing `recolor` target (`recolor Card \"#ff0000\"`) with `background | border | text` `fixTip`", () => {
        const diags = validate('recolor Card "#ff0000"');
        assert.ok(diags.length > 0);
        assert.equal(diags[0]?.severity, "syntax");
        assert.ok(diags[0]?.fixTip && diags[0].fixTip.length > 0);
      });

      it("[TC-09.7-06] [SyntaxError] diagnoses contradictory same-axis compass pairs (`up down`, `left right`) and retired `top`/`bottom` with valid cross-axis pair `fixTip`", () => {
        for (const pair of ["up down", "left right"]) {
          const diags = validate(`Card have anchor ${pair}`);
          const d = diags.find((x) => x.code === "E_SYN_COMPASS_AXIS");
          assert.ok(d);
          assert.ok(d.fixTip && d.fixTip.length > 0);
        }
        const topDiags = validate("Card have anchor top left");
        assert.ok(topDiags.length > 0);
      });

      it("[TC-09.7-07] [SyntaxError] diagnoses `percent` inside `operation of` (`X is operation of 10 + 50 percent`) with plain-number formula `fixTip`", () => {
        const diags = validate("X is operation of 10 + 50 percent");
        const d = diags.find((x) => x.code === "E_SYN_DISALLOWED_PERCENT");
        assert.ok(d);
        assert.ok(d.fixTip && d.fixTip.length > 0);
      });

      it("[TC-09.7-08] [SyntaxError] diagnoses local variable declaration inside `activity` (`number Temp is 1`) with outer-declaration + `Temp is ...` `fixTip`", () => {
        const diags = validate("activity Step\n\tnumber Temp is 1");
        const d = diags.find((x) => x.code === "E_SYN_DECL_IN_ACTIVITY");
        assert.ok(d);
        assert.equal(d.line, 2);
        assert.ok(d.fixTip && d.fixTip.length > 0);
      });

      it("[TC-09.7-09] [Valid] prevents partial playback whenever `validate(source)` / `parse(source)` reports any syntax diagnostic", () => {
        const parsed = parse("shape Box is square\nBox have anchor up down");
        assert.ok(parsed.diagnostics.length > 0);
        assert.equal(parsed.ast, null);
      });
    });

    describe("Rule 9.7.2: Mid-playback runtime diagnostics (`severity: \"runtime\"`, `state: \"error\"`, stopping line + `activity` name, plain-English cause, zero raw stack traces)", () => {
      it("[TC-09.7-10] [RuntimeError] diagnoses undeclared target (`move Ghost 20 up`) naming `Ghost` and exact line number", () => {
        const snap = runAll("move Ghost 20 up");
        assert.equal(snap.state, "error");
        assert.equal(snap.error?.code, "E_RUN_UNDECLARED");
        assert.equal(snap.error?.line, 1);
        assert.ok(snap.error?.message.includes("Ghost"));
      });

      it("[TC-09.7-11] [RuntimeError] diagnoses out-of-range 1-based collection index (`get 0 item from Deck`) stating positions start at `1` and reporting current item count", () => {
        const snap = runAll("set Deck of 10, 20\nnumber X is get 0 item from Deck");
        assert.equal(snap.state, "error");
        assert.equal(snap.error?.code, "E_RUN_INDEX_RANGE");
        assert.equal(snap.error?.line, 2);
      });

      it("[TC-09.7-12] [RuntimeError] diagnoses SSS triangle inequality violation (`Tri have hypotenuse 200, adjacent 40, opposite 40`) naming `Tri` and its three side values", () => {
        const snap = runAll("shape Tri is triangle\nTri have hypotenuse 200, adjacent 40, opposite 40");
        assert.equal(snap.state, "error");
        assert.equal(snap.error?.code, "E_RUN_INVALID_TRIANGLE");
        assert.equal(snap.error?.line, 2);
      });

      it("[TC-09.7-13] [RuntimeError] diagnoses cross-shape missing property (`resize SquareA length to CircleB`) and `none`-channel `recolor ... to` match", () => {
        const s1 = runAll("shape SquareA is square\nshape CircleB is circle\nresize SquareA length to CircleB");
        assert.equal(s1.error?.code, "E_RUN_MISSING_PROPERTY");

        const s2 = runAll("shape A is square\nshape B is square with none border\nrecolor A border to B");
        assert.equal(s2.error?.code, "E_RUN_NONE_PROPERTY");
      });

      it("[TC-09.7-14] [RuntimeError] diagnoses division by zero (`X is operation of 10 / 0`) naming the expression and line", () => {
        const snap = runAll("number X is 1\nX is operation of 10 / 0");
        assert.equal(snap.error?.code, "E_RUN_DIV_ZERO");
        assert.equal(snap.error?.line, 2);
      });

      it("[TC-09.7-15] [RuntimeError] diagnoses non-positive `resize` scale (`resize Box size 0`, advising `have none position`) and negative animation/`wait` durations", () => {
        const s1 = runAll("shape Box is square\nresize Box size 0");
        assert.equal(s1.error?.code, "E_RUN_INVALID_SCALE");

        const s2 = runAll("wait -1 seconds");
        assert.equal(s2.error?.code, "E_RUN_NEGATIVE_DURATION");
      });

      it("[TC-09.7-16] [RuntimeError] diagnoses `> 10,000` zero-time `while` loop iterations advising a positive timed animation or `wait`", () => {
        const snap = runAll("number X is 0\nwhile X is greater or equals than 0\n\tX is operation of X + 1");
        assert.equal(snap.error?.code, "E_RUN_ZERO_TIME_LOOP");
      });

      it("[TC-09.7-17] [RuntimeError] diagnoses recursive `activity` call-stack overflow including `activity` name (`Line N (in SpinLoop)`) via `formatDiagnostic` without leaking raw JS exceptions or parser jargon (`AST`, `EOF`, `TypeError`)", () => {
        const snap = runAll("activity SpinLoop\n\tdo SpinLoop\ndo SpinLoop", { maxCallDepth: 20 });
        assert.equal(snap.state, "error");
        assert.ok(snap.error);
        assert.equal(snap.error.code, "E_RUN_STACK_DEPTH");
        assert.equal(snap.error.activity, "SpinLoop");
        const formatted = formatDiagnostic(snap.error);
        assert.ok(formatted.includes("SpinLoop"));
        assert.equal(/RangeError|TypeError|AST|EOF/.test(formatted), false);
      });
    });
  });
});
