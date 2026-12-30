/**
 * Section 10 Test Set — Keywords & Grammar Reference
 * Specification Reference: docs/10-Keywords-and-Grammar.md (§§10.1–10.4)
 * Target Core Modules: src/lexer, src/parser, src/diagnostics
 *
 * Reconciled Suite Status (v0.1.0):
 * Combines implemented `[TC-10.*]` 81-keyword & 41-contextual-word catalog audits
 * and all 7 Master Instruction Pattern parser conformance tests with remaining
 * `it.todo` templates.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  CONTEXTUAL_WORDS,
  CORE_KEYWORDS,
  isValidIdentifier,
  parse,
  tokenizeWithDiagnostics,
} from "../dist/index.js";

const CAT_DECLARATIONS_TYPES = [
  "shape",
  "square",
  "rectangle",
  "circle",
  "triangle",
  "oval",
  "group",
  "point",
  "path",
  "number",
  "string",
  "set",
  "activity",
] as const;

const CAT_CONNECTORS_HELPERS = [
  "is",
  "of",
  "at",
  "with",
  "have",
  "contains",
  "from",
  "to",
  "in",
  "none",
  "current",
  "random",
  "operation",
  "concatenate",
  "do",
  "add",
  "remove",
  "get",
  "item",
] as const;

const CAT_PROPERTIES = [
  "border",
  "text",
  "background",
  "position",
  "color",
  "weight",
  "format",
  "horizontal",
  "vertical",
  "width",
  "height",
] as const;

const CAT_ANIMATIONS_PATHS_LAYERING = [
  "move",
  "resize",
  "rotate",
  "recolor",
  "wait",
  "async",
  "along",
  "draw",
  "erase",
  "line",
  "curve",
  "start",
  "via",
  "close",
  "goes",
  "front",
  "back",
  "up",
  "down",
  "center",
  "left",
  "right",
] as const;

const CAT_UNITS = ["milliseconds", "seconds", "minutes", "deg", "rad"] as const;

const CAT_CONTROL_LOGIC = [
  "when",
  "then",
  "else",
  "while",
  "and",
  "or",
  "not",
  "greater",
  "less",
  "equals",
  "than",
] as const;

describe("Section 10: Keywords & Grammar Reference (docs/10-Keywords-and-Grammar.md)", () => {
  describe("§10.1 Keyword & Identifier Namespace Separation", () => {
    describe("Rule 10.1.1: Disjoint lowercase built-in vocabulary vs. `[A-Z][A-Za-z0-9_]*` custom names and multi-role connectors", () => {
      it("[TC-10.1-01] [Valid] guarantees zero intersection between lowercase built-in words (`[a-z][a-z0-9-]*`) and initial-uppercase identifiers (`[A-Z][A-Za-z0-9_]*`)", () => {
        for (const kw of CORE_KEYWORDS) {
          assert.equal(isValidIdentifier(kw), false);
          assert.equal(CONTEXTUAL_WORDS.has(kw), false);
        }
        for (const word of CONTEXTUAL_WORDS) {
          assert.equal(isValidIdentifier(word), false);
          assert.equal(CORE_KEYWORDS.has(word), false);
        }
      });

      it("[TC-10.1-02] [Valid] disambiguates multi-role connector `is` across variable declaration, variable mutation, shape declaration, `path ... is line`, `item ... is`, and `when`/`while` equality", () => {
        const res = parse(
          [
            "number N is 1",
            "N is 2",
            "shape S is square",
            "path P is line from (0, 0) to (10, 0)",
            "set Deck of S",
            "item 1 from Deck is S",
            "when N is 2 then",
            "\twait",
            "while N is 2",
            "\tN is 3",
          ].join("\n"),
        );
        assert.deepEqual(res.diagnostics, []);
        assert.equal(res.ast?.statements.length, 8);
      });

      it("[TC-10.1-03] [Valid] disambiguates multi-role connectors `in` (`in {duration}` vs. `while {Item} in {Set}`), `with` (inline props, animation modifiers, `concatenate ... with`, `activity`/`do ... with`), `from` (property reads, `random from`, `remove ... from`, `get ... from`, `line from`, `front/back from`, `along ... from`), `to` (`move/rotate/resize/recolor to`, `random ... to`, `add ... to`, `line/curve to`, `along ... to`), `of` (`operation/helper of`, `set ... of`, `group ... of`), and `at` (`position at`, `pivot at`, `start at`)", () => {
        const res = parse(
          [
            "number R is random from 1 to 10",
            "number C is operation of R + 1",
            'string J is concatenate "A", "B" with "-"',
            "shape A is square with position at (10, 20)",
            "shape B is circle",
            "set S of A",
            "add B to S",
            "remove A from S",
            "shape Pick is get 1 item from S",
            "group G of B",
            "path P is line from (0, 0) to (100, 0)",
            "path Q",
            "\tstart at (0, 0)",
            "\tline to (50, 0)",
            "activity Act with Target",
            "\tmove $Target 10 right in 1 seconds with ease",
            "do Act with B",
            "move B along P from 0 percent to 100 percent in 1 seconds",
            "resize B size 2 with pivot at up left",
            "B goes front from A",
            "while Item in S",
            "\twhen position horizontal from $Item is 0 then",
            "\t\twait",
          ].join("\n"),
        );
        assert.deepEqual(res.diagnostics, []);
      });
    });
  });

  describe("§10.2 Core Reserved Keywords (Exact 81-Keyword Catalog)", () => {
    describe("Rules 10.2.1–10.2.2: Exact 81-keyword catalog across all 6 categories and exclusion of retired `top` / `bottom`", () => {
      it("[TC-10.2-01] [Valid] recognizes all 13 Declarations & Types keywords (`shape`, `square`, `rectangle`, `circle`, `triangle`, `oval`, `group`, `point`, `path`, `number`, `string`, `set`, `activity`)", () => {
        assert.equal(CAT_DECLARATIONS_TYPES.length, 13);
        for (const kw of CAT_DECLARATIONS_TYPES) {
          assert.equal(CORE_KEYWORDS.has(kw), true);
          assert.equal(tokenizeWithDiagnostics(kw).tokens[0]?.type, "KW_CORE");
        }
      });

      it("[TC-10.2-02] [Valid] recognizes all 19 Connectors, Assignment & Helpers keywords (`is`, `of`, `at`, `with`, `have`, `contains`, `from`, `to`, `in`, `none`, `current`, `random`, `operation`, `concatenate`, `do`, `add`, `remove`, `get`, `item`)", () => {
        assert.equal(CAT_CONNECTORS_HELPERS.length, 19);
        for (const kw of CAT_CONNECTORS_HELPERS) {
          assert.equal(CORE_KEYWORDS.has(kw), true);
          assert.equal(tokenizeWithDiagnostics(kw).tokens[0]?.type, "KW_CORE");
        }
      });

      it("[TC-10.2-03] [Valid] recognizes all 11 Properties & Read-Only Sub-Properties keywords (`border`, `text`, `background`, `position`, `color`, `weight`, `format`, `horizontal`, `vertical`, `width`, `height`)", () => {
        assert.equal(CAT_PROPERTIES.length, 11);
        for (const kw of CAT_PROPERTIES) {
          assert.equal(CORE_KEYWORDS.has(kw), true);
          assert.equal(tokenizeWithDiagnostics(kw).tokens[0]?.type, "KW_CORE");
        }
      });

      it("[TC-10.2-04] [Valid] recognizes all 22 Animations, Paths, Layering & Compass/Directions keywords (`move`, `resize`, `rotate`, `recolor`, `wait`, `async`, `along`, `draw`, `erase`, `line`, `curve`, `start`, `via`, `close`, `goes`, `front`, `back`, `up`, `down`, `center`, `left`, `right`)", () => {
        assert.equal(CAT_ANIMATIONS_PATHS_LAYERING.length, 22);
        for (const kw of CAT_ANIMATIONS_PATHS_LAYERING) {
          assert.equal(CORE_KEYWORDS.has(kw), true);
          assert.equal(tokenizeWithDiagnostics(kw).tokens[0]?.type, "KW_CORE");
        }
      });

      it("[TC-10.2-05] [Valid] recognizes all 5 Units keywords (`milliseconds`, `seconds`, `minutes`, `deg`, `rad`)", () => {
        assert.equal(CAT_UNITS.length, 5);
        for (const kw of CAT_UNITS) {
          assert.equal(CORE_KEYWORDS.has(kw), true);
          assert.equal(tokenizeWithDiagnostics(kw).tokens[0]?.type, "KW_CORE");
        }
      });

      it("[TC-10.2-06] [Valid] recognizes all 11 Control Flow & Logic keywords (`when`, `then`, `else`, `while`, `and`, `or`, `not`, `greater`, `less`, `equals`, `than`) and verifies exact total catalog cardinality of 81 unique keywords", () => {
        assert.equal(CAT_CONTROL_LOGIC.length, 11);
        for (const kw of CAT_CONTROL_LOGIC) {
          assert.equal(CORE_KEYWORDS.has(kw), true);
          assert.equal(tokenizeWithDiagnostics(kw).tokens[0]?.type, "KW_CORE");
        }
        const all = new Set([
          ...CAT_DECLARATIONS_TYPES,
          ...CAT_CONNECTORS_HELPERS,
          ...CAT_PROPERTIES,
          ...CAT_ANIMATIONS_PATHS_LAYERING,
          ...CAT_UNITS,
          ...CAT_CONTROL_LOGIC,
        ]);
        assert.equal(all.size, 81);
        assert.equal(CORE_KEYWORDS.size, 81);
      });

      it("[TC-10.2-07] [SyntaxError] rejects every one of the 81 lowercase reserved keywords when placed in a custom `{Identifier}` slot, while accepting its initial-uppercase counterpart (`Activity`, `Add`, ..., `With`) as a valid `IDENT`", () => {
        for (const kw of CORE_KEYWORDS) {
          assert.equal(parse(`number ${kw} is 1`).ast, null, `Expected rejection for reserved name: ${kw}`);
          const upper = kw[0]!.toUpperCase() + kw.slice(1);
          const tok = tokenizeWithDiagnostics(upper);
          assert.deepEqual(tok.diagnostics, []);
          assert.equal(tok.tokens[0]?.type, "IDENT");
        }
      });

      it("[TC-10.2-08] [SyntaxError] confirms retired keywords `top` and `bottom` are absent from the 81-keyword set and rejected everywhere with an `up` / `down` fixTip", () => {
        for (const retired of ["top", "bottom"]) {
          assert.equal(CORE_KEYWORDS.has(retired), false);
          assert.equal(CONTEXTUAL_WORDS.has(retired), false);
          const { diagnostics } = tokenizeWithDiagnostics(`Card have anchor ${retired} left`);
          const diag = diagnostics.find((d) => d.code === "E_LEX_LOWER_IDENT");
          assert.ok(diag);
          const combined = `${diag.message} ${diag.fixTip ?? ""}`.toLowerCase();
          assert.ok(combined.includes("up") && combined.includes("down"));
        }
      });
    });
  });

  describe("§10.3 Additional Contextual Words (§10.3 Catalog)", () => {
    describe("Rule 10.3.1: Contextual recognition of all 41 §10.3 property, modifier, curve, format, and math-helper words", () => {
      it("[TC-10.3-01] [Valid] recognizes all 10 Geometry & Read-Only Property contextual words (`anchor`, `orientation`, `size`, `length`, `radius`, `hypotenuse`, `adjacent`, `opposite`, `major`, `minor`)", () => {
        for (const w of [
          "anchor",
          "orientation",
          "size",
          "length",
          "radius",
          "hypotenuse",
          "adjacent",
          "opposite",
          "major",
          "minor",
        ]) {
          assert.equal(CONTEXTUAL_WORDS.has(w), true);
          assert.equal(tokenizeWithDiagnostics(w).tokens[0]?.type, "KW_CTX");
        }
      });

      it("[TC-10.3-02] [Valid] recognizes all 5 Animation Modifiers & Units (`offset`, `pivot`, `percent`, `reverse`, `facing`) and all 5 Transition Curves (`linear`, `ease`, `ease-in`, `ease-out`, `ease-in-out`)", () => {
        for (const w of [
          "offset",
          "pivot",
          "percent",
          "reverse",
          "facing",
          "linear",
          "ease",
          "ease-in",
          "ease-out",
          "ease-in-out",
        ]) {
          assert.equal(CONTEXTUAL_WORDS.has(w), true);
          assert.equal(tokenizeWithDiagnostics(w).tokens[0]?.type, "KW_CTX");
        }
      });

      it("[TC-10.3-03] [Valid] recognizes all 8 Text & Stroke Format words (`normal`, `bold`, `italics`, `underline`, `style`, `solid`, `dashed`, `dotted`) and all 13 Math Calculation Helpers (`sin`, `cos`, `tan`, `pow`, `sqrt`, `log`, `log10`, `abs`, `round`, `floor`, `ceil`, `min`, `max`), totaling 41 §10.3 contextual words", () => {
        const formatAndMath = [
          "normal",
          "bold",
          "italics",
          "underline",
          "style",
          "solid",
          "dashed",
          "dotted",
          "sin",
          "cos",
          "tan",
          "pow",
          "sqrt",
          "log",
          "log10",
          "abs",
          "round",
          "floor",
          "ceil",
          "min",
          "max",
        ];
        assert.equal(formatAndMath.length, 21);
        for (const w of formatAndMath) {
          assert.equal(CONTEXTUAL_WORDS.has(w), true);
          assert.equal(tokenizeWithDiagnostics(w).tokens[0]?.type, "KW_CTX");
        }
        assert.equal(CONTEXTUAL_WORDS.size, 41);
      });

      it("[TC-10.3-04] [Valid] allows capitalized counterparts (`Anchor`, `Size`, `Length`, `Linear`, `Bold`, `Dashed`, `Sin`, `Min`, `Max`) as user-defined identifiers in every expression context", () => {
        const res = parse(
          [
            "number Anchor is 1",
            "number Size is 2",
            "number Length is 3",
            "number Linear is 4",
            "number Bold is 5",
            "number Dashed is 6",
            "number Sin is 7",
            "number Min is 8",
            "number Max is 9",
            "number Total is operation of Anchor + Size + Length + Linear + Bold + Dashed + Sin + Min + Max",
          ].join("\n"),
        );
        assert.deepEqual(res.diagnostics, []);
      });

      it("[TC-10.3-05] [SyntaxError] rejects unknown lowercase words outside the §10.2 core + §10.3 contextual vocabulary (`foobar`, `circle2`, `ease-both`)", () => {
        for (const bad of ["foobar", "circle2", "ease-both"]) {
          const { diagnostics } = tokenizeWithDiagnostics(bad);
          assert.ok(diagnostics.some((d) => d.code === "E_LEX_LOWER_IDENT"));
        }
      });
    });
  });

  describe("§10.4 Master Instruction Pattern Summary (Grammar Families 1–7)", () => {
    describe("Rules 10.4.1–10.4.7: Full parser conformance across all 7 consolidated instruction pattern groups", () => {
      it("[TC-10.4-01] [Valid] parses Pattern Group 1 (Variables, Reassignment, `random`, `concatenate`, `operation of`, unary and variadic math helpers) into typed AST nodes", () => {
        const res = parse(
          [
            "number Count is 10",
            'string Label is "Start"',
            "number Drift is random from -5.5 to 5.5",
            'string Joined is concatenate "Stage", $Count with ": "',
            "number Calc is operation of (Count + 10 * 2) - 4",
            "number Wave is sin of 45deg",
            "number Smallest is min of 1, 5, -2",
            "Count is 25",
          ].join("\n"),
        );
        assert.deepEqual(res.diagnostics, []);
        assert.equal(res.ast?.statements.length, 8);
      });

      it("[TC-10.4-02] [Valid] parses Pattern Group 2 (`shape ... is ... [with ...]`, `{Target} have ...`, `{Target} have none ...`, `{Target} contains ...`)", () => {
        const res = parse(
          [
            'shape S1 is square with length 80, border "#0343da" color and 2 weight',
            'S1 have background "#234211" color, position at (10, 200)',
            "S1 have none border, none anchor",
            'S1 contains "Banner"',
          ].join("\n"),
        );
        assert.deepEqual(res.diagnostics, []);
        assert.deepEqual(
          res.ast?.statements.map((s) => s.kind),
          ["shapeDecl", "have", "have", "contains"],
        );
      });

      it("[TC-10.4-03] [Valid] parses Pattern Group 3 (`[async]` `move` delta / `to`, `rotate` delta / `to`, `resize` geometry / `size` / `to`, `recolor` literal / `to`, and `wait` / `wait {t} {u}` / `wait async`)", () => {
        const res = parse(
          [
            "move Box 20 up and 10 left in 1 seconds with ease-out",
            "async move Box to Target with 10 up offset",
            "rotate Box 45deg right",
            "rotate Box to Target",
            "resize Box length 1.5",
            "resize Box size 150 percent with pivot at up left",
            "resize Box size to Banner",
            'recolor Box background "#ff0000"',
            "recolor Box border to Other",
            "wait",
            "wait 250 milliseconds",
            "wait async",
          ].join("\n"),
        );
        assert.deepEqual(res.diagnostics, []);
        assert.equal(res.ast?.statements.length, 12);
      });

      it("[TC-10.4-04] [Valid] parses Pattern Group 4 (`when {condition} then` with optional `else`, and conditional `while {condition}`)", () => {
        const res = parse(
          [
            "when position vertical from Box is 10 then",
            "\tmove Box 10 right",
            "else",
            "\tmove Box 10 left",
            "while size width from Box is less than 200",
            "\tresize Box size 1.1",
          ].join("\n"),
        );
        assert.deepEqual(res.diagnostics, []);
        assert.deepEqual(
          res.ast?.statements.map((s) => s.kind),
          ["when", "while"],
        );
      });

      it("[TC-10.4-05] [Valid] parses Pattern Group 5 (`set ... of`, `add`/`remove`, typed & untyped `get {index} item from`, `item {index} from ... is`, `while {Local} in {Set}`, `activity`, and `do`)", () => {
        const res = parse(
          [
            "set Deck of S1, S2",
            "add S3 to Deck",
            "remove S1 from Deck",
            "shape TopCard is get 1 item from Deck",
            "TopCard is get 2 item from Deck",
            "item 1 from Deck is S4",
            "while Item in Deck",
            "\tmove $Item 10 up",
            "activity Shift with Target, Delta",
            "\tmove $Target $Delta right",
            "do Shift with S1, 10",
          ].join("\n"),
        );
        assert.deepEqual(res.diagnostics, []);
        assert.equal(res.ast?.statements.length, 9);
      });

      it("[TC-10.4-06] [Valid] parses Pattern Group 6 (`{Element} goes {front | back} [from {Ref}]`, `have {front | back}`, `group ... of ... [with ...]`, group `add`/`remove`)", () => {
        const res = parse(
          [
            'group Car of S1, S2 with border "#94a3b8" color and 2 weight',
            "Car goes front from S3",
            "S3 have back",
            "add S4 to Car",
            "remove S1 from Car",
          ].join("\n"),
        );
        assert.deepEqual(res.diagnostics, []);
        assert.equal(res.ast?.statements.length, 5);
      });

      it("[TC-10.4-07] [Valid] parses Pattern Group 7 (`point ... is`, single-line `path ... is line`, multi-segment `path` block, `[async] draw`, `[async] erase`, and `[async] move ... along`)", () => {
        const res = parse(
          [
            "point Origin is up left",
            "path Ruler is line from (0, 0) to (180, 0)",
            "path Trail with none draw",
            "\tstart at Origin",
            "\tline to (100, 80)",
            "\tcurve to (200, 20) via (160, 80)",
            "\tclose",
            "async draw Trail in 2 seconds",
            "erase Trail in 500 milliseconds",
            "async move Orb along Trail with facing and reverse",
          ].join("\n"),
        );
        assert.deepEqual(res.diagnostics, []);
        assert.deepEqual(
          res.ast?.statements.map((s) => s.kind),
          ["pointDecl", "pathLineDecl", "pathBlockDecl", "draw", "erase", "moveAlong"],
        );
      });
    });
  });
});
