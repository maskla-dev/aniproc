/**
 * Section 6 Test Set Design — Collections & Activities
 * Specification Reference: docs/06-Collections-and-Activities.md (§§6.1–6.5)
 * Target Core Modules: src/parser, src/runtime, src/diagnostics
 *
 * DESIGN-ONLY SKELETON (DO NOT IMPLEMENT):
 * Covers `set ... of` reference collections, `while {Item} in {Set}` (the sole
 * block-local variable in `aniproc`, bound live by reference with anti-shadowing),
 * live `add` / `remove` (first-occurrence duplicate removal & missing-item runtime
 * error), 1-based `get {index} item from {Set}` and `item {index} from {Set} is ...`
 * (`1 <= index <= N` integer bounds; F5), and `activity` / `do` routines (pass-by-reference
 * across all 7 types, literal-mutation guard, no local declarations, parameter
 * anti-shadowing, nested calls, and recursive call-stack overflow protection; F6).
 *
 * ---------------------------------------------------------------------------
 * Planned Fixtures Catalog (tests/fixtures/06-collections-activities/ — NOT YET CREATED)
 * ---------------------------------------------------------------------------
 * Valid Fixtures:
 * - `tests/fixtures/06-collections-activities/valid/set-crud-and-1based-indexing.aniproc`
 *     Declares `set Deck of Card1, Card2, Card2, Card3`, exercises `add`, first-match
 *     `remove Card2 from Deck`, 1-based `shape TopCard is get 1 item from Deck`,
 *     reassignment `TopCard is get 3 item from Deck`, and `item 1 from Deck is Card4`.
 * - `tests/fixtures/06-collections-activities/valid/while-in-local-reference-loop.aniproc`
 *     Iterates `while CurrentShape in ShapesCollection` and `while Coord in $MyPoint`,
 *     mutating elements and collection slots by reference and verifying `CurrentShape`
 *     disappears after the loop.
 * - `tests/fixtures/06-collections-activities/valid/activity-pass-by-reference.aniproc`
 *     Passes `shape`, `group`, `point`, `path`, `set`, `number`, and `string` variables
 *     to `do ... with ...` and verifies mutations via `$Param` and `Param is ...` update
 *     caller variables directly; also tests parameterless `activity` / `do`.
 * - `tests/fixtures/06-collections-activities/valid/activity-bounded-recursion.aniproc`
 *     Recursively calls `do Countdown with Remaining` inside a `when Remaining is greater than 0 then` guard.
 *
 * Invalid / Syntax-Error Fixtures:
 * - `tests/fixtures/06-collections-activities/invalid/activity-local-declarations-and-shadowing.aniproc`
 *     Input: `number`/`shape`/`set`/`activity` declared inside an `activity`, parameter
 *     shadowing an outer variable, duplicate parameter names, and `while ... in` loop
 *     variable shadowing an outer variable.
 *
 * Runtime-Error Fixtures:
 * - `tests/fixtures/06-collections-activities/runtime-errors/set-bounds-and-missing-remove.aniproc`
 *     Input: `get 0 item from Deck`, `get -1 item from Deck`, `get 99 item from Deck`,
 *     `get 1.5 item from Deck`, `item 0 from Deck is Card1`, `remove NotInDeck from Deck`.
 * - `tests/fixtures/06-collections-activities/runtime-errors/activity-literal-mutation-and-infinite-recursion.aniproc`
 *     Input: `do Increment with 10` where `Increment` runs `StepCounter is 11` (mutating
 *     a literal), `do` arity mismatch, referencing `$Item` after `while ... in` exits,
 *     and unguarded recursive `do SpinLoop` hitting JS call-stack limit.
 */

import { describe, it } from "node:test";

