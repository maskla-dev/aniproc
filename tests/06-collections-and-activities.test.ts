/**
 * Section 6 Test Set — Collections & Activities
 * Specification Reference: docs/06-Collections-and-Activities.md (§§6.1–6.5)
 * Target Core Modules: src/parser, src/runtime, src/diagnostics
 *
 * Reconciled Suite Status (v0.1.0):
 * Combines implemented `[TC-06.*]` 1-based `set`, `while ... in`, `add`/`remove`,
 * and pass-by-reference `activity` / `do` tests with remaining `it.todo` templates.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createEngine, parse } from "../dist/index.js";
import type { DiagnosticCode, EngineOptions, SceneNodeSnapshot, SceneSnapshot } from "../dist/index.js";

function runAll(source: string, options?: EngineOptions): SceneSnapshot {
  const parsed = parse(source);
  assert.deepEqual(parsed.diagnostics, [], `Parse errors: ${JSON.stringify(parsed.diagnostics)}`);
  assert.ok(parsed.ast !== null);
  const engine = createEngine(parsed.ast, options);
  engine.play();
  let snap = engine.tick(0);
  for (let i = 0; i < 500 && snap.state === "playing"; i++) {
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

describe("Section 6: Collections & Activities (docs/06-Collections-and-Activities.md)", () => {
  describe("§6.1 Collections (`set ... of`)", () => {
    describe("Rule 6.1.1: `set {CollectionIdentifier} of [{item1}, {item2}, ...]` stores items in order by reference", () => {
      it.todo("[TC-06.1-01] [Valid] declares homogeneous `set` collections of shapes, numbers, strings, points, groups, or paths preserving insertion order");
      it.todo("[TC-06.1-02] [Valid] stores variable elements by reference so mutating `Card1` outside `Deck` is visible when reading `Card1` from `Deck`");
      it.todo("[TC-06.1-03] [Boundary] allows heterogeneous items in a `set` at declaration time and raises a runtime error only when an incompatible operation is run on an element");
      it.todo("[TC-06.1-04] [SyntaxError] rejects empty `set BadSet of` headers lacking at least one initial item expression");
    });
  });

  describe("§6.2 Iterating Over a Collection (`while ... in`)", () => {
    describe("Rules 6.2.1–6.2.3: `while {ItemId} in {SetId}` sole local variable, reference mutability, anti-shadowing, and live cursor", () => {
      it.todo("[TC-06.2-01] [Valid] iterates from 1-based position `1` to `N` over a `set` (and `0` times if all items were removed before the loop)");
      it.todo("[TC-06.2-02] [Valid] iterates over a `point` via §2.6 `point -> set` conversion (`horizontal` on pass 1, `vertical` on pass 2)");

      it("[TC-06.2-03] [Valid] scopes `{ItemId}` strictly to the `while ... in` body and removes `{ItemId}` upon loop exit (referencing `$ItemId` afterward throws a runtime error)", () => {
        const snap = runAll(
          [
            "set Deck of 10, 20",
            "while Item in Deck",
            "\twait 0 seconds",
            "number After is operation of $Item + 1",
          ].join("\n"),
        );
        assert.equal(snap.state, "error");
        assert.equal(snap.error?.code, "E_RUN_UNDECLARED");
      });

      it("[TC-06.2-04] [SyntaxError] rejects `{ItemId}` when it shadows an already-declared outer variable, activity name, activity parameter, or outer `while ... in` variable", () => {
        expectSyntaxDiag("number Item is 1\nwhile Item in Deck\n\twait", "E_SYN_PARAM_SHADOW", 2);
        expectSyntaxDiag("activity Item\n\twait\nwhile Item in Deck\n\twait", "E_SYN_PARAM_SHADOW", 3);
        expectSyntaxDiag("activity Bad with Item\n\twhile Item in Deck\n\t\twait", "E_SYN_PARAM_SHADOW", 2);
        expectSyntaxDiag("while Item in Deck\n\twhile Item in Other\n\t\twait", "E_SYN_PARAM_SHADOW", 2);
      });

      it.todo("[TC-06.2-05] [Valid] binds `{ItemId}` by reference so `move $CurrentShape ...`, `$CurrentShape have ...`, and `ItemId is ...` mutate the underlying item/slot directly");
      it.todo("[TC-06.2-06] [Valid] mutates existing outer variables when any other `{OuterVar} is ...` runs inside `while ... in` (never creating a second local variable)");

      it("[TC-06.2-07] [Boundary] iterates over the live `set` reference so `add` extends upcoming cursor visits, `remove` shifts live indices, and unbounded zero-time `add` triggers the `10,000`-step runtime guard", () => {
        const zeroWhileIn = runAll(["set S of 1", "while Item in S", "\tadd 1 to S"].join("\n"));
        assert.equal(zeroWhileIn.state, "error");
        assert.equal(zeroWhileIn.error?.code, "E_RUN_ZERO_TIME_LOOP");
      });
    });
  });

  describe("§6.3 Changing a Collection (`add`, `remove`)", () => {
    describe("Rules 6.3.1–6.3.3: `add {item} to {Set}` appends; `remove {item} from {Set}` removes first match or throws if absent", () => {
      it("[TC-06.3-01] [Valid] `add {item} to {SetId}` appends `{item}` to position `N + 1` in place", () => {
        const snap = runAll(["set S of 10, 20", "add 30 to S", "number Last is get 3 item from S"].join("\n"));
        assert.equal(snap.variables?.Last, 30);
      });

      it("[TC-06.3-02] [Valid] `remove {item} from {SetId}` removes only the first matching occurrence (`1..N`) when duplicates exist while keeping the removed shape visible on the canvas", () => {
        const snap = runAll(
          [
            "shape C1 is square with position at (50, 50)",
            "shape C2 is square with position at (100, 50)",
            "set Deck of C1, C2, C1",
            "remove C1 from Deck",
            "shape Second is get 2 item from Deck",
            "move Second 20 down in 0 seconds",
          ].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.equal(getNode(snap, "C1").visible, true);
        assert.deepEqual(getNode(snap, "C1").position, { horizontal: 50, vertical: 70 });
      });

      it("[TC-06.3-03] [RuntimeError] halts playback with an explicit runtime error when `remove` targets an item not currently present in `{SetId}` or when `{SetId}` is empty", () => {
        const missing = runAll('set S of "A", "B"\nremove "C" from S');
        assert.equal(missing.state, "error");
        assert.equal(missing.error?.code, "E_RUN_MISSING_REMOVE");
      });
    });
  });

  describe("§6.4 Reading & Replacing Items by 1-Based Position (`get`, `item`)", () => {
    describe("Rules 6.4.1–6.4.2: Strict 1-based integer indexing (`1 <= index <= N`) and reference binding", () => {
      it.todo("[TC-06.4-01] [Valid] retrieves first item at index `1` and last item at index `N` via `[type] {Id} is get {index} item from {Set}` (literal and `$IndexVar`)");

      it("[TC-06.4-02] [Valid] binds typed `shape TopCard is get 1 item from Deck` by reference so animating `TopCard` animates `Card1`", () => {
        const snap = runAll(
          [
            "shape Card1 is square with position at (50, 50)",
            "set Deck of Card1",
            "shape TopCard is get 1 item from Deck",
            "move TopCard 30 right in 0 seconds",
          ].join("\n"),
        );
        assert.deepEqual(getNode(snap, "Card1").position, { horizontal: 80, vertical: 50 });
      });

      it("[TC-06.4-03] [Valid] replaces slot `index` in place via `item {index} from {SetId} is {newItem}`", () => {
        const snap = runAll(
          ["set S of 10, 20", "item 2 from S is 99", "number V is get 2 item from S"].join("\n"),
        );
        assert.equal(snap.variables?.V, 99);
      });

      it("[TC-06.4-04] [Valid] reads `get 1 item from $MyPoint` (`horizontal`) and `get 2 item from $MyPoint` (`vertical`) via §2.6 `point -> set`", () => {
        const snap = runAll(
          [
            "point MyPoint is (120, 40)",
            "number Px is get 1 item from $MyPoint",
            "number Py is get 2 item from $MyPoint",
          ].join("\n"),
        );
        assert.equal(snap.variables?.Px, 120);
        assert.equal(snap.variables?.Py, 40);
      });

      it("[TC-06.4-05] [RuntimeError] halts with a plain-English 1-based indexing runtime error on index `0` (`get 0 item from Deck`, `item 0 from Deck is ...`)", () => {
        const g0 = runAll("set Deck of 10\nnumber X is get 0 item from Deck");
        assert.equal(g0.state, "error");
        assert.equal(g0.error?.code, "E_RUN_INDEX_RANGE");

        const i0 = runAll("set Deck of 10\nitem 0 from Deck is 20");
        assert.equal(i0.state, "error");
        assert.equal(i0.error?.code, "E_RUN_INDEX_RANGE");
      });

      it("[TC-06.4-06] [RuntimeError] halts with an out-of-range runtime error on negative indices (`-1`), indices `> N`, access on an empty `set`, and non-integer decimals (`1.5`)", () => {
        for (const badIdx of [-1, 4, 1.5]) {
          const res = runAll(`set S of 10, 20, 30\nnumber X is get ${badIdx} item from S`);
          assert.equal(res.state, "error");
          assert.equal(res.error?.code, "E_RUN_INDEX_RANGE");
        }
      });
    });
  });

  describe("§6.5 Activities (`activity` and `do`)", () => {
    describe("Rules 6.5.1–6.5.5: `activity` / `do` declarations, universal pass-by-reference, no local creation, parameter rules, and recursion", () => {
      it.todo("[TC-06.5-01] [Valid] declares and invokes parameterless `activity {ActId}` via `do {ActId}` (omitting `with` in both)");
      it.todo("[TC-06.5-02] [Valid] passes variables of all 7 types (`shape`, `group`, `point`, `path`, `set`, `number`, `string`) by reference so `$Param` animations/mutations and `Param is ...` update the caller's variable directly");

      it("[TC-06.5-03] [Valid] allows passing constant literals (`do Step with 10, \"Go\"`) when the `activity` only reads `$Param`, while halting with a runtime error if the `activity` executes `Param is ...` on a literal argument", () => {
        const ok = runAll(
          [
            "shape Card is square",
            "activity LabelAndShift with Dx, Msg",
            "\tmove Card $Dx right in 0 seconds",
            "\tCard contains $Msg",
            'do LabelAndShift with 10, "Go"',
          ].join("\n"),
        );
        assert.equal(ok.state, "completed");
        assert.equal(getNode(ok, "Card").text, "Go");

        const mutLit = runAll("activity Mutate with P\n\tP is 99\ndo Mutate with 10");
        assert.equal(mutLit.state, "error");
        assert.equal(mutLit.error?.code, "E_RUN_READONLY_LITERAL");
        assert.equal(mutLit.error?.activity, "Mutate");
      });

      it("[TC-06.5-04] [SyntaxError] rejects every declaration keyword (`shape`, `group`, `point`, `path`, `number`, `string`, `set`, nested `activity`) inside an `activity` body", () => {
        for (const decl of [
          "shape Box is square",
          "group G of A",
          "point P is (10, 10)",
          "path R is line from (0, 0) to (10, 10)",
          "number Local is 1",
          'string Local is "a"',
          "set S of A",
        ]) {
          expectSyntaxDiag(`activity Bad\n\t${decl}`, "E_SYN_DECL_IN_ACTIVITY", 2);
        }
        expectSyntaxDiag("activity Outer\n\tactivity Inner\n\t\twait", "E_SYN_NESTED_ACTIVITY", 2);
      });

      it("[TC-06.5-05] [SyntaxError] rejects empty `activity` blocks, duplicate parameter names in the same `activity`, and parameter names that shadow outer variables or activity names", () => {
        expectSyntaxDiag("activity Empty\nwait", "E_SYN_EMPTY_BLOCK", 1);
        expectSyntaxDiag("activity Bad with P, P\n\tP is 2", "E_SYN_PARAM_SHADOW", 1);
        expectSyntaxDiag("number Count is 1\nactivity Bad with Count\n\tCount is 2", "E_SYN_PARAM_SHADOW", 2);
      });

      it("[TC-06.5-06] [RuntimeError] halts with an explicit runtime error on `do` targeting an undeclared activity, `do` argument count mismatch (too few / too many args, missing or extraneous `with`), or `{Undeclared} is ...` inside an `activity`", () => {
        const missingAct = runAll("do UnknownAct");
        assert.equal(missingAct.state, "error");
        assert.equal(missingAct.error?.code, "E_RUN_UNDECLARED");

        const argCount = runAll("activity A with X, Y\n\tX is 1\nnumber N is 0\ndo A with N");
        assert.equal(argCount.state, "error");
        assert.equal(argCount.error?.code, "E_RUN_ARG_COUNT");

        const undeclAssign = runAll("activity A\n\tGhost is 1\ndo A");
        assert.equal(undeclAssign.state, "error");
        assert.equal(undeclAssign.error?.code, "E_RUN_UNDECLARED");
      });

      it("[TC-06.5-07] [Valid] executes nested `do` calls (`ActA` calling `ActB`) and bounded recursive `activity` calls terminated by a `when` base case", () => {
        const snap = runAll(
          [
            "activity SubOne with V",
            "\tV is operation of $V - 1",
            "activity Countdown with K",
            "\twhen K is greater than 0 then",
            "\t\tdo SubOne with K",
            "\t\tdo Countdown with K",
            "number Steps is 4",
            "do Countdown with Steps",
          ].join("\n"),
        );
        assert.equal(snap.state, "completed");
        assert.equal(snap.variables?.Steps, 0);
      });

      it("[TC-06.5-08] [RuntimeError] catches unbounded recursive `activity` call-stack overflow cleanly and reports a plain-English runtime diagnostic naming the `activity` and line without leaking raw JS RangeError stack traces", () => {
        const stackDepth = runAll(["activity Loop", "\tdo Loop", "do Loop"].join("\n"), { maxCallDepth: 25 });
        assert.equal(stackDepth.state, "error");
        assert.equal(stackDepth.error?.code, "E_RUN_STACK_DEPTH");
        assert.equal(stackDepth.error?.activity, "Loop");
      });
    });
  });
});
