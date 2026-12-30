/**
 * Section 1 Test Set — Lexical Structure & Formatting
 * Specification Reference: docs/01-Lexical-Structure.md (§§1.1–1.6)
 * Target Core Modules: src/lexer, src/parser, src/diagnostics
 *
 * Reconciled Suite Status (v0.1.0):
 * Combines implemented `[TC-01.*]` lexical & parser verification tests with
 * remaining `it.todo` specification templates for upcoming fixture authoring.
 *
 * ---------------------------------------------------------------------------
 * Rule Coverage Matrix (Chapter 1)
 * ---------------------------------------------------------------------------
 * - §1.1 Line Structure:
 *     One instruction per non-empty line; blank/CRLF lines; single-line `,` / `and`
 *     property bundling vs. separate `have` lines; rejection of `;`, `{}`, and
 *     multi-statement lines.
 * - §1.2 Indentation & Block Scopes:
 *     Tab-only (`\t`) block indentation (`when`, `else`, `while`, `activity`, `path`);
 *     1-tab-per-level `INDENT`, single/multi-level `DEDENT`, EOF implicit dedent;
 *     rejection of leading spaces, mixed tabs+spaces, over-indentation (`t > d + 1`),
 *     and orphan indentation after non-block lines.
 * - §1.3 Case Sensitivity:
 *     Strict lowercase reserved/contextual keywords vs. initial-uppercase `[A-Z]`
 *     custom identifiers (`is` vs. `Is`/`IS`; `square` vs. `Square`).
 * - §1.4 Identifiers (Custom Names):
 *     Pattern `[A-Z][A-Za-z0-9_]*` across all user-defined symbols (`PascalCase`,
 *     `Upper_snake_case`, single uppercase letters); rejection of `[a-z_]`, leading
 *     digits, hyphens, and non-ASCII characters; zero collision with lowercase syntax.
 * - §1.5 Literals (Strings, Colors, Numbers, Angles, Durations, Percentages):
 *     Mandatory `"..."` or `'...'` quotes (including `"#12aabb"`, `"rgb(...)"`,
 *     `"rgba(...)"`); `\` quote escapes; signed integers/decimals; attached `deg`/`rad`
 *     angle suffixes; space-separated `milliseconds`/`seconds`/`minutes` durations;
 *     space-separated `percent` tokens.
 * - §1.6 Comments:
 *     Single-line `#` full-line and trailing inline comments outside quotes; absence
 *     of multi-line block comments; `#` inside quoted HEX/text preserved literally.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  isValidIdentifier,
  parse,
  tokenize,
  tokenizeWithDiagnostics,
} from "../dist/index.js";
import type { Token, TokenType } from "../dist/index.js";

function tokenSummary(tokens: Token[]): Array<[TokenType, string]> {
  return tokens.map((t) => [t.type, t.value]);
}

describe("Section 1: Lexical Structure & Formatting (docs/01-Lexical-Structure.md)", () => {
  describe("§1.1 Line Structure", () => {
    /**
     * Rule 1.1.1 — One Instruction Per Non-Empty Line
     * Fixture: tests/fixtures/01-lexical/valid/one-step-per-line.aniproc
     * Fixture: tests/fixtures/01-lexical/invalid/semicolon-multi-statement.aniproc
     */
    describe("Rule 1.1.1: At most one instruction per non-empty line (no semicolons or braces)", () => {
      it("[TC-01.1-01] [Valid] tokenizes sequential single-instruction lines separated by LF (\\n) into discrete EOL-terminated statements", () => {
        const source = [
          "shape Card is square",
          'Card have border "#2ec111" color, position at (100, 200)',
          "move Card 20 up",
        ].join("\n");
        const { tokens, diagnostics } = tokenizeWithDiagnostics(source);
        assert.deepEqual(diagnostics, []);
        assert.equal(tokens.filter((t) => t.type === "EOL").length, 3);
        const parsed = parse(source);
        assert.deepEqual(parsed.diagnostics, []);
        assert.equal(parsed.ast?.statements.length, 3);
      });

      it("[TC-01.1-02] [Boundary] normalizes Windows CRLF (\\r\\n) line endings identically to Unix LF (\\n) without leaking \\r into tokens", () => {
        const lines = ["shape Box is square", "\tmove Box 10 right"];
        const lf = tokenize(lines.join("\n"));
        const crlf = tokenize(lines.join("\r\n"));
        const cr = tokenize(lines.join("\r"));
        assert.deepEqual(crlf, lf);
        assert.deepEqual(cr, lf);
        assert.equal(
          crlf.some((t) => t.value.includes("\r") || (t.raw ?? "").includes("\r")),
          false,
        );
      });

      it("[TC-01.1-03] [Boundary] accepts a single-line script at EOF without a trailing newline character", () => {
        const noTrailing = tokenize("shape Box is square");
        const withTrailing = tokenize("shape Box is square\n");
        assert.deepEqual(tokenSummary(noTrailing), tokenSummary(withTrailing));
        assert.equal(noTrailing.at(-1)?.type, "EOL");
      });

      it("[TC-01.1-04] [Boundary] ignores empty lines and blank lines between top-level instructions while preserving accurate 1-based line numbers", () => {
        const source = ["shape Box is square", "", "\t", "move Box 10 right"].join("\n");
        const { tokens, diagnostics } = tokenizeWithDiagnostics(source);
        assert.deepEqual(diagnostics, []);
        const moveTok = tokens.find((t) => t.value === "move");
        assert.ok(moveTok);
        assert.equal(moveTok.line, 4);
        assert.equal(moveTok.column, 1);
      });

      it("[TC-01.1-05] [SyntaxError] rejects semicolon-separated instructions on one line (`shape A is square; move A 10 up`) with a one-step-per-line fixTip", () => {
        const res = tokenizeWithDiagnostics("shape A is square; move A 10 up");
        const diag = res.diagnostics.find((d) => d.code === "E_LEX_INVALID_CHAR");
        assert.ok(diag);
        assert.equal(diag.severity, "syntax");
        assert.equal(diag.line, 1);
        assert.ok(diag.fixTip && diag.fixTip.length > 0);
      });

      it.todo("[TC-01.1-06] [SyntaxError] rejects curly-brace block delimiters (`{` and `}`) anywhere outside quoted strings");
      it.todo("[TC-01.1-07] [SyntaxError] rejects two concatenated instructions on the same line without a newline (`shape A is square move A 10 up`)");
    });

    /**
     * Rule 1.1.2 — Multi-Property Single-Line Bundling vs. Multi-Line `have`
     * Fixture: tests/fixtures/01-lexical/valid/one-step-per-line.aniproc
     */
    describe("Rule 1.1.2: Multi-property declarations stay on one line via `,` and `and` (no implicit multiline continuation)", () => {
      it.todo("[TC-01.1-08] [Valid] keeps comma-separated and `and`-bundled property clauses on a single logical instruction line");
      it.todo("[TC-01.1-09] [Valid] parses equivalent multi-line styling when split across separate `have` lines");
      it.todo("[TC-01.1-10] [SyntaxError] rejects a trailing comma at EOL attempting to wrap property assignments onto the next line");
      it.todo("[TC-01.1-11] [SyntaxError] rejects a trailing `and` at EOL attempting to continue an instruction across a line break");
    });
  });

  describe("§1.2 Indentation & Block Scopes", () => {
    /**
     * Rule 1.2.1 — Tab-Only Indentation Character
     * Fixture: tests/fixtures/01-lexical/valid/tab-nested-blocks.aniproc
     * Fixture: tests/fixtures/01-lexical/invalid/space-indentation.aniproc
     */
    describe("Rule 1.2.1: Tabs (`\\t`) are the sole valid indentation character (spaces rejected)", () => {
      it("[TC-01.2-01] [Valid] emits INDENT when a line inside `when`, `else`, `while`, `activity`, or `path` begins with exactly one `\\t`", () => {
        const { tokens, diagnostics } = tokenizeWithDiagnostics("when X is 1 then\n\tmove Box 10 right");
        assert.deepEqual(diagnostics, []);
        assert.ok(tokens.some((t) => t.type === "INDENT" && t.line === 2));
      });

      it("[TC-01.2-02] [SyntaxError] rejects space-indented block lines (`    move Card 10 up`) with severity `syntax` and a Tab-key fixTip", () => {
        const { diagnostics } = tokenizeWithDiagnostics("when X is 1 then\n    move Card 10 up");
        const diag = diagnostics.find((d) => d.code === "E_LEX_SPACE_INDENT");
        assert.ok(diag);
        assert.equal(diag.severity, "syntax");
        assert.equal(diag.line, 2);
        assert.ok((diag.fixTip ?? "").toLowerCase().includes("tab"));
      });

      it.todo("[TC-01.2-03] [SyntaxError] rejects single leading space at beginning of a top-level line (` shape Card is square`)");

      it("[TC-01.2-04] [SyntaxError] rejects mixed tab-then-space indentation (`\\t move Card 10 up`) at beginning of line", () => {
        const { diagnostics } = tokenizeWithDiagnostics("when X is 1 then\n\t move Card 10 up");
        assert.ok(diagnostics.some((d) => d.code === "E_LEX_SPACE_INDENT" && d.line === 2));
      });

      it.todo("[TC-01.2-05] [SyntaxError] rejects mixed space-then-tab indentation (` \\tmove Card 10 up`) at beginning of line");

      it("[TC-01.2-06] [Boundary] allows standard ASCII spaces between tokens after the first non-whitespace token on an indented line", () => {
        const { tokens, diagnostics } = tokenizeWithDiagnostics("when X is 1 then\n\tmove   Card   10   up");
        assert.deepEqual(diagnostics, []);
        assert.deepEqual(
          tokenSummary(tokens.filter((t) => t.line === 2)),
          [
            ["INDENT", "\t"],
            ["KW_CORE", "move"],
            ["IDENT", "Card"],
            ["NUM", "10"],
            ["KW_CORE", "up"],
            ["EOL", "\n"],
            ["DEDENT", ""],
          ],
        );
      });
    });

    /**
     * Rule 1.2.2 — Block Nesting Depth Increments & Dedent Closures
     * Fixture: tests/fixtures/01-lexical/valid/tab-nested-blocks.aniproc
     * Fixture: tests/fixtures/01-lexical/invalid/over-indented-block.aniproc
     */
    describe("Rule 1.2.2: Exact +1 tab per block nesting level and clean single/multi-level dedent", () => {
      it.todo("[TC-01.2-07] [Valid] tracks multi-level nesting (1 tab, 2 tabs, 3 tabs) across nested `when`/`else`/`while` inside `activity`");

      it("[TC-01.2-08] [Valid] emits a single DEDENT token when indentation decreases by 1 tab level (e.g., from `when` body to matching `else`)", () => {
        const source = ["when X is 1 then", "\tmove Box 10 right", "else", "\tmove Box 10 left"].join("\n");
        const { tokens, diagnostics } = tokenizeWithDiagnostics(source);
        assert.deepEqual(diagnostics, []);
        const elseIdx = tokens.findIndex((t) => t.value === "else");
        assert.ok(elseIdx > 0);
        assert.equal(tokens[elseIdx - 1]?.type, "DEDENT");
      });

      it.todo("[TC-01.2-09] [Boundary] emits multiple consecutive DEDENT tokens when jumping directly from depth 3 back to top-level depth 0");

      it("[TC-01.2-10] [Boundary] flushes all remaining open INDENT scopes as implicit DEDENT tokens at EOF", () => {
        const source = ["while X is less than 10", "\twhen Y is 1 then", "\t\tmove Box 1 down"].join("\n");
        const { tokens, diagnostics } = tokenizeWithDiagnostics(source);
        assert.deepEqual(diagnostics, []);
        assert.deepEqual(tokenSummary(tokens.slice(-3)), [
          ["EOL", "\n"],
          ["DEDENT", ""],
          ["DEDENT", ""],
        ]);
      });

      it("[TC-01.2-11] [Boundary] ignores blank lines and tab-only/comment-only lines inside an indented block without prematurely closing the block", () => {
        const source = [
          "when X is 1 then",
          "",
          "   ",
          "\t\t",
          "# top-level comment inside indented block",
          "\t# indented comment",
          "\tmove Box 10 right",
          "",
          "\tmove Box 10 down",
        ].join("\n");
        const { tokens, diagnostics } = tokenizeWithDiagnostics(source);
        assert.deepEqual(diagnostics, []);
        assert.equal(tokens.filter((t) => t.type === "INDENT").length, 1);
        assert.equal(tokens.filter((t) => t.type === "DEDENT").length, 1);
      });

      it("[TC-01.2-12] [SyntaxError] rejects over-indentation jumping more than +1 tab after a block header (e.g., depth 0 directly to `\\t\\t`)", () => {
        const { diagnostics } = tokenizeWithDiagnostics("when X is 1 then\n\t\tmove Box 10 right");
        const diag = diagnostics.find((d) => d.code === "E_LEX_BAD_INDENT");
        assert.ok(diag);
        assert.equal(diag.line, 2);
        assert.equal(diag.severity, "syntax");
      });

      it("[TC-01.2-13] [SyntaxError] rejects unexpected tab indentation on a line that does not follow a block-opening header", () => {
        const parsed = parse("shape Box is square\n\tmove Box 10 right");
        assert.equal(parsed.ast, null);
        assert.ok(parsed.diagnostics.some((d) => d.code === "E_SYN_UNEXPECTED_INDENT" && d.line === 2));
      });
    });
  });

  describe("§1.3 Case Sensitivity", () => {
    /**
     * Rule 1.3.1 — Strict Lowercase Built-in Words vs. Initial-Uppercase Custom Names
     * Fixture: tests/fixtures/01-lexical/valid/case-distinct-identifiers.aniproc
     * Fixture: tests/fixtures/01-lexical/invalid/capitalized-keyword-and-shape-kind.aniproc
     */
    describe("Rule 1.3.1: Built-in keywords and contextual words are strictly lowercase; uppercase starts custom names", () => {
      it("[TC-01.3-01] [Valid] classifies lowercase `is`, `with`, `have`, `move`, `when`, `while`, `square`, `size`, `min` as built-in syntax tokens", () => {
        const { tokens, diagnostics } = tokenizeWithDiagnostics("is with have move when while square size min");
        assert.deepEqual(diagnostics, []);
        assert.deepEqual(tokenSummary(tokens), [
          ["KW_CORE", "is"],
          ["KW_CORE", "with"],
          ["KW_CORE", "have"],
          ["KW_CORE", "move"],
          ["KW_CORE", "when"],
          ["KW_CORE", "while"],
          ["KW_CORE", "square"],
          ["KW_CTX", "size"],
          ["KW_CTX", "min"],
          ["EOL", "\n"],
        ]);
      });

      it("[TC-01.3-02] [Valid] classifies capitalized lookalikes `Is`, `IS`, `Move`, `With`, `Have`, `When`, `While` as user `IDENT` tokens", () => {
        const { tokens, diagnostics } = tokenizeWithDiagnostics("Is IS Move With Have When While");
        assert.deepEqual(diagnostics, []);
        assert.deepEqual(tokenSummary(tokens), [
          ["IDENT", "Is"],
          ["IDENT", "IS"],
          ["IDENT", "Move"],
          ["IDENT", "With"],
          ["IDENT", "Have"],
          ["IDENT", "When"],
          ["IDENT", "While"],
          ["EOL", "\n"],
        ]);
      });

      it.todo("[TC-01.3-03] [SyntaxError] rejects capitalized statement verbs (`Shape Box is square`, `Move Box 10 up`, `WHEN X is 1 then`) with lowercase keyword fixTip");
      it.todo("[TC-01.3-04] [SyntaxError] rejects capitalized shape type `shape Box is Square` because `Square` is a custom `IDENT`, providing `shape Box is square` fixTip");
      it.todo("[TC-01.3-05] [SyntaxError] rejects uppercase unit/curve spellings (`10DEG`, `2 Seconds`, `EASE-OUT`, `50 Percent`)");
    });
  });

  describe("§1.4 Identifiers (Custom Names)", () => {
    /**
     * Rule 1.4.1 — Pattern `[A-Z][A-Za-z0-9_]*` Across All Named Entities
     * Fixture: tests/fixtures/01-lexical/valid/case-distinct-identifiers.aniproc
     * Fixture: tests/fixtures/01-lexical/invalid/lowercase-and-hyphen-identifiers.aniproc
     */
    describe("Rule 1.4.1: Initial uppercase ASCII `[A-Z]` followed by `[A-Za-z0-9_]*`", () => {
      it("[TC-01.4-01] [Valid] accepts PascalCase identifiers (`MyShape2`, `CustomNumber`, `ShapesCollection`, `AlignShapes`)", () => {
        for (const name of ["MyShape2", "CustomNumber", "ShapesCollection", "AlignShapes"]) {
          assert.equal(isValidIdentifier(name), true);
          const { tokens, diagnostics } = tokenizeWithDiagnostics(name);
          assert.deepEqual(diagnostics, []);
          assert.equal(tokens[0]?.type, "IDENT");
        }
      });

      it("[TC-01.4-02] [Valid] accepts Upper_snake_case and all-caps identifiers (`My_shape1`, `A_circle`, `MAX_STEP_2`)", () => {
        for (const name of ["My_shape1", "A_circle", "MAX_STEP_2"]) {
          assert.equal(isValidIdentifier(name), true);
          const { tokens, diagnostics } = tokenizeWithDiagnostics(name);
          assert.deepEqual(diagnostics, []);
          assert.equal(tokens[0]?.type, "IDENT");
        }
      });

      it("[TC-01.4-03] [Boundary] accepts single-character uppercase identifiers (`A`, `X`, `Z`) and trailing underscores/digits (`A_`, `P0`)", () => {
        for (const name of ["A", "X", "Z", "A_", "P0"]) {
          assert.equal(isValidIdentifier(name), true);
          const { tokens, diagnostics } = tokenizeWithDiagnostics(name);
          assert.deepEqual(diagnostics, []);
          assert.equal(tokens[0]?.type, "IDENT");
        }
      });

      it.todo("[TC-01.4-04] [Valid] enforces `[A-Z][A-Za-z0-9_]*` uniformly on shapes, groups, points, paths, numbers, strings, sets, activities, parameters, and `while ... in` variables");

      it("[TC-01.4-05] [SyntaxError] rejects lowercase-initial identifiers (`shape card is square`, `number count is 1`, `while item in Cards`) with initial-capital fixTip", () => {
        for (const src of ["shape card is square", "number count is 1", "while item in Cards\n\twait"]) {
          const parsed = parse(src);
          assert.equal(parsed.ast, null);
          const diag = parsed.diagnostics[0];
          assert.ok(diag, `Expected syntax diagnostic for ${src}`);
          assert.equal(diag.severity, "syntax");
          assert.ok(diag.fixTip && diag.fixTip.length > 0);
        }
      });

      it("[TC-01.4-06] [SyntaxError] rejects underscore-initial identifiers (`shape _Card is square`, `number _temp is 0`)", () => {
        for (const src of ["shape _Card is square", "number _temp is 0"]) {
          const { diagnostics } = tokenizeWithDiagnostics(src);
          assert.ok(diagnostics.some((d) => d.code === "E_LEX_LOWER_IDENT"));
        }
      });

      it.todo("[TC-01.4-07] [SyntaxError] rejects digit-initial identifiers (`shape 1Card is square`, `number 2ndSpot is 10`)");
      it.todo("[TC-01.4-08] [SyntaxError] rejects hyphenated custom identifiers (`shape Blue-Card is square`) while keeping lowercase `ease-in-out` as a curve keyword");
      it.todo("[TC-01.4-09] [SyntaxError] rejects non-ASCII / accented initial letters (`shape Árbol is circle`) outside `[A-Z]`");
    });

    /**
     * Rule 1.4.2 — Zero Keyword Collisions in Bare Identifier Contexts
     * Fixture: tests/fixtures/01-lexical/valid/case-distinct-identifiers.aniproc
     */
    describe("Rule 1.4.2: Zero keyword collisions when referencing bare `[A-Z]` identifiers", () => {
      it.todo("[TC-01.4-10] [Valid] resolves bare identifiers `Size`, `Min`, `Max`, `Sin`, `Length`, `Down`, `Center` unambiguously inside `operation of` formulas");
      it.todo("[TC-01.4-11] [Valid] resolves bare identifiers `Position`, `Width`, `Front`, `Back`, `Anchor` unambiguously on either side of `when`/`while` conditions");
      it.todo("[TC-01.4-12] [Valid] distinguishes named `point` `Center` or `Up` from lowercase compass landmarks `center` and `up` inside `path` steps");
    });
  });

  describe("§1.5 Literals (Strings, Colors, Numbers, Angles, Durations, Percentages)", () => {
    /**
     * Rule 1.5.1 — String Literals & Quoted Color Values
     * Fixture: tests/fixtures/01-lexical/valid/literals-and-escapes.aniproc
     * Fixture: tests/fixtures/01-lexical/invalid/unquoted-hex-and-bad-literals.aniproc
     */
    describe("Rule 1.5.1: Double- and single-quoted string literals, color strings, and `\\` escapes", () => {
      it("[TC-01.5-01] [Valid] tokenizes double-quoted (`\"Hello, world!\"`) and single-quoted (`'Welcome to Aniproc'`) string literals", () => {
        const source = ['string A is "Hello, world!"', "string B is 'Welcome to Aniproc'"].join("\n");
        const { tokens, diagnostics } = tokenizeWithDiagnostics(source);
        assert.deepEqual(diagnostics, []);
        const strs = tokens.filter((t) => t.type === "STR").map((t) => t.value);
        assert.deepEqual(strs, ["Hello, world!", "Welcome to Aniproc"]);
      });

      it.todo("[TC-01.5-02] [Boundary] tokenizes empty strings (`\"\"` and `''`) with decoded value length 0");

      it("[TC-01.5-03] [Valid] tokenizes quoted HEX (`\"#12aabb\"`), RGB (`\"rgb(10, 20, 30)\"`), and RGBA (`\"rgba(10, 20, 30, 0.1)\"`) color literals as strings", () => {
        const source = '"#12aabb" "rgb(10, 20, 30)" "rgba(10, 20, 30, 0.1)"';
        const { tokens, diagnostics } = tokenizeWithDiagnostics(source);
        assert.deepEqual(diagnostics, []);
        assert.deepEqual(
          tokens.filter((t) => t.type === "STR").map((t) => t.value),
          ["#12aabb", "rgb(10, 20, 30)", "rgba(10, 20, 30, 0.1)"],
        );
      });

      it("[TC-01.5-04] [Valid] unescapes backslash-escaped quotes (`\\\"` inside double quotes, `\\'` inside single quotes) and escaped backslashes (`\\\\`)", () => {
        const source = [
          String.raw`string C is "She said \"Hello\"!"`,
          String.raw`string D is 'It\'s fine\\ok\n\t!'`,
        ].join("\n");
        const { tokens, diagnostics } = tokenizeWithDiagnostics(source);
        assert.deepEqual(diagnostics, []);
        assert.deepEqual(
          tokens.filter((t) => t.type === "STR").map((t) => t.value),
          ['She said "Hello"!', "It's fine\\ok\n\t!"],
        );
      });

      it.todo("[TC-01.5-05] [Valid] allows unescaped single quotes inside double-quoted strings and unescaped double quotes inside single-quoted strings");

      it("[TC-01.5-06] [SyntaxError] rejects unquoted HEX color `Card have border #12aabb color` (where `#` begins a comment) with a put-quotes-around-color fixTip", () => {
        const parsed = parse("Card have border #12aabb color");
        assert.equal(parsed.ast, null);
        assert.ok(parsed.diagnostics.length > 0);
        const diag = parsed.diagnostics[0];
        assert.ok(diag);
        assert.equal(diag.severity, "syntax");
        assert.ok(diag.fixTip && diag.fixTip.length > 0);
      });

      it.todo("[TC-01.5-07] [SyntaxError] rejects unquoted RGB/word colors (`Card have background red color` or `rgb(10, 20, 30)` without quotes)");

      it("[TC-01.5-08] [SyntaxError] rejects unterminated string literals reaching EOL or EOF (including trailing `\\\"` before EOL)", () => {
        for (const bad of ['string Bad is "unterminated\nstring Ok is "ok"', "string S is 'abc\\", 'string S is "abc\\"']) {
          const { diagnostics } = tokenizeWithDiagnostics(bad);
          assert.ok(
            diagnostics.some((d) => d.code === "E_LEX_UNTERMINATED_STRING" && d.line === 1),
            `Expected E_LEX_UNTERMINATED_STRING for: ${bad}`,
          );
        }
      });

      it.todo("[TC-01.5-09] [SyntaxError] rejects raw multiline string literals spanning an unescaped newline");
    });

    /**
     * Rule 1.5.2 — Numeric, Angle, Duration & Percentage Tokens
     * Fixture: tests/fixtures/01-lexical/valid/literals-and-escapes.aniproc
     * Fixture: tests/fixtures/01-lexical/invalid/unquoted-hex-and-bad-literals.aniproc
     */
    describe("Rule 1.5.2: Signed numeric literals, attached `deg`/`rad` angles, durations, and `percent` tokens", () => {
      it("[TC-01.5-10] [Valid] tokenizes positive, zero, and negative integer and decimal literals (`0`, `10`, `-10`, `200`, `0.5`, `-12.75`)", () => {
        const { tokens, diagnostics } = tokenizeWithDiagnostics("0 10 -10 200 0.5 -12.75");
        assert.deepEqual(diagnostics, []);
        assert.deepEqual(tokenSummary(tokens), [
          ["NUM", "0"],
          ["NUM", "10"],
          ["NUM", "-10"],
          ["NUM", "200"],
          ["NUM", "0.5"],
          ["NUM", "-12.75"],
          ["EOL", "\n"],
        ]);
      });

      it.todo("[TC-01.5-11] [SyntaxError] rejects malformed numeric literals with leading/trailing/multiple decimal points (`.5`, `5.`, `1.2.3`)");

      it("[TC-01.5-12] [Valid] tokenizes attached degree and radian angle tokens (`0deg`, `10deg`, `-45deg`, `22.5deg`, `1.5rad`, `-3.14rad`)", () => {
        const { tokens, diagnostics } = tokenizeWithDiagnostics("0deg 10deg -45deg 22.5deg 1.5rad -3.14rad");
        assert.deepEqual(diagnostics, []);
        const angles = tokens.filter((t) => t.type === "ANGLE");
        assert.deepEqual(
          angles.map((a) => [a.value, a.unit, a.raw]),
          [
            ["0", "deg", "0deg"],
            ["10", "deg", "10deg"],
            ["-45", "deg", "-45deg"],
            ["22.5", "deg", "22.5deg"],
            ["1.5", "rad", "1.5rad"],
            ["-3.14", "rad", "-3.14rad"],
          ],
        );
      });

      it.todo("[TC-01.5-13] [SyntaxError] rejects detached angle units with whitespace (`rotate Box 10 deg left`) and unknown angle units (`10grad`, `10turn`)");
      it.todo("[TC-01.5-14] [Valid] tokenizes space-separated duration pairs for `milliseconds`, `seconds`, and `minutes` (`300 milliseconds`, `0.5 seconds`, `2 minutes`)");
      it.todo("[TC-01.5-15] [SyntaxError] rejects abbreviated, attached, or misspelled time units (`300ms`, `2s`, `1 sec`, `500 miliseconds`, `1 second`)");
      it.todo("[TC-01.5-16] [Valid] tokenizes space-separated percentage quantities (`0 percent`, `50 percent`, `150 percent`, `-10.5 percent`)");
      it.todo("[TC-01.5-17] [SyntaxError] rejects `%` symbol used as a percentage suffix (`50%`, `150%`) outside `operation of` modulo expressions");
    });
  });

  describe("§1.6 Comments", () => {
    /**
     * Rule 1.6.1 — Single-Line `#` Comments & Quoted `#` Isolation
     * Fixture: tests/fixtures/01-lexical/valid/comments-and-hex-colors.aniproc
     * Fixture: tests/fixtures/01-lexical/invalid/unquoted-hex-and-bad-literals.aniproc
     */
    describe("Rule 1.6.1: Unquoted `#` starts a single-line comment; no block comments; quoted `#` preserved", () => {
      it("[TC-01.6-01] [Valid] strips full-line `#` comments at top level and at any tab-indentation depth without emitting statement tokens", () => {
        const { tokens, diagnostics } = tokenizeWithDiagnostics("# top-level\n\t# indented\r\n# another");
        assert.deepEqual(tokens, []);
        assert.deepEqual(diagnostics, []);
      });

      it("[TC-01.6-02] [Valid] strips trailing `#` comments following a complete instruction up to EOL while preserving the preceding instruction", () => {
        const { tokens, diagnostics } = tokenizeWithDiagnostics("move Box 30 right # Glide to the right");
        assert.deepEqual(diagnostics, []);
        assert.deepEqual(tokenSummary(tokens), [
          ["KW_CORE", "move"],
          ["IDENT", "Box"],
          ["NUM", "30"],
          ["KW_CORE", "right"],
          ["EOL", "\n"],
        ]);
      });

      it.todo("[TC-01.6-03] [Boundary] handles an empty `#` at EOL or EOF (`shape Box is square #`) cleanly");

      it("[TC-01.6-04] [Valid] preserves `#` inside double-quoted and single-quoted strings (`\"#12aabb\"`, `'#ffcc00'`, `\"Issue #42\"`) followed by a trailing unquoted `#` comment", () => {
        const source =
          'Card have border "#12aabb" color, background \'#ffcc00\' color # inline comment with "Issue #42"';
        const { tokens, diagnostics } = tokenizeWithDiagnostics(source);
        assert.deepEqual(diagnostics, []);
        assert.deepEqual(
          tokens.filter((t) => t.type === "STR").map((t) => t.value),
          ["#12aabb", "#ffcc00"],
        );
      });

      it.todo("[TC-01.6-05] [SyntaxError] rejects C-style `/* ... */` and `//` comment syntax as invalid tokens (no multi-line block comments exist)");
    });
  });
});
