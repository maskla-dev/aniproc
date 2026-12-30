/**
 * Classified Integration Suite — End-to-End Documentation & README Conformance Examples
 * Specification Reference: README.md & docs/01-Lexical-Structure.md through docs/09-Execution-Model.md
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createEngine, parse, validate } from "../../dist/index.js";
import type { SceneNodeSnapshot, SceneSnapshot } from "../../dist/index.js";

function runExample(source: string, stepMs = 100): {
  initial: SceneSnapshot;
  snapshots: SceneSnapshot[];
  final: SceneSnapshot;
} {
  const diags = validate(source);
  assert.deepEqual(diags, [], `Validation errors: ${JSON.stringify(diags)}`);
  const parsed = parse(source);
  assert.ok(parsed.ast !== null);

  const engine = createEngine(parsed.ast);
  const initial = engine.tick(0);
  engine.play();

  const snapshots: SceneSnapshot[] = [];
  let snap = engine.tick(0);
  snapshots.push(snap);

  for (let i = 0; i < 400 && snap.state === "playing"; i++) {
    snap = engine.tick(stepMs);
    snapshots.push(snap);
  }
  assert.equal(snap.state, "completed", `Expected completed state, got ${snap.state}: ${JSON.stringify(snap.error)}`);
  assert.equal(snap.error, null);
  return { initial, snapshots, final: snap };
}

function getNode(snap: SceneSnapshot, id: string): SceneNodeSnapshot {
  const node = snap.nodes.find((n) => n.id === id);
  assert.ok(node, `Missing node ${id}`);
  return node;
}

function assertNear(actual: number, expected: number, eps = 1e-3): void {
  assert.ok(Math.abs(actual - expected) <= eps, `Expected ${actual} ≈ ${expected}`);
}

describe("Integration — End-to-End Conformance Examples (README.md & docs/01-09)", () => {
  it("runs Sun and Planet orbital pass with mid-script `goes back from` layering", () => {
    const source = [
      'shape Sun is circle with background "#ffcc00" color, position at (140, 100)',
      'shape Planet is circle with background "#38bdf8" color, position at (60, 100)',
      "move Planet 160 right in 2 seconds with ease-in-out",
      "Planet goes back from Sun",
      "move Planet 160 left in 2 seconds with ease-in-out",
    ].join("\n");

    const { snapshots, final } = runExample(source, 500);
    const mid = snapshots.find((s) => s.elapsedMs === 1000);
    assert.ok(mid);
    assert.ok((getNode(mid, "Planet").zIndex ?? 0) > (getNode(mid, "Sun").zIndex ?? 0));

    assert.equal(final.elapsedMs, 4000);
    assertNear(getNode(final, "Planet").position?.horizontal ?? 0, 60);
    assert.ok((getNode(final, "Planet").zIndex ?? 0) < (getNode(final, "Sun").zIndex ?? 0));
  });

  it("runs Car group attach/detach (Trailer) with dynamic membership", () => {
    const source = [
      'shape Cabin is square with background "#3b82f6" color, position at (50, 40)',
      'shape WheelLeft is circle with background "#111827" color, position at (45, 80)',
      'shape WheelRight is circle with background "#111827" color, position at (85, 80)',
      'shape Trailer is square with background "#64748b" color, position at (10, 60)',
      "group Car of Cabin, WheelLeft, WheelRight",
      "add Trailer to Car",
      "move Car 120 right in 2 seconds",
      "remove Trailer from Car",
      "move Car 80 right in 1 seconds",
    ].join("\n");

    const { final } = runExample(source, 500);
    assert.equal(final.elapsedMs, 3000);
    assertNear(getNode(final, "Trailer").position?.horizontal ?? 0, 130);
    assertNear(getNode(final, "Cabin").position?.horizontal ?? 0, 250);
    assertNear(getNode(final, "WheelLeft").position?.horizontal ?? 0, 245);
    assertNear(getNode(final, "WheelRight").position?.horizontal ?? 0, 285);
  });

  it("runs Cards set + while ... in iteration", () => {
    const source = [
      "shape Card1 is square with position at (50, 50)",
      "shape Card2 is square with position at (100, 50)",
      "shape Card3 is square with position at (150, 50)",
      "shape DeckSpot is circle with position at (400, 200)",
      "set Cards of Card1, Card2, Card3",
      "while Card in Cards",
      "\tmove $Card to DeckSpot in 200 milliseconds with ease",
    ].join("\n");

    const { final } = runExample(source, 100);
    assert.equal(final.elapsedMs, 600);
    for (const id of ["Card1", "Card2", "Card3"]) {
      assertNear(getNode(final, id).position?.horizontal ?? 0, 400);
      assertNear(getNode(final, id).position?.vertical ?? 0, 200);
    }
  });

  it("runs Trail closed Bézier path with ArchPeak and Orb move ... along with facing", () => {
    const source = [
      "point ArchPeak is (160, 20)",
      "ArchPeak is (current, 15)",
      'path Trail with position at (40, 40), border "#2ec111" color and 2 weight and dashed style',
      "\tstart at (0, 80)",
      "\tline to (100, 80)",
      "\tcurve to (200, 20) via ArchPeak",
      "\tclose",
      'shape Orb is circle with background "#38bdf8" color',
      "move Orb along Trail in 4 seconds with ease-in-out and facing",
    ].join("\n");

    const { final } = runExample(source, 200);
    assert.equal(final.elapsedMs, 4000);
    const orb = getNode(final, "Orb");
    assertNear(orb.position?.horizontal ?? 0, 40);
    assertNear(orb.position?.vertical ?? 0, 120);
    const trail = getNode(final, "Trail");
    assert.equal(trail.pathData?.closed, true);
    assert.equal(trail.borderStyle, "dashed");
  });

  it("runs Spinner async parallel motion + wait async + final caption", () => {
    const source = [
      "shape CardA is square with position at (100, 120)",
      "shape CardB is circle with position at (100, 240)",
      "async move CardA 200 right in 1 seconds with ease-out",
      "async rotate CardA 180deg right in 1 seconds",
      "async move CardB 200 right in 2.5 seconds with ease-out",
      "wait async",
      "wait 1 seconds",
      'CardA contains "Done!"',
    ].join("\n");

    const { snapshots, final } = runExample(source, 250);
    const at2500 = snapshots.find((s) => s.elapsedMs === 2500);
    assert.ok(at2500);
    assert.equal(getNode(at2500, "CardA").text, null);

    assert.equal(final.elapsedMs, 3500);
    assertNear(getNode(final, "CardA").position?.horizontal ?? 0, 300);
    assertNear(getNode(final, "CardA").orientationDeg, 180);
    assertNear(getNode(final, "CardB").position?.horizontal ?? 0, 300);
    assert.equal(getNode(final, "CardA").text, "Done!");
  });

  it("runs AlignShapes activity, math helpers, concatenate, and conditional branching", () => {
    const source = [
      "activity AlignShapes with MovingShape, AnchorShape",
      "\tmove $MovingShape to $AnchorShape in 500 milliseconds with ease-out",
      'string Prefix is "Stage"',
      'string CurrentStage is "Intro"',
      'string BannerTitle is concatenate $Prefix, $CurrentStage with ": "',
      "number Wave is sin of 30deg",
      "number OffsetY is operation of Wave * 80",
      "shape BoxA is square with position at (50, $OffsetY)",
      "shape BoxB is square with position at center",
      "BoxB contains $BannerTitle",
      "when position vertical from BoxA is less than 100 then",
      "\tdo AlignShapes with BoxA, BoxB",
    ].join("\n");

    const { final } = runExample(source, 100);
    assert.equal(final.elapsedMs, 500);
    assertNear(getNode(final, "BoxA").position?.horizontal ?? 0, 320);
    assertNear(getNode(final, "BoxA").position?.vertical ?? 0, 180);
    assert.equal(getNode(final, "BoxB").text, "Stage: Intro");
  });
});