describe("Section 6: Collections & Activities (docs/06-Collections-and-Activities.md)", () => {
  describe("§6.1 Collections (`set ... of`)", () => {
    /**
     * Rule 6.1.1 — Ordered Reference Collections
     * Fixture: tests/fixtures/06-collections-activities/valid/set-crud-and-1based-indexing.aniproc
     */
    describe("Rule 6.1.1: `set {CollectionIdentifier} of [{item1}, {item2}, ...]` stores items in order by reference", () => {
      it.todo("[TC-06.1-01] [Valid] declares homogeneous `set` collections of shapes, numbers, strings, points, groups, or paths preserving insertion order");
      it.todo("[TC-06.1-02] [Valid] stores variable elements by reference so mutating `Card1` outside `Deck` is visible when reading `Card1` from `Deck`");
      it.todo("[TC-06.1-03] [Boundary] allows heterogeneous items in a `set` at declaration time and raises a runtime error only when an incompatible operation is run on an element");
      it.todo("[TC-06.1-04] [SyntaxError] rejects empty `set BadSet of` headers lacking at least one initial item expression");
    });
  });

  describe("§6.2 Iterating Over a Collection (`while ... in`)", () => {
    /**
     * Rules 6.2.1–6.2.3 — Sole Block-Local Variable, Reference Binding & Live Collection Cursor
     * Fixture: tests/fixtures/06-collections-activities/valid/while-in-local-reference-loop.aniproc
     * Fixture: tests/fixtures/06-collections-activities/invalid/activity-local-declarations-and-shadowing.aniproc
     */
    describe("Rules 6.2.1–6.2.3: `while {ItemId} in {SetId}` sole local variable, reference mutability, anti-shadowing, and live cursor", () => {
      it.todo("[TC-06.2-01] [Valid] iterates from 1-based position `1` to `N` over a `set` (and `0` times if all items were removed before the loop)");
      it.todo("[TC-06.2-02] [Valid] iterates over a `point` via §2.6 `point -> set` conversion (`horizontal` on pass 1, `vertical` on pass 2)");
      it.todo("[TC-06.2-03] [Valid] scopes `{ItemId}` strictly to the `while ... in` body and removes `{ItemId}` upon loop exit (referencing `$ItemId` afterward throws a runtime error)");
      it.todo("[TC-06.2-04] [SyntaxError] rejects `{ItemId}` when it shadows an already-declared outer variable, activity name, activity parameter, or outer `while ... in` variable");
      it.todo("[TC-06.2-05] [Valid] binds `{ItemId}` by reference so `move $CurrentShape ...`, `$CurrentShape have ...`, and `ItemId is ...` mutate the underlying item/slot directly");
      it.todo("[TC-06.2-06] [Valid] mutates existing outer variables when any other `{OuterVar} is ...` runs inside `while ... in` (never creating a second local variable)");
      it.todo("[TC-06.2-07] [Boundary] iterates over the live `set` reference so `add` extends upcoming cursor visits, `remove` shifts live indices, and unbounded zero-time `add` triggers the `10,000`-step runtime guard");
    });
  });

  describe("§6.3 Changing a Collection (`add`, `remove`)", () => {
    /**
     * Rules 6.3.1–6.3.3 — In-Place `add` and First-Occurrence `remove`
     * Fixture: tests/fixtures/06-collections-activities/valid/set-crud-and-1based-indexing.aniproc
     * Fixture: tests/fixtures/06-collections-activities/runtime-errors/set-bounds-and-missing-remove.aniproc
     */
    describe("Rules 6.3.1–6.3.3: `add {item} to {Set}` appends; `remove {item} from {Set}` removes first match or throws if absent", () => {
      it.todo("[TC-06.3-01] [Valid] `add {item} to {SetId}` appends `{item}` to position `N + 1` in place");
      it.todo("[TC-06.3-02] [Valid] `remove {item} from {SetId}` removes only the first matching occurrence (`1..N`) when duplicates exist while keeping the removed shape visible on the canvas");
      it.todo("[TC-06.3-03] [RuntimeError] halts playback with an explicit runtime error when `remove` targets an item not currently present in `{SetId}` or when `{SetId}` is empty");
    });
  });

  describe("§6.4 Reading & Replacing Items by 1-Based Position (`get`, `item`)", () => {
    /**
     * Rules 6.4.1–6.4.2 — 1-Based `get {index} item from {Set}` & `item {index} from {Set} is ...` (F5)
     * Fixture: tests/fixtures/06-collections-activities/valid/set-crud-and-1based-indexing.aniproc
     * Fixture: tests/fixtures/06-collections-activities/runtime-errors/set-bounds-and-missing-remove.aniproc
     */
    describe("Rules 6.4.1–6.4.2: Strict 1-based integer indexing (`1 <= index <= N`) and reference binding", () => {
      it.todo("[TC-06.4-01] [Valid] retrieves first item at index `1` and last item at index `N` via `[type] {Id} is get {index} item from {Set}` (literal and `$IndexVar`)");
      it.todo("[TC-06.4-02] [Valid] binds typed `shape TopCard is get 1 item from Deck` by reference so animating `TopCard` animates `Card1`");
      it.todo("[TC-06.4-03] [Valid] replaces slot `index` in place via `item {index} from {SetId} is {newItem}`");
      it.todo("[TC-06.4-04] [Valid] reads `get 1 item from $MyPoint` (`horizontal`) and `get 2 item from $MyPoint` (`vertical`) via §2.6 `point -> set`");
      it.todo("[TC-06.4-05] [RuntimeError] halts with a plain-English 1-based indexing runtime error on index `0` (`get 0 item from Deck`, `item 0 from Deck is ...`)");
      it.todo("[TC-06.4-06] [RuntimeError] halts with an out-of-range runtime error on negative indices (`-1`), indices `> N`, access on an empty `set`, and non-integer decimals (`1.5`)");
    });
  });

  describe("§6.5 Activities (`activity` and `do`)", () => {
    /**
     * Rules 6.5.1–6.5.5 — Pass-by-Reference Routines, No Local Creation, Anti-Shadowing & Recursion Guard (F6)
     * Fixture: tests/fixtures/06-collections-activities/valid/activity-pass-by-reference.aniproc
     * Fixture: tests/fixtures/06-collections-activities/valid/activity-bounded-recursion.aniproc
     * Fixture: tests/fixtures/06-collections-activities/invalid/activity-local-declarations-and-shadowing.aniproc
     * Fixture: tests/fixtures/06-collections-activities/runtime-errors/activity-literal-mutation-and-infinite-recursion.aniproc
     */
    describe("Rules 6.5.1–6.5.5: `activity` / `do` declarations, universal pass-by-reference, no local creation, parameter rules, and recursion", () => {
      it.todo("[TC-06.5-01] [Valid] declares and invokes parameterless `activity {ActId}` via `do {ActId}` (omitting `with` in both)");
      it.todo("[TC-06.5-02] [Valid] passes variables of all 7 types (`shape`, `group`, `point`, `path`, `set`, `number`, `string`) by reference so `$Param` animations/mutations and `Param is ...` update the caller's variable directly");
      it.todo("[TC-06.5-03] [Valid] allows passing constant literals (`do Step with 10, \"Go\"`) when the `activity` only reads `$Param`, while halting with a runtime error if the `activity` executes `Param is ...` on a literal argument");
      it.todo("[TC-06.5-04] [SyntaxError] rejects every declaration keyword (`shape`, `group`, `point`, `path`, `number`, `string`, `set`, nested `activity`) inside an `activity` body");
      it.todo("[TC-06.5-05] [SyntaxError] rejects empty `activity` blocks, duplicate parameter names in the same `activity`, and parameter names that shadow outer variables or activity names");
      it.todo("[TC-06.5-06] [RuntimeError] halts with an explicit runtime error on `do` targeting an undeclared activity, `do` argument count mismatch (too few / too many args, missing or extraneous `with`), or `{Undeclared} is ...` inside an `activity`");
      it.todo("[TC-06.5-07] [Valid] executes nested `do` calls (`ActA` calling `ActB`) and bounded recursive `activity` calls terminated by a `when` base case");
      it.todo("[TC-06.5-08] [RuntimeError] catches unbounded recursive `activity` call-stack overflow cleanly and reports a plain-English runtime diagnostic naming the `activity` and line without leaking raw JS RangeError stack traces");
    });
  });
});
