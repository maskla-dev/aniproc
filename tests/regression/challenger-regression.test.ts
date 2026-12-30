/**
 * Classified Regression Suite — Symmetrical Group Scaling & Frame-Step Invariance
 * Target Core Modules: src/runtime/scene.ts, src/runtime/scheduler.ts
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createEngine, parse } from "../../dist/index.js";
import type { AniprocEngine, SceneNodeSnapshot, SceneSnapshot } from "../../dist/index.js";

function makeEngine(source: string): AniprocEngine {
  const parsed = parse(source);
  assert.deepEqual(
    parsed.diagnostics,
    [],
    `Parse errors: ${JSON.stringify(parsed.diagnostics)}`,
  );
  assert.ok(parsed.ast !== null);
  return createEngine(parsed.ast);
}

function runTicks(source: string, dtMs: number, count: number): SceneSnapshot {
  const engine = makeEngine(source);
  engine.play();
  let snap = engine.getSnapshot ? engine.getSnapshot() : engine.tick(0);
  for (let i = 0; i < count; i++) {
    snap = engine.tick(dtMs);
  }
  return snap;
}

function getNode(snap: SceneSnapshot, id: string): SceneNodeSnapshot {
  const node = snap.nodes.find((n) => n.id === id);
  assert.ok(node, `Missing node ${id}`);
  return node;
}

function assertNear(actual: number, expected: number, eps = 1e-4): void {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `Expected ${actual} ≈ ${expected} (diff=${Math.abs(actual - expected)})`,
  );
}

describe("Regression — Symmetrical Group Resize & Frame-Step Invariance", () => {
  it("1A: resize Group size height replicates sy onto symmetrical square and circle members", () => {
    const sqSnap = runTicks(
      [
        'shape S is square with length 40, border "#000000" color and 0 weight',
        "group G of S",
        "resize G size height 2 in 0 seconds",
      ].join("\n"),
      0,
      1,
    );
    assert.equal(sqSnap.state, "completed");
    const sqG = getNode(sqSnap, "G");
    const sqS = getNode(sqSnap, "S");
    assertNear(sqG.size.width, 80);
    assertNear(sqG.size.height, 80);
    assertNear(sqS.size.width, 80);
    assertNear(sqS.size.height, 80);

    const cirSnap = runTicks(
      [
        'shape C is circle with radius 20, border "#000000" color and 0 weight',
        "group GC of C",
        "resize GC size height 1.5 in 0 seconds",
      ].join("\n"),
      0,
      1,
    );
    assert.equal(cirSnap.state, "completed");
    const cirG = getNode(cirSnap, "GC");
    const cirC = getNode(cirSnap, "C");
    assertNear(cirG.size.width, 60);
    assertNear(cirG.size.height, 60);
    assertNear(cirC.size.height, 60);
  });

  it("1B: resize Group(square) size height to TallTarget succeeds and matches target height", () => {
    const snap = runTicks(
      [
        'shape S is square with length 40, border "#000000" color and 0 weight',
        "group G of S",
        'shape Tall is rectangle with width 40, height 120, border "#000000" color and 0 weight',
        "resize G size height to Tall in 0 seconds",
      ].join("\n"),
      0,
      1,
    );
    assert.equal(snap.state, "completed");
    assert.equal(snap.error, null);
    assertNear(getNode(snap, "G").size.height, 120);
    assertNear(getNode(snap, "S").size.height, 120);
  });

  it("2A: rotate Group with anchor up left is frame-step invariant (tick(1)x1000 vs tick(1000) vs 0s)", () => {
    const src = [
      'shape B is rectangle with width 100, height 40, position at (200, 200), border "#000000" color and 0 weight',
      "group G of B",
      "G have anchor up left",
      "rotate G 90deg right in 1 seconds",
    ].join("\n");

    const fine = runTicks(src, 1, 1000);
    const coarse = runTicks(src, 1000, 1);
    const instant = runTicks(src.replace("in 1 seconds", "in 0 seconds"), 0, 1);

    assert.equal(fine.state, "completed");
    assert.equal(coarse.state, "completed");
    assert.equal(instant.state, "completed");

    const bFine = getNode(fine, "B");
    const bCoarse = getNode(coarse, "B");
    const bInstant = getNode(instant, "B");

    assertNear(bFine.position?.horizontal ?? 0, bCoarse.position?.horizontal ?? 0);
    assertNear(bFine.position?.vertical ?? 0, bCoarse.position?.vertical ?? 0);
    assertNear(bFine.position?.horizontal ?? 0, bInstant.position?.horizontal ?? 0);
    assertNear(bFine.position?.vertical ?? 0, bInstant.position?.vertical ?? 0);
    assertNear(bFine.orientationDeg, 90);
  });

  it("2B: rotate Path with anchor up left is frame-step invariant (tick(1)x1000 vs tick(1000) vs 0s)", () => {
    const src = [
      'path P with position at (100, 100), anchor up left, border "#000000" color and 0 weight',
      "\tstart at (0, 0)",
      "\tline to (100, 0)",
      "\tline to (100, 40)",
      "rotate P 90deg right in 1 seconds",
    ].join("\n");

    const fine = runTicks(src, 1, 1000);
    const coarse = runTicks(src, 1000, 1);
    const instant = runTicks(src.replace("in 1 seconds", "in 0 seconds"), 0, 1);

    assert.equal(fine.state, "completed");
    assert.equal(coarse.state, "completed");
    assert.equal(instant.state, "completed");

    const pFine = getNode(fine, "P");
    const pCoarse = getNode(coarse, "P");
    const pInstant = getNode(instant, "P");

    assertNear(pFine.position?.horizontal ?? 0, pCoarse.position?.horizontal ?? 0);
    assertNear(pFine.position?.vertical ?? 0, pCoarse.position?.vertical ?? 0);
    assertNear(pFine.position?.horizontal ?? 0, pInstant.position?.horizontal ?? 0);
    assertNear(pFine.position?.vertical ?? 0, pInstant.position?.vertical ?? 0);
    assertNear(pFine.orientationDeg, 90);
  });

  it("2C: resize Group with border and anchor up left is frame-step invariant (tick(1)x1000 vs tick(1000))", () => {
    const src = [
      'shape B is rectangle with width 100, height 40, position at (200, 200), border "#000000" color and 10 weight',
      'group G of B with border "#ff0000" color and 10 weight',
      "G have anchor up left",
      "resize G size 2 in 1 seconds",
    ].join("\n");

    const fine = runTicks(src, 1, 1000);
    const coarse = runTicks(src, 1000, 1);

    assert.equal(fine.state, "completed");
    assert.equal(coarse.state, "completed");

    const bFine = getNode(fine, "B");
    const bCoarse = getNode(coarse, "B");

    assertNear(bFine.position?.horizontal ?? 0, bCoarse.position?.horizontal ?? 0);
    assertNear(bFine.position?.vertical ?? 0, bCoarse.position?.vertical ?? 0);
    assertNear(bFine.size.width, bCoarse.size.width);
    assertNear(bFine.size.height, bCoarse.size.height);
  });

  it("concurrent async move + async rotate on Group with anchor up left is frame-step invariant", () => {
    const src = [
      'shape B is rectangle with width 100, height 40, position at (200, 200), border "#000000" color and 0 weight',
      "group G of B",
      "G have anchor up left",
      "async move G 120 right and 60 down in 1 seconds",
      "async rotate G 90deg right in 1 seconds",
      "wait async",
    ].join("\n");

    const fine = runTicks(src, 1, 1000);
    const coarse = runTicks(src, 1000, 1);

    assert.equal(fine.state, "completed");
    assert.equal(coarse.state, "completed");

    const bFine = getNode(fine, "B");
    const bCoarse = getNode(coarse, "B");
    const gFine = getNode(fine, "G");
    const gCoarse = getNode(coarse, "G");

    assertNear(bFine.position?.horizontal ?? 0, 250);
    assertNear(bFine.position?.vertical ?? 0, 290);
    assertNear(bFine.position?.horizontal ?? 0, bCoarse.position?.horizontal ?? 0);
    assertNear(bFine.position?.vertical ?? 0, bCoarse.position?.vertical ?? 0);
    assertNear(gFine.orientationDeg, 90);
    assertNear(gCoarse.orientationDeg, 90);
  });
});
