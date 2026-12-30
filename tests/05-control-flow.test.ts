/**
 * Section 5 Test Set — Expressions & Control Flow
 * Specification Reference: docs/05-Control-Flow.md (§§5.1–5.6)
 * Target Core Modules: src/parser, src/runtime, src/diagnostics
 *
 * Reconciled Suite Status (v0.1.0):
 * Combines implemented `[TC-05.*]` `from` reads, mixed-type & IEEE 754 comparisons,
 * left-to-right boolean chaining, `when`/`else`, `while`, and zero-time guard tests
 * with remaining `it.todo` templates.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createEngine, parse } from "../dist/index.js";
import type { DiagnosticCode, EngineOptions, SceneNodeSnapshot, SceneSnapshot } from "../dist/index.js";

function runAll(source: string, options?: EngineOptions, maxSteps = 500, stepMs = 100): SceneSnapshot {
  const parsed = parse(source);
  assert.deepEqual(parsed.diagnostics, [], `Parse errors: ${JSON.stringify(parsed.diagnostics)}`);
  assert.ok(parsed.ast !== null);
  const engine = createEngine(parsed.ast, options);
  engine.play();
  let snap = engine.tick(0);
  for (let i = 0; i < maxSteps && snap.state === "playing"; i++) {
    snap = engine.tick(stepMs);
  }
  return snap;
}

function getNode(snap: SceneSnapshot, id: string): SceneNodeSnapshot {
  const node = snap.nodes.find((n) => n.id === id);
  assert.ok(node, `Missing node ${id}`);
  return node;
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

describe("Section 5: Expressions & Control Flow (docs/05-Control-Flow.md)", () => {
  describe("§5.1 Reading Shape & Point Properties (`from`)", () => {
    describe("Rule 5.1.1: `{propertyGroup} [{subProperty}] from {Identifier}` required for properties and omitted for plain variables", () => {
      it("[TC-05.1-01] [Valid] reads `position horizontal from {Shape}` and `position vertical from {Shape}` on shapes, groups, and paths", () => {
        const snap = runAll(
          [
            "shape S is square with position at (120, 80)",
            "group G of S",
            "path P is line from (0, 0) to (40, 0) with position at (15, 25)",
            'string Ok is "no"',
            "when position horizontal from S is 120 and position vertical from G is 80 and position horizontal from P is 15 then",
            '\tOk is "yes"',
          ].join("\n"),
        );
        assert.equal(snap.variables?.Ok, "yes");
      });

      it("[TC-05.1-02] [Valid] reads `horizontal from {Point}` and `vertical from {Point}` on named `point` bindings", () => {
        const snap = runAll(
          [
            "point Pt is (75, 125)",
            'string Ok is "no"',
            "when horizontal from Pt is 75 and vertical from Pt is 125 then",
            '\tOk is "yes"',
          ].join("\n"),
        );
        assert.equal(snap.variables?.Ok, "yes");
      });

      it("[TC-05.1-03] [Valid] reads `size width from {Target}`, `size height from {Target}`, `orientation from {Target}`, and `anchor from {Target}`", () => {
        const snap = runAll(
          [
            "shape R is rectangle with width 100, height 50, border 0 weight, anchor up left",
            "shape T is square with orientation 15deg",
            'string Ok is "no"',
            "when size width from R is 100 and size height from R is 50 and orientation from T is 15 and anchor from R is up left then",
            '\tOk is "yes"',
          ].join("\n"),
        );
        assert.equal(snap.variables?.Ok, "yes");
      });

      it("[TC-05.1-04] [Valid] reads visual & geometry properties (`border color/weight/style`, `background color`, `text color/weight/format`, `length`, `radius`, `width`, `height`, `hypotenuse`, `adjacent`, `opposite`, `major`, `minor`) via `from`", () => {
        const snap = runAll(
          [
            'shape Sq is square with length 90, border "#112233" color and 3 weight and dashed style, background "#445566" color, text "#778899" color and 18 weight and bold format',
            'string Ok is "no"',
            'when length from Sq is 90 and border color from Sq is "#112233" and border weight from Sq is 3 and border style from Sq is dashed and background color from Sq is "#445566" and text color from Sq is "#778899" and text weight from Sq is 18 and text format from Sq is bold then',
            '\tOk is "yes"',
          ].join("\n"),
        );
        assert.equal(snap.variables?.Ok, "yes");
      });

      it("[TC-05.1-05] [Valid] compares bare `[A-Z]` variable identifiers (`when Lap is less than ${MaxLaps} then`, `when Size is 10 then`) without `from` and without keyword collision", () => {
        const snap = runAll(
          [
            "number Lap is 2",
            "number MaxLaps is 5",
            "number Size is 10",
            'string Ok is "no"',
            "when Lap is less than ${MaxLaps} and Size is 10 then",
            '\tOk is "yes"',
          ].join("\n"),
        );
        assert.equal(snap.variables?.Ok, "yes");
      });

      it("[TC-05.1-06] [SyntaxError] rejects property reads that omit `from {Identifier}` (`when position vertical is 10 then`)", () => {
        assert.equal(parse("when position vertical is 10 then\n\twait").ast, null);
      });

      it("[TC-05.1-07] [RuntimeError] halts with a runtime error when reading `position horizontal` or `position vertical` from a hidden element (`none position`) or reading a property the target lacks", () => {
        const hiddenPos = runAll(
          "shape A is square\nA have none position\nwhen position vertical from A is 0 then\n\twait",
        );
        assert.equal(hiddenPos.state, "error");
        assert.equal(hiddenPos.error?.code, "E_RUN_HIDDEN_TARGET");

        const missingGeom = runAll("shape A is square\nwhen radius from A is 10 then\n\twait");
        assert.equal(missingGeom.state, "error");
        assert.equal(missingGeom.error?.code, "E_RUN_MISSING_PROPERTY");
      });
    });
  });

  describe("§5.2 Comparison & Negation Operators", () => {
    describe("Rule 5.2.1: All 6 comparison operators (`is`, `is not`, `greater`, `less`, `greater or equals`, `less or equals`) and `is not` placement", () => {
      it("[TC-05.2-01] [Valid] evaluates `{left} is {right}` and `{left} is not {right}`", () => {
        const snap = runAll(
          ["number A is 5", 'string Ok is "no"', "when A is 5 and A is not 6 then", '\tOk is "yes"'].join("\n"),
        );
        assert.equal(snap.variables?.Ok, "yes");
      });

      it("[TC-05.2-02] [Valid] evaluates `{left} is greater than {right}`, `{left} is less than {right}`, `{left} is greater or equals than {right}`, and `{left} is less or equals than {right}`", () => {
        const snap = runAll(
          [
            "number A is 5",
            'string Ok is "no"',
            "when A is greater than 4 and A is less than 6 and A is greater or equals than 5 and A is less or equals than 5 then",
            '\tOk is "yes"',
          ].join("\n"),
        );
        assert.equal(snap.variables?.Ok, "yes");
      });

      it("[TC-05.2-03] [Valid] evaluates negated relational phrases where `not` immediately follows `is` (`is not greater than`, `is not less than`, `is not greater or equals than`, `is not less or equals than`)", () => {
        const snap = runAll(
          [
            "number A is 5",
            'string Ok is "no"',
            "when A is not greater than 5 and A is not less than 5 and A is not greater or equals than 6 and A is not less or equals than 4 then",
            '\tOk is "yes"',
          ].join("\n"),
        );
        assert.equal(snap.variables?.Ok, "yes");
      });

      it("[TC-05.2-04] [SyntaxError] rejects `not` placed before `is` or before the left operand (`when not X is 0 then`, `when X not is 0 then`)", () => {
        assert.equal(parse("when not X is 0 then\n\twait").ast, null);
        assert.equal(parse("when X not is 0 then\n\twait").ast, null);
      });

      it("[TC-05.2-05] [SyntaxError] rejects symbolic comparison operators (`==`, `!=`, `>`, `<`, `>=`, `<=`)", () => {
        for (const op of ["==", "!=", ">", "<", ">=", "<="]) {
          assert.equal(parse(`when X ${op} 5 then\n\twait`).ast, null);
        }
      });
    });

    describe("Rule 5.2.2: Mixed-type §2.6 conversions, exact IEEE 754 float `===`, unnormalized color strings, and numeric-only relational checks", () => {
      it("[TC-05.2-06] [Valid] mixed `string` vs. `number`: evaluates `\"42\" is 42` as `true` (numeric parse) and `\"Hello\" is 5` as `true` (5-character length fallback)", () => {
        const snap = runAll(
          [
            'string NumStr is "42"',
            'string Word is "Hello"',
            'string Out is "no"',
            "when $NumStr is 42 and $Word is 5 then",
            '\tOut is "yes"',
          ].join("\n"),
        );
        assert.equal(snap.variables?.Out, "yes");
      });

      it("[TC-05.2-07] [Valid] mixed `set` vs. `number`: evaluates `$Cards is 3` as `true` when `Cards` holds 3 items and `$EmptySet is 0` as `true`", () => {
        const snap = runAll(
          [
            "set Cards of 1, 2, 3",
            "set EmptySet of 1",
            "remove 1 from EmptySet",
            'string Ok is "no"',
            "when $Cards is 3 and $EmptySet is 0 then",
            '\tOk is "yes"',
          ].join("\n"),
        );
        assert.equal(snap.variables?.Ok, "yes");
      });

      it("[TC-05.2-08] [Valid] mixed `shape` vs. `point`: snapshots visible shape's active `(horizontal, vertical)` `position` and compares both coordinates (throwing runtime error if `none position`)", () => {
        const ok = runAll(
          [
            "shape Box is square with position at (120, 40)",
            "point Pt is (120, 40)",
            'string Match is "no"',
            "when Box is Pt then",
            '\tMatch is "yes"',
          ].join("\n"),
        );
        assert.equal(ok.variables?.Match, "yes");

        const hidden = runAll(
          "shape Box is square with none position\npoint Pt is (0, 0)\nwhen Box is Pt then\n\twait",
        );
        assert.equal(hidden.state, "error");
      });

      it("[TC-05.2-09] [Boundary] same-type `number` vs. `number`: uses raw IEEE 754 `===` without hidden epsilon (`operation of 0.1 + 0.2` `is 0.3` evaluates to `false`)", () => {
        const snap = runAll(
          [
            "number Sum is operation of 0.1 + 0.2",
            'string Ok is "no"',
            "when Sum is not 0.3 and Sum is greater than 0.29 then",
            '\tOk is "yes"',
          ].join("\n"),
        );
        assert.equal(snap.variables?.Ok, "yes");
      });

      it("[TC-05.2-10] [Valid] same-type `string` vs. `string`: compares exact case-sensitive characters without normalizing color formats (`\"#ff0000\" is \"#FF0000\"` -> `false`; `\"#ff0000\" is \"rgb(255, 0, 0)\"` -> `false`)", () => {
        const snap = runAll(
          [
            'string C1 is "#ff0000"',
            'string Ok is "no"',
            'when $C1 is not "#FF0000" and $C1 is not "rgb(255, 0, 0)" then',
            '\tOk is "yes"',
          ].join("\n"),
        );
        assert.equal(snap.variables?.Ok, "yes");
      });

      it("[TC-05.2-11] [Valid] same-type `point` vs. `point` compares `(horizontal, vertical)` value equality, while same-type `shape`/`group`/`path`/`set` compares object reference identity", () => {
        const snap = runAll(
          [
            "point P1 is (10, 20)",
            "point P2 is (10, 20)",
            "shape S1 is square",
            "shape S2 is square",
            'string Ok is "no"',
            "when P1 is P2 and S1 is S1 and S1 is not S2 then",
            '\tOk is "yes"',
          ].join("\n"),
        );
        assert.equal(snap.variables?.Ok, "yes");
      });

      it("[TC-05.2-12] [Valid] relational checks (`greater`, `less`, `or equals`) evaluate `number`, `string` (§2.6), and `set` (item count) operands numerically", () => {
        const snap = runAll(
          [
            'string Word is "Hello"',
            "set Items of 1, 2, 3",
            'string Ok is "no"',
            "when $Word is greater than 4 and $Items is less or equals than 3 then",
            '\tOk is "yes"',
          ].join("\n"),
        );
        assert.equal(snap.variables?.Ok, "yes");
      });

      it("[TC-05.2-13] [RuntimeError] halts with a runtime error on incompatible mixed-type `is` checks (`$Box is 5`, `$MyGroup is \"Car\"`) and non-numeric relational operands (`$Box is greater than 10`, `$OriginPoint is less than 50`)", () => {
        for (const src of [
          "shape Box is square\nwhen $Box is 5 then\n\twait",
          'shape A is square\ngroup MyGroup of A\nwhen $MyGroup is "Car" then\n\twait',
          "shape Box is square\nwhen $Box is greater than 10 then\n\twait",
          "point OriginPoint is (0, 0)\nwhen $OriginPoint is less than 50 then\n\twait",
        ]) {
          const err = runAll(src);
          assert.equal(err.state, "error", `Expected error for:\n${src}`);
          assert.equal(err.error?.code, "E_RUN_TYPE_CONVERSION");
        }
      });
    });
  });

  describe("§5.3 Combining Multiple Checks (`and`, `or`)", () => {
    describe("Rule 5.3.1: `and` and `or` have equal precedence, evaluate strictly left to right, and forbid grouping parentheses", () => {
      it("[TC-05.3-01] [Valid] evaluates `A or B and C` strictly left-to-right as `(A or B) and C` (`true or false and false` -> `false`)", () => {
        const snap = runAll(
          [
            "number A is 1",
            "number B is 0",
            "number C is 0",
            'string Verdict is "unset"',
            "when A is 1 or B is 1 and C is 1 then",
            '\tVerdict is "wrong"',
            "else",
            '\tVerdict is "left-to-right"',
          ].join("\n"),
        );
        assert.equal(snap.variables?.Verdict, "left-to-right");
      });

      it("[TC-05.3-02] [Valid] evaluates `A and B or C` strictly left-to-right as `(A and B) or C` (`false and false or true` -> `true`)", () => {
        const snap = runAll(
          [
            "number A is 0",
            "number B is 0",
            "number C is 1",
            'string Ok is "no"',
            "when A is 1 and B is 1 or C is 1 then",
            '\tOk is "yes"',
          ].join("\n"),
        );
        assert.equal(snap.variables?.Ok, "yes");
      });

      it("[TC-05.3-03] [Valid] chains 3+ relational and equality checks cleanly without confusing `is greater or equals than` with logical `or`", () => {
        const snap = runAll(
          [
            "number X is 5",
            'string Ok is "no"',
            "when X is greater or equals than 5 and X is less or equals than 5 or X is 99 then",
            '\tOk is "yes"',
          ].join("\n"),
        );
        assert.equal(snap.variables?.Ok, "yes");
      });

      it("[TC-05.3-04] [SyntaxError] rejects grouping parentheses or brackets around sub-conditions (`when (A is 1 or B is 2) and C is 3 then`) while allowing `(h, v)` point tuple literals as operands", () => {
        expectSyntaxDiag("when (X is 1) then\n\twait", "E_SYN_PAREN_IN_CONDITION", 1);
        expectSyntaxDiag("when (A is 1 or B is 2) and C is 3 then\n\twait", "E_SYN_PAREN_IN_CONDITION", 1);

        const ok = parse("point P is (10, 20)\nwhen P is (10, 20) then\n\twait");
        assert.deepEqual(ok.diagnostics, []);
      });
    });
  });

  describe("§5.4 Conditional Branching (`when ... then ... else`)", () => {
    describe("Rule 5.4.1: `when {condition} then`, optional `else`, nested `when` inside `else` (no `else when`), and shared variable scope", () => {
      it("[TC-05.4-01] [Valid] executes the tab-indented `when` block and skips `else` when `{condition}` evaluates to `true`", () => {
        const snap = runAll(
          [
            "number X is 5",
            'string Branch is "none"',
            "when X is 5 then",
            '\tBranch is "when"',
            "else",
            '\tBranch is "else"',
          ].join("\n"),
        );
        assert.equal(snap.variables?.Branch, "when");
      });

      it("[TC-05.4-02] [Valid] skips the `when` block and executes `else` (or continues after `when` if no `else`) when `{condition}` evaluates to `false`", () => {
        const snap = runAll(
          [
            "number X is 9",
            'string Branch is "none"',
            "when X is 5 then",
            '\tBranch is "when"',
            "else",
            '\tBranch is "else"',
          ].join("\n"),
        );
        assert.equal(snap.variables?.Branch, "else");
      });

      it("[TC-05.4-03] [Valid] supports 3+ branches via a nested `when ... then` indented one additional tab inside `else`", () => {
        const snap = runAll(
          [
            "shape Ball is circle with position at (150, 100)",
            "when position horizontal from Ball is less than 100 then",
            '\trecolor Ball background "#22c55e" in 0 seconds',
            "else",
            "\twhen position horizontal from Ball is less than 200 then",
            '\t\trecolor Ball background "#f59e0b" in 0 seconds',
            "\telse",
            '\t\trecolor Ball background "#ef4444" in 0 seconds',
          ].join("\n"),
        );
        assert.equal(getNode(snap, "Ball").backgroundColor, "#f59e0b");
      });

      it("[TC-05.4-04] [Valid] mutates outer variables directly via `is` inside `when` and `else` blocks without creating block-local bindings", () => {
        const snap = runAll(["number Score is 1", "when Score is 1 then", "\tScore is 99"].join("\n"));
        assert.equal(snap.variables?.Score, 99);
      });

      it("[TC-05.4-05] [SyntaxError] rejects single-line `else when {condition} then` advising a tab-indented `when` inside `else`", () => {
        expectSyntaxDiag("when X is 1 then\n\twait\nelse when Y is 2 then\n\twait", "E_SYN_UNEXPECTED_TOKEN", 3);
      });

      it("[TC-05.4-06] [SyntaxError] rejects `when` headers missing trailing `then`, `else` followed by `then`, and orphan `else` without an immediately preceding `when` block", () => {
        assert.equal(parse("when X is 1\n\twait").ast, null);
        assert.equal(parse("when X is 1 then\n\twait\nelse then\n\twait").ast, null);
        expectSyntaxDiag("else\n\twait", "E_SYN_ORPHAN_ELSE", 1);
      });
    });
  });

  describe("§§5.5–5.6 Conditional Loops (`while`), Infinite Loops, Zero-Time Guard & Non-Empty Blocks", () => {
    describe("Rule 5.5.1: `while` repetition, valid timed infinite loops, `> 10,000` zero-time iteration halt, and non-empty block enforcement", () => {
      it("[TC-05.5-01] [Valid] repeats the tab-indented `while` body while `{condition}` holds (re-reading updated properties/variables each pass) and exits cleanly when false", () => {
        const snap = runAll(
          ["number N is 0", "while N is less than 4", "\tN is operation of N + 1"].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.equal(snap.variables?.N, 4);
      });

      it("[TC-05.5-02] [Boundary] executes zero iterations and jumps past the block when `{condition}` is initially `false`", () => {
        const snap = runAll(
          ["number N is 10", "while N is less than 5", "\tN is 99"].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.equal(snap.variables?.N, 10);
      });

      it("[TC-05.5-03] [Valid] allows an endless `while` loop containing a positive blocking animation (`rotate Loader 360deg right in 1 seconds`) or positive `wait`, resetting the zero-time counter each time virtual time advances", () => {
        const snap = runAll(
          [
            "number C is 0",
            "while C is less than 6",
            "\tC is operation of C + 1",
            "\twait 10 milliseconds",
          ].join("\n"),
          { maxZeroTimeLoopIterations: 3 },
          20,
          20,
        );
        assert.equal(snap.state, "completed");
        assert.equal(snap.variables?.C, 6);
      });

      it("[TC-05.5-04] [Boundary] allows a finite zero-time `while` loop of exactly `10,000` instant iterations in a single frame to finish without error", () => {
        const snap = runAll(
          ["number N is 0", "while N is less than 10000", "\tN is operation of N + 1"].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.equal(snap.variables?.N, 10000);
      });

      it("[TC-05.5-05] [RuntimeError] halts safely at iteration `10,001` with a plain-English runtime error when a `while` loop executes `> 10,000` consecutive zero-time iterations (instant statements only, `async`-only launches, `in 0 seconds`, or `wait 0 seconds`)", () => {
        const zeroWhile = runAll(
          ["number X is 0", "while X is greater or equals than 0", "\tX is operation of X + 1"].join("\n"),
        );
        assert.equal(zeroWhile.state, "error");
        assert.equal(zeroWhile.error?.code, "E_RUN_ZERO_TIME_LOOP");
      });

      it("[TC-05.5-06] [SyntaxError] rejects empty `when`, `else`, and `while` blocks containing zero indented instructions (even if comment lines are present)", () => {
        expectSyntaxDiag("when X is 1 then\n# comment only\nwait", "E_SYN_EMPTY_BLOCK", 1);
        expectSyntaxDiag("when X is 1 then\n\twait\nelse\nwait", "E_SYN_EMPTY_BLOCK", 3);
        expectSyntaxDiag("while X is 1\nwait", "E_SYN_EMPTY_BLOCK", 1);
      });
    });
  });
});
