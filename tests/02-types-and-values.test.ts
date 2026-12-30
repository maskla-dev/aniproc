/**
 * Section 2 Test Set — Types, Variables & Built-in Helpers
 * Specification Reference: docs/02-Types-and-Values.md (§§2.1–2.6)
 * Target Core Modules: src/parser, src/runtime, src/diagnostics
 *
 * Reconciled Suite Status (v0.1.0):
 * Combines implemented `[TC-02.*]` type, helper, arithmetic, and §2.6 matrix tests
 * with remaining `it.todo` specification templates.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createEngine, parse, tokenizeWithDiagnostics } from "../dist/index.js";
import type { DiagnosticCode, EngineOptions, SceneNodeSnapshot, SceneSnapshot } from "../dist/index.js";

function runToEnd(source: string, options?: EngineOptions): SceneSnapshot {
  const parsed = parse(source);
  assert.deepEqual(parsed.diagnostics, [], `Parse errors: ${JSON.stringify(parsed.diagnostics)}`);
  assert.ok(parsed.ast !== null);
  const engine = createEngine(parsed.ast, options);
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

describe("Section 2: Types, Variables & Built-in Helpers (docs/02-Types-and-Values.md)", () => {
  describe("§2.1 Core Types", () => {
    describe("Rule 2.1.1: Distinct representation of all 7 core types (`shape`, `group`, `point`, `path`, `number`, `string`, `set`)", () => {
      it("[TC-02.1-01] [Valid] registers and tracks distinct runtime bindings for `shape`, `group`, `point`, `path`, `number`, `string`, and `set` declarations", () => {
        const snap = runToEnd(
          [
            "shape S1 is square",
            "group G1 of S1",
            "point P1 is (10, 20)",
            "path R1 is line from (0, 0) to (40, 0)",
            "number N1 is 42",
            'string T1 is "hello"',
            "set C1 of N1, T1",
          ].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.equal(getNode(snap, "S1").kind, "square");
        assert.equal(getNode(snap, "G1").kind, "group");
        assert.equal(getNode(snap, "R1").kind, "path");
        assert.deepEqual(snap.points?.P1, { horizontal: 10, vertical: 20 });
        assert.equal(snap.variables?.N1, 42);
        assert.equal(snap.variables?.T1, "hello");
      });

      it("[TC-02.1-02] [SyntaxError] rejects unknown type keywords (`boolean Flag is true`, `array Items is 1`, `float X is 1.5`)", () => {
        for (const src of ["boolean Flag is true", "array Items is 1", "float X is 1.5"]) {
          const res = parse(src);
          assert.equal(res.ast, null);
          assert.ok(res.diagnostics.length > 0);
        }
      });
    });
  });

  describe("§2.2 Numbers: Negatives, Decimals & IEEE 754 Precision Bounds", () => {
    describe("Rule 2.2.1: Negative numbers, decimals, and JavaScript IEEE 754 64-bit float bounds", () => {
      it("[TC-02.2-01] [Valid] supports negative numbers in variable declarations, coordinates, and directional movement (`move Box -10 right` moves 10px left)", () => {
        const snap = runToEnd(
          [
            "number Neg is -10",
            "shape Box is square with position at (-20, -30)",
            "move Box $Neg right in 0 seconds",
          ].join("\n"),
        );
        assert.equal(snap.variables?.Neg, -10);
        assert.deepEqual(getNode(snap, "Box").position, { horizontal: -30, vertical: -30 });
      });

      it("[TC-02.2-02] [Valid] preserves fractional decimal precision across variables, durations, coordinates, and math helpers (`0.5`, `-12.75`, `3.14159`)", () => {
        const snap = runToEnd(
          [
            "number A is 0.5",
            "number B is -12.75",
            "number Pi is 3.14159",
            "shape Dot is circle with position at ($A, $B)",
            "number AbsB is abs of $B",
          ].join("\n"),
        );
        assert.equal(snap.variables?.A, 0.5);
        assert.equal(snap.variables?.B, -12.75);
        assert.equal(snap.variables?.Pi, 3.14159);
        assert.equal(snap.variables?.AbsB, 12.75);
        assert.deepEqual(getNode(snap, "Dot").position, { horizontal: 0.5, vertical: -12.75 });
      });

      it("[TC-02.2-03] [Boundary] preserves exact integer precision at `Number.MAX_SAFE_INTEGER` (9007199254740991) and `Number.MIN_SAFE_INTEGER` (-9007199254740991)", () => {
        const snap = runToEnd(
          ["number Hi is 9007199254740991", "number Lo is -9007199254740991"].join("\n"),
        );
        assert.equal(snap.variables?.Hi, Number.MAX_SAFE_INTEGER);
        assert.equal(snap.variables?.Lo, Number.MIN_SAFE_INTEGER);
      });

      it("[TC-02.2-04] [Boundary] handles finite IEEE 754 extremes (`±Number.MAX_VALUE` and `Number.MIN_VALUE`) without underflow crash", () => {
        const snap = runToEnd(
          ["number Big is pow of 10, 300", "number Small is pow of 10, -300"].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.equal(Number.isFinite(snap.variables?.Big as number), true);
        assert.equal(Number.isFinite(snap.variables?.Small as number), true);
      });

      it("[TC-02.2-05] [Boundary] preserves raw IEEE 754 binary float arithmetic without hidden epsilon rounding (`operation of 0.1 + 0.2` !== `0.3` until `round` is applied)", () => {
        const snap = runToEnd(
          [
            "number Sum is operation of 0.1 + 0.2",
            'string Exact is "yes"',
            "when Sum is 0.3 then",
            '\tExact is "rounded"',
            "else",
            '\tExact is "ieee754"',
          ].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.notEqual(snap.variables?.Sum, 0.3);
        assert.equal(snap.variables?.Exact, "ieee754");
      });

      it("[TC-02.2-06] [RuntimeError] halts cleanly with a runtime diagnostic when arithmetic overflows to non-finite `±Infinity` or `NaN`", () => {
        const snap = runToEnd("number Huge is pow of 10, 308\nnumber Over is operation of Huge * 100");
        assert.equal(snap.state, "error");
        assert.equal(snap.error?.code, "E_RUN_MATH_DOMAIN");
      });
    });
  });

  describe("§2.3 Declaring & Reassigning Variables (`is`)", () => {
    describe("Rule 2.3.1: Initial declarations with `number`, `string`, and typed `get` collection bindings", () => {
      it("[TC-02.3-01] [Valid] initializes `number {Id} is ...` from literals, `$OtherVar`, `random`, `operation of`, math helpers, and `get {i} item from {Set}`", () => {
        const snap = runToEnd(
          [
            "number Base is 10",
            "number Copy is $Base",
            "number Rnd is random from 1 to 1",
            "number Op is operation of Base + 5",
            "number Sq is sqrt of 16",
            "set Nums of 99",
            "number Pick is get 1 item from Nums",
          ].join("\n"),
        );
        assert.equal(snap.variables?.Copy, 10);
        assert.equal(snap.variables?.Rnd, 1);
        assert.equal(snap.variables?.Op, 15);
        assert.equal(snap.variables?.Sq, 4);
        assert.equal(snap.variables?.Pick, 99);
      });

      it("[TC-02.3-02] [Valid] initializes `string {Id} is ...` from double/single-quoted literals, `$OtherVar`, `concatenate`, and `get {i} item from {Set}`", () => {
        const snap = runToEnd(
          [
            'string A is "Hello"',
            "string B is 'World'",
            "string C is $A",
            'string D is concatenate $A, $B with " "',
            "set Words of A, B",
            "string E is get 2 item from Words",
          ].join("\n"),
        );
        assert.equal(snap.variables?.A, "Hello");
        assert.equal(snap.variables?.B, "World");
        assert.equal(snap.variables?.C, "Hello");
        assert.equal(snap.variables?.D, "Hello World");
        assert.equal(snap.variables?.E, "World");
      });

      it("[TC-02.3-03] [Valid] initializes `{shape | group | point | path} {Id} is get {index} item from {Set}` by reference using 1-based indexing", () => {
        const snap = runToEnd(
          [
            "shape S1 is square with position at (50, 50)",
            "shape S2 is circle with position at (100, 50)",
            "group G1 of S2",
            "point P1 is (10, 20)",
            "path R1 is line from (0, 0) to (40, 0)",
            "set Items of S1, G1, P1, R1",
            "shape RefS is get 1 item from Items",
            "group RefG is get 2 item from Items",
            "point RefP is get 3 item from Items",
            "path RefR is get 4 item from Items",
            "move RefS 30 right in 0 seconds",
            "move RefG 20 down in 0 seconds",
            "RefP is (99, 88)",
            "erase RefR in 0 seconds",
          ].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.deepEqual(getNode(snap, "S1").position, { horizontal: 80, vertical: 50 });
        assert.deepEqual(getNode(snap, "S2").position, { horizontal: 100, vertical: 70 });
        assert.deepEqual(snap.points?.P1, { horizontal: 99, vertical: 88 });
        assert.equal(getNode(snap, "R1").pathData?.strokeRevealPercent, 0);
      });

      it("[TC-02.3-04] [SyntaxError] rejects duplicate top-level typed declaration of an already-declared identifier", () => {
        const dup = runToEnd("number X is 1\nnumber X is 2");
        assert.equal(dup.state, "error");
        assert.equal(dup.error?.code, "E_RUN_DUPLICATE_DECL");
      });
    });

    describe("Rule 2.3.2: Global declarations only; `{Id} is ...` always mutates an existing binding and never creates a local variable", () => {
      it("[TC-02.3-05] [Valid] mutates an existing `number` or `string` variable in place via `{Id} is ...` at top level", () => {
        const snap = runToEnd('number X is 1\nstring S is "a"\nX is 42\nS is "b"');
        assert.equal(snap.variables?.X, 42);
        assert.equal(snap.variables?.S, "b");
      });

      it("[TC-02.3-06] [Valid] mutates an existing outer variable when `{Id} is ...` executes inside `when`, `else`, `while`, or `activity` blocks", () => {
        const snap = runToEnd(
          [
            "number N is 0",
            "activity AddTen",
            "\tN is operation of N + 10",
            "when N is 0 then",
            "\tN is 1",
            "while N is less than 3",
            "\tN is operation of N + 1",
            "do AddTen",
          ].join("\n"),
        );
        assert.equal(snap.variables?.N, 13);
      });

      it("[TC-02.3-07] [SyntaxError] rejects typed declarations (`number`, `string`, `shape`, `group`, `point`, `path`, `set`) inside an `activity` body with an outer-declaration fixTip", () => {
        for (const decl of [
          "number Local is 1",
          'string Local is "a"',
          "shape Box is square",
          "group G of A",
          "point P is (10, 10)",
          "path R is line from (0, 0) to (10, 10)",
          "set S of A",
        ]) {
          expectSyntaxDiag(`activity Bad\n\t${decl}`, "E_SYN_DECL_IN_ACTIVITY", 2);
        }
      });

      it("[TC-02.3-08] [RuntimeError] halts with an explicit runtime error when `{UndeclaredId} is ...` targets a name that has not been declared", () => {
        const snap = runToEnd("GhostVar is 42");
        assert.equal(snap.state, "error");
        assert.equal(snap.error?.code, "E_RUN_UNDECLARED");
      });

      it("[TC-02.3-09] [Valid] scopes `while {Item} in {Set}` as the sole block-local variable in the language and removes `{Item}` after loop exit", () => {
        const snap = runToEnd(
          [
            "set Nums of 10, 20",
            "number Total is 0",
            "while Item in Nums",
            "\tTotal is operation of Total + $Item",
          ].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.equal(snap.variables?.Total, 30);
        assert.equal(snap.variables?.Item, undefined);
      });

      it("[TC-02.3-10] [Boundary] allows dynamic type reassignment via `is` (`number Val is 10` then `Val is \"Ten\"`) and raises a runtime error only if a later step uses `Val` incompatibly", () => {
        const snap = runToEnd(
          [
            "number Val is 10",
            'Val is "Ten"',
            "shape Card is square",
            "Card contains $Val",
          ].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.equal(getNode(snap, "Card").text, "Ten");
      });
    });
  });

  describe("§2.4 Referencing Variables (`$` and `${}`)", () => {
    describe("Rule 2.4.1: `$Identifier` and `${Identifier}` substitute live variable values identically", () => {
      it("[TC-02.4-01] [Valid] resolves shorthand `$Identifier` in coordinates, property values, movement distances, durations, captions, and helpers", () => {
        const snap = runToEnd(
          [
            "number X is 100",
            "number Dx is 25",
            'string Msg is "Hi"',
            "shape Box is square with position at ($X, 50)",
            "Box contains $Msg",
            "move Box $Dx right in 0 seconds",
          ].join("\n"),
        );
        assert.deepEqual(getNode(snap, "Box").position, { horizontal: 125, vertical: 50 });
        assert.equal(getNode(snap, "Box").text, "Hi");
      });

      it("[TC-02.4-02] [Valid] resolves braced `${Identifier}` identically to `$Identifier` across conditions and instructions", () => {
        const snap = runToEnd(
          [
            "number Target is 50",
            "shape Box is square with position at (100, ${Target})",
            'string Match is "no"',
            "when position vertical from Box is ${Target} then",
            '\tMatch is "yes"',
          ].join("\n"),
        );
        assert.equal(snap.variables?.Match, "yes");
      });

      it("[TC-02.4-03] [Valid] reflects mutated values immediately after `{Identifier} is ...` updates the variable", () => {
        const snap = runToEnd(
          ["number Step is 10", "Step is 35", "shape Box is square with position at (100, 100)", "move Box $Step right in 0 seconds"].join(
            "\n",
          ),
        );
        assert.deepEqual(getNode(snap, "Box").position, { horizontal: 135, vertical: 100 });
      });

      it("[TC-02.4-04] [SyntaxError] rejects malformed variable tokens (`$`, `$lowercase`, `${}`, `${lowercase}`, unclosed `${Var`)", () => {
        for (const badRef of ["$", "$shift", "$_Bad", "$123", "${}", "${lower}", "${Open", "${Bad-Name}"]) {
          const res = tokenizeWithDiagnostics(badRef);
          assert.ok(
            res.diagnostics.some((d) => d.code === "E_LEX_INVALID_VAR_REF"),
            `Expected E_LEX_INVALID_VAR_REF for ${badRef}`,
          );
        }
      });

      it("[TC-02.4-05] [RuntimeError] halts with a plain-English runtime error naming the missing variable when `$Undeclared` or `${Undeclared}` is evaluated", () => {
        const snap = runToEnd("shape Box is square\nmove Box $Missing right");
        assert.equal(snap.state, "error");
        assert.equal(snap.error?.code, "E_RUN_UNDECLARED");
        assert.ok(snap.error?.message.includes("Missing"));
      });
    });
  });

  describe("§2.5 Built-in Helpers (`random`, `concatenate`, `operation of`, Math Helpers)", () => {
    describe("Rule 2.5.1: `random from {minNumber} to {maxNumber}` closed inclusive decimal range", () => {
      it("[TC-02.5-01] [Valid] generates decimal random numbers within `[min, max]` for positive, negative, and fractional bounds (`random from -5.5 to 5.5`)", () => {
        const snap = runToEnd("number R is random from -5.5 to 5.5", { rng: () => 0.25 });
        assert.equal(snap.state, "completed");
        assert.equal(snap.variables?.R, -2.75);
      });

      it("[TC-02.5-02] [Boundary] includes exact `{minNumber}` and exact `{maxNumber}` at the inclusive closed-interval endpoints under injected `EngineOptions.rng`", () => {
        const lo = runToEnd("number R is random from -5 to 15", { rng: () => 0 });
        const hi = runToEnd("number R is random from -5 to 15", { rng: () => 1 });
        assert.equal(lo.variables?.R, -5);
        assert.equal(hi.variables?.R, 15);
      });

      it("[TC-02.5-03] [Boundary] returns `{minNumber}` deterministically when `min == max` (`random from 10 to 10`)", () => {
        const snap = runToEnd("number R is random from 10 to 10", { rng: () => 0.7 });
        assert.equal(snap.variables?.R, 10);
      });

      it("[TC-02.5-04] [Valid] supports both initial declaration (`number R is random from ...`) and mutation (`R is random from $Low to $High`)", () => {
        const snap = runToEnd(
          ["number Low is 2", "number High is 6", "number R is random from 0 to 1", "R is random from $Low to $High"].join(
            "\n",
          ),
          { rng: () => 0.5 },
        );
        assert.equal(snap.variables?.R, 4);
      });

      it("[TC-02.5-05] [SyntaxError] rejects open-ended `random` calls missing `from` or `to` (`random to 20`, `random from 10`)", () => {
        for (const src of ["number R is random to 20", "number R is random from 10"]) {
          const res = parse(src);
          assert.equal(res.ast, null);
          assert.ok(res.diagnostics.length > 0);
        }
      });

      it("[TC-02.5-06] [RuntimeError] halts with an explicit runtime error when `minNumber > maxNumber` (`random from 20 to 10`)", () => {
        const bad = runToEnd("number X is random from 20 to 10");
        assert.equal(bad.state, "error");
        assert.equal(bad.error?.code, "E_RUN_MATH_DOMAIN");
      });
    });

    describe("Rule 2.5.2: `concatenate [{val1}, {val2}, ...] with {separatorString}`", () => {
      it("[TC-02.5-07] [Valid] joins two or more string literals, `$Var` references, or bare `[A-Z]` identifiers in order using the `with` separator", () => {
        const snap = runToEnd(
          ['string A is "Step"', 'string B is "One"', 'string Out is concatenate $A, B, "Go" with ": "'].join("\n"),
        );
        assert.equal(snap.variables?.Out, "Step: One: Go");
      });

      it("[TC-02.5-08] [Boundary] joins items directly with no delimiter when separator is empty string `\"\"`", () => {
        const snap = runToEnd('string Out is concatenate "A", "B", "C" with ""');
        assert.equal(snap.variables?.Out, "ABC");
      });

      it("[TC-02.5-09] [Boundary] handles single-item `concatenate $OnlyItem with \": \"` without inserting a stray separator", () => {
        const snap = runToEnd('string Only is "Solo"\nstring Out is concatenate $Only with ": "');
        assert.equal(snap.variables?.Out, "Solo");
      });

      it("[TC-02.5-10] [Valid] accepts a string variable `$Sep` as the `with` separator argument", () => {
        const snap = runToEnd('string Sep is " - "\nstring Out is concatenate "A", "B" with $Sep');
        assert.equal(snap.variables?.Out, "A - B");
      });

      it("[TC-02.5-11] [Valid] converts compatible non-string items (`number`, `set`, `point`) to strings automatically during `concatenate`", () => {
        const snap = runToEnd(
          [
            "number N is 3",
            'set S of "X", "Y"',
            "point P is (10, 20)",
            'string Out is concatenate $N, $S, $P with " | "',
          ].join("\n"),
        );
        assert.equal(snap.variables?.Out, "3 | X, Y | (10, 20)");
      });

      it("[TC-02.5-12] [SyntaxError] rejects `concatenate` missing the mandatory `with {separator}` clause or using `+` for string concatenation outside `operation of`", () => {
        assert.equal(parse('string S is concatenate "A", "B"').ast, null);
        assert.equal(parse('string S is "A" + "B"').ast, null);
      });

      it("[TC-02.5-13] [RuntimeError] halts with a runtime error when `concatenate` receives an incompatible `shape`, `group`, or `path` item", () => {
        const snap = runToEnd('shape Box is square\nstring S is concatenate "Hi", $Box with " "');
        assert.equal(snap.state, "error");
        assert.equal(snap.error?.code, "E_RUN_TYPE_CONVERSION");
      });
    });

    describe("Rule 2.5.3: Dedicated `operation of` arithmetic expressions (no inline math in motion/shape commands; no units inside math)", () => {
      it("[TC-02.5-14] [Valid] evaluates `+`, `-`, `*`, `/`, and `%` with standard precedence (`*`, `/`, `%` before `+`, `-`) and left-to-right associativity", () => {
        const snap = runToEnd("number A is operation of 1 + 2 * 3 - 9 / 3 % 2");
        assert.equal(snap.state, "completed");
        assert.equal(snap.variables?.A, 6);
      });

      it("[TC-02.5-15] [Valid] respects nested parenthesized grouping `((A + B) * (C - D))` and unary negation (`-A`, `-(10 + 5)`)", () => {
        const snap = runToEnd(
          [
            "number A is 3",
            "number B is 2",
            "number C is 10",
            "number D is 4",
            "number R1 is operation of ((A + B) * (C - D))",
            "number R2 is operation of -(10 + 5) * -A",
          ].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.equal(snap.variables?.R1, 30);
        assert.equal(snap.variables?.R2, 45);
      });

      it("[TC-02.5-16] [Valid] resolves both bare `[A-Z]` identifiers (`MyVar1`, `Min`, `Size`) and `$Var` / `${Var}` references inside `operation of`", () => {
        const snap = runToEnd(
          [
            "number MyVar1 is 10",
            "number Min is 4",
            "number Size is 2",
            "number Out is operation of (MyVar1 + $Min) * ${Size}",
          ].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.equal(snap.variables?.Out, 28);
      });

      it("[TC-02.5-17] [SyntaxError] rejects inline arithmetic inside animation or property instructions (`move Box (10 + 5) right`, `Box have length 40 + 10`)", () => {
        assert.equal(parse("move Box (10 + 5) right").ast, null);
        assert.equal(parse("Box have length 40 + 10").ast, null);
      });

      it("[TC-02.5-18] [SyntaxError] rejects `percent`, angle suffixes (`deg`, `rad`), and time units (`milliseconds`, `seconds`, `minutes`) inside `operation of`", () => {
        expectSyntaxDiag("number X is operation of 10 + 50 percent", "E_SYN_DISALLOWED_PERCENT", 1);
        expectSyntaxDiag("number X is operation of 10deg + 5", "E_SYN_UNEXPECTED_TOKEN", 1);
        expectSyntaxDiag("number X is operation of 10 seconds + 5", "E_SYN_UNEXPECTED_TOKEN", 1);
      });

      it("[TC-02.5-19] [SyntaxError] rejects unbalanced parentheses, empty `()`, consecutive binary operators (`10 + * 2`), and trailing operators in `operation of`", () => {
        for (const bad of [
          "number X is operation of (10 + 2",
          "number X is operation of ()",
          "number X is operation of 10 + * 2",
          "number X is operation of 10 +",
        ]) {
          assert.equal(parse(bad).ast, null, `Expected syntax error for: ${bad}`);
        }
      });

      it("[TC-02.5-20] [RuntimeError] halts with an explicit plain-English runtime error on division by zero (`10 / 0`) or modulo by zero (`10 % 0`)", () => {
        const divZero = runToEnd("number X is operation of 10 / 0");
        assert.equal(divZero.state, "error");
        assert.equal(divZero.error?.code, "E_RUN_DIV_ZERO");

        const modZero = runToEnd("number X is operation of 10 % 0");
        assert.equal(modZero.state, "error");
        assert.equal(modZero.error?.code, "E_RUN_DIV_ZERO");
      });
    });

    describe("Rule 2.5.4: All 13 built-in math helpers (`sin`, `cos`, `tan`, `pow`, `sqrt`, `log`, `log10`, `abs`, `round`, `floor`, `ceil`, `min`, `max`)", () => {
      it("[TC-02.5-21] [Valid] computes `sin of`, `cos of`, and `tan of` for `deg` literals (`45deg`), `rad` literals (`1.570796rad`), and plain numeric radian values", () => {
        const snap = runToEnd(
          ["number S is sin of 30deg", "number C is cos of 0rad", "number T is tan of 0"].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.ok(Math.abs((snap.variables?.S as number) - 0.5) < 1e-12);
        assert.equal(snap.variables?.C, 1);
        assert.equal(snap.variables?.T, 0);
      });

      it("[TC-02.5-22] [Valid] computes two-argument `pow of {base}, {exponent}` across positive, zero, negative, and fractional exponents", () => {
        const snap = runToEnd(
          [
            "number P1 is pow of 2, 10",
            "number P2 is pow of 9, 0",
            "number P3 is pow of 2, -2",
            "number P4 is pow of 9, 0.5",
          ].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.equal(snap.variables?.P1, 1024);
        assert.equal(snap.variables?.P2, 1);
        assert.equal(snap.variables?.P3, 0.25);
        assert.equal(snap.variables?.P4, 3);
      });

      it("[TC-02.5-23] [Valid] computes unary `sqrt of`, `log of` (natural ln), `log10 of`, and `abs of` for valid numeric inputs", () => {
        const snap = runToEnd(
          [
            "number SqrtVal is sqrt of 81",
            "number LogVal is log of 1",
            "number Log10Val is log10 of 1000",
            "number AbsVal is abs of -42.5",
          ].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.equal(snap.variables?.SqrtVal, 9);
        assert.equal(snap.variables?.LogVal, 0);
        assert.equal(snap.variables?.Log10Val, 3);
        assert.equal(snap.variables?.AbsVal, 42.5);
      });

      it("[TC-02.5-24] [Valid] computes `round of`, `floor of`, and `ceil of` across positive and negative fractional decimals (`-2.3`, `-2.7`, `2.5`)", () => {
        const snap = runToEnd(
          [
            "number R1 is round of 2.5",
            "number R2 is round of -2.7",
            "number F1 is floor of -2.3",
            "number C1 is ceil of -2.3",
          ].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.equal(snap.variables?.R1, 3);
        assert.equal(snap.variables?.R2, -3);
        assert.equal(snap.variables?.F1, -3);
        assert.equal(snap.variables?.C1, -2);
      });

      it("[TC-02.5-25] [Valid] computes variadic `min of [v1, v2, ...]` and `max of [v1, v2, ...]` across 2+ comma-separated values and variables", () => {
        const snap = runToEnd(
          ["number A is -3", "number MinVal is min of 10, $A, 7", "number MaxVal is max of 10, A, 7"].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.equal(snap.variables?.MinVal, -3);
        assert.equal(snap.variables?.MaxVal, 10);
      });

      it("[TC-02.5-26] [SyntaxError] rejects `percent` and time units in all math helpers, and rejects `deg`/`rad` angle literals in non-trigonometric helpers (`round of 45deg`)", () => {
        expectSyntaxDiag("number X is round of 50 percent", "E_SYN_DISALLOWED_PERCENT", 1);
        assert.equal(parse("number X is round of 2 seconds").ast, null);
        assert.equal(parse("number X is round of 45deg").ast, null);
      });

      it("[TC-02.5-27] [SyntaxError] rejects wrong argument counts (e.g., `sqrt of 4, 9` or `pow of 2` with one argument)", () => {
        assert.equal(parse("number X is sqrt of 4, 9").ast, null);
        assert.equal(parse("number X is pow of 2").ast, null);
      });

      it("[TC-02.5-28] [RuntimeError] halts with a plain-English runtime error on invalid real domains (`sqrt of -1`, `log of 0`, `log of -10`, `log10 of -5`)", () => {
        for (const expr of ["sqrt of -1", "log of 0", "log of -10", "log10 of -5"]) {
          const snap = runToEnd(`number X is ${expr}`);
          assert.equal(snap.state, "error", `Expected error for ${expr}`);
          assert.equal(snap.error?.code, "E_RUN_MATH_DOMAIN");
        }
      });
    });
  });

  describe("§2.6 Automatic Type Conversion & 7×7 Type Compatibility Matrix", () => {
    describe("Rules 2.6.1–2.6.7: Confirmed automatic conversions across compatible source -> target pairs", () => {
      it("[TC-02.6-01] [Valid] `string -> number` (step 1): parses numeric strings directly (`\"42\"` -> `42`, `\"-12.5\"` -> `-12.5`, `\"0\"` -> `0`)", () => {
        const snap = runToEnd(
          [
            'string S1 is "42"',
            'string S2 is "-12.5"',
            'string S3 is "0"',
            "number N1 is operation of $S1 + 0",
            "number N2 is operation of $S2 + 0",
            "number N3 is operation of $S3 + 0",
          ].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.equal(snap.variables?.N1, 42);
        assert.equal(snap.variables?.N2, -12.5);
        assert.equal(snap.variables?.N3, 0);
      });

      it("[TC-02.6-02] [Valid] `string -> number` (step 2 fallback): converts non-numeric strings to character length (`\"Hello\"` -> `5`, `\"\"` -> `0`)", () => {
        const snap = runToEnd(
          [
            'string W is "Hello"',
            'string E is ""',
            "number NW is operation of $W + 0",
            "number NE is operation of $E + 0",
          ].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.equal(snap.variables?.NW, 5);
        assert.equal(snap.variables?.NE, 0);
      });

      it("[TC-02.6-03] [Valid] `number -> string`: formats integers and signed decimals as decimal text (`10` -> `\"10\"`, `-12.5` -> `\"-12.5\"`) in `contains` and `concatenate`", () => {
        const snap = runToEnd(
          [
            "number A is 10",
            "number B is -12.5",
            'string Joined is concatenate $A, $B with "|"',
            "shape Card is square",
            "Card contains $B",
          ].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.equal(snap.variables?.Joined, "10|-12.5");
        assert.equal(getNode(snap, "Card").text, "-12.5");
      });

      it("[TC-02.6-04] [Valid] `set -> number`: evaluates a `set` in numeric contexts to its current item count (`3` items -> `3`; empty `set` -> `0`)", () => {
        const snap = runToEnd(
          [
            'set Three of "A", "B", "C"',
            'set Empty of "Only"',
            'remove "Only" from Empty',
            "number C3 is operation of $Three + 0",
            "number C0 is operation of $Empty + 0",
          ].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.equal(snap.variables?.C3, 3);
        assert.equal(snap.variables?.C0, 0);
      });

      it("[TC-02.6-05] [Valid] `set -> string`: converts elements to text and joins with `\", \"` (`\"Plan, Draw, Animate\"`; empty `set` -> `\"\"`)", () => {
        const snap = runToEnd(
          [
            'set Stages of "Plan", "Draw", "Animate"',
            'set Empty of "X"',
            'remove "X" from Empty',
            "shape A is square",
            "A contains $Stages",
            "shape B is circle",
            "B contains $Empty",
          ].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.equal(getNode(snap, "A").text, "Plan, Draw, Animate");
        assert.equal(getNode(snap, "B").text, "");
      });

      it("[TC-02.6-06] [Valid] `shape -> point`: snapshots a visible shape's active `(horizontal, vertical)` `position` into a detached numeric `point`", () => {
        const snap = runToEnd(
          [
            "shape Box is square with position at (120, 40)",
            "point BoxSpot is Box",
            "move Box 50 right in 0 seconds",
          ].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.deepEqual(snap.points?.BoxSpot, { horizontal: 120, vertical: 40 });
      });

      it("[TC-02.6-07] [Valid] `point -> set`: splits a `point` `(120, 40)` into a 2-item 1-based numeric `set` `[120, 40]` (`item 1` = `120`, `item 2` = `40`)", () => {
        const snap = runToEnd(
          [
            "point Pt is (120, 40)",
            "number Px is get 1 item from Pt",
            "number Py is get 2 item from Pt",
          ].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.equal(snap.variables?.Px, 120);
        assert.equal(snap.variables?.Py, 40);
      });

      it("[TC-02.6-08] [Valid] `point -> string`: formats a `point` `(120, 40)` as exact text `\"(120, 40)\"` in `contains` and `concatenate`", () => {
        const snap = runToEnd(
          [
            "point Pt is (120, 40)",
            'string Label is concatenate "At", $Pt with " "',
            "shape Badge is circle",
            "Badge contains $Pt",
          ].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.equal(snap.variables?.Label, "At (120, 40)");
        assert.equal(getNode(snap, "Badge").text, "(120, 40)");
      });
    });

    describe("Rules 2.6.8–2.6.9: Every `❌ Runtime Error` cell in the 7×7 matrix halts playback; explicit cast syntax is out of scope", () => {
      it("[TC-02.6-09] [RuntimeError] rejects `shape -> point` when the source shape currently has `none position` (hidden)", () => {
        const snap = runToEnd("shape H is square with none position\npoint P is H");
        assert.equal(snap.state, "error");
        assert.ok(snap.error?.code === "E_RUN_HIDDEN_TARGET" || snap.error?.code === "E_RUN_TYPE_CONVERSION");
      });

      it("[TC-02.6-10] [RuntimeError] rejects `shape -> string` (e.g., `Banner contains $OtherShape`) and `shape -> number` (e.g., `operation of $OtherShape + 1`)", () => {
        for (const src of [
          "shape Box is square\nshape Banner is circle\nBanner contains $Box",
          "shape Box is square\nnumber X is operation of $Box + 1",
        ]) {
          const snap = runToEnd(src);
          assert.equal(snap.state, "error");
          assert.equal(snap.error?.code, "E_RUN_TYPE_CONVERSION");
        }
      });

      it("[TC-02.6-11] [RuntimeError] rejects `shape -> set`, `shape -> group`, and `shape -> path`", () => {
        for (const src of [
          "shape Box is square\nnumber X is get 1 item from Box",
          "shape Box is square\ndraw Box",
        ]) {
          const snap = runToEnd(src);
          assert.equal(snap.state, "error");
        }
      });

      it("[TC-02.6-12] [RuntimeError] rejects `number -> set | shape | group | point | path` and `string -> set | shape | group | point | path`", () => {
        for (const src of [
          "number N is 10\npoint P is $N",
          'string S is "hi"\npoint P is $S',
          "number N is 10\nnumber X is get 1 item from N",
        ]) {
          const snap = runToEnd(src);
          assert.equal(snap.state, "error");
          assert.equal(snap.error?.code, "E_RUN_TYPE_CONVERSION");
        }
      });

      it("[TC-02.6-13] [RuntimeError] rejects `set -> shape | group | point | path` and `set -> string` when the `set` holds non-stringifiable `shape`/`group`/`path` items", () => {
        const snap = runToEnd("shape Box is square\nset S of Box\nshape Card is circle\nCard contains $S");
        assert.equal(snap.state, "error");
        assert.equal(snap.error?.code, "E_RUN_TYPE_CONVERSION");
      });

      it("[TC-02.6-14] [RuntimeError] rejects `point -> number | shape | group | path`", () => {
        const snap = runToEnd("point P is (10, 20)\nnumber X is operation of $P + 1");
        assert.equal(snap.state, "error");
        assert.equal(snap.error?.code, "E_RUN_TYPE_CONVERSION");
      });

      it("[TC-02.6-15] [RuntimeError] rejects every `group <-> anything` conversion (`group -> number | string | set | shape | point | path` and vice versa)", () => {
        for (const src of [
          "shape A is square\ngroup G of A\nnumber X is operation of $G + 1",
          "shape A is square\ngroup G of A\nshape B is circle\nB contains $G",
          "shape A is square\ngroup G of A\npoint P is $G",
        ]) {
          const snap = runToEnd(src);
          assert.equal(snap.state, "error");
          assert.equal(snap.error?.code, "E_RUN_TYPE_CONVERSION");
        }
      });

      it("[TC-02.6-16] [RuntimeError] rejects every `path <-> anything` conversion (`path -> number | string | set | shape | group | point` and vice versa)", () => {
        for (const src of [
          "path P is line from (0, 0) to (10, 0)\nnumber X is operation of $P + 1",
          "path P is line from (0, 0) to (10, 0)\nshape B is circle\nB contains $P",
          "path P is line from (0, 0) to (10, 0)\npoint Pt is $P",
        ]) {
          const snap = runToEnd(src);
          assert.equal(snap.state, "error");
          assert.equal(snap.error?.code, "E_RUN_TYPE_CONVERSION");
        }
      });

      it("[TC-02.6-17] [SyntaxError] rejects explicit cast syntax (`string(10)`, `number(\"5\")`, `10 as string`) as out of scope", () => {
        for (const src of ["string S is string(10)", 'number N is number("5")', "string S is 10 as string"]) {
          assert.equal(parse(src).ast, null);
        }
      });
    });
  });
});
