/**
 * Classified Unit Suite — Lexer & Parser Public API, Error Recovery & Scope Boundaries
 * Target Core Modules: src/lexer, src/parser, src/diagnostics
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  CONTEXTUAL_WORDS,
  CORE_KEYWORDS,
  isValidIdentifier,
  parse,
  tokenizeWithDiagnostics,
  validate,
} from "../../dist/index.js";
import type { Diagnostic, Token, TokenType } from "../../dist/index.js";

function tokenSummary(tokens: Token[]): Array<[TokenType, string]> {
  return tokens.map((t) => [t.type, t.value]);
}

describe("Unit — Lexer & Parser API: Operator Tokenization, Recovery & Proposal Boundaries", () => {
  it("validates invalid identifier forms in isValidIdentifier", () => {
    for (const name of ["", "card", "square", "is", "_Card", "_x", "_", "1Card", "0", "My-Card", "My Card", "$Card", "Card!"]) {
      assert.equal(isValidIdentifier(name), false);
    }
  });

  it("tokenizes arithmetic punctuation and operator streams cleanly", () => {
    const { tokens, diagnostics } = tokenizeWithDiagnostics("(A + B - C * D / E % 2, 3)");
    assert.deepEqual(diagnostics, []);
    assert.deepEqual(tokenSummary(tokens), [
      ["LPAREN", "("],
      ["IDENT", "A"],
      ["PLUS", "+"],
      ["IDENT", "B"],
      ["MINUS", "-"],
      ["IDENT", "C"],
      ["STAR", "*"],
      ["IDENT", "D"],
      ["SLASH", "/"],
      ["IDENT", "E"],
      ["PERCENT_OP", "%"],
      ["NUM", "2"],
      ["COMMA", ","],
      ["NUM", "3"],
      ["RPAREN", ")"],
      ["EOL", "\n"],
    ]);
  });

  it("rejects malformed angle suffixes and trailing unit typos without throwing", () => {
    for (const bad of ["45degs", "10radians", "45degx", "10px"]) {
      const { tokens, diagnostics } = tokenizeWithDiagnostics(`rotate Box ${bad} right`);
      assert.ok(diagnostics.length > 0);
      assert.ok(tokens.some((t) => t.type === "ERROR"));
    }
  });

  it("never throws on invalid characters and recovers to tokenize later lines", () => {
    const source = [
      "shape Box is square ; @ ~",
      "Box have border #12aabb color",
      "wait 1 seconds",
    ].join("\n");

    let result: { tokens: Token[]; diagnostics: Diagnostic[] } | undefined;
    assert.doesNotThrow(() => {
      result = tokenizeWithDiagnostics(source);
    });
    assert.ok(result);
    assert.ok(result.diagnostics.some((d) => d.code === "E_LEX_INVALID_CHAR" && d.line === 1));
    const line3 = result.tokens.filter((t) => t.line === 3);
    assert.deepEqual(tokenSummary(line3), [
      ["KW_CORE", "wait"],
      ["NUM", "1"],
      ["KW_CORE", "seconds"],
      ["EOL", "\n"],
    ]);
  });

  it("collects multiple condensed errors across lines identically in parse() and validate()", () => {
    const broken = [
      "shape card is square",
      "Box have border #12aabb color",
      "X is operation of 10 + 50 percent",
      "Box have anchor up down",
    ].join("\n");

    const parsed = parse(broken);
    const validated = validate(broken);
    assert.equal(parsed.ast, null);
    assert.deepEqual(parsed.diagnostics, validated);
    assert.ok(validated.length >= 4);
    assert.ok(validated.some((d) => d.code === "E_LEX_LOWER_IDENT" && d.line === 1));
    assert.ok(validated.some((d) => d.code === "E_SYN_DISALLOWED_PERCENT" && d.line === 3));
    assert.ok(validated.some((d) => d.code === "E_SYN_COMPASS_AXIS" && d.line === 4));
  });

  it("excludes out-of-scope Proposal-Line-Connectors and optional S1-S5 syntax from v0.1.0", () => {
    for (const excluded of ["connector", "elbow", "arrow", "both", "end"]) {
      assert.equal(CORE_KEYWORDS.has(excluded), false);
      assert.equal(CONTEXTUAL_WORDS.has(excluded), false);
    }

    for (const src of [
      "connector Link is line from Box1 to Box2",
      'Box have border color "#fff"',
      "when X is at least 5 then\n\twait",
      "shape A is item 1 from Deck",
      "number X is operation of sin(45deg)",
    ]) {
      const diags = validate(src);
      assert.ok(diags.length > 0, `Expected out-of-scope syntax to be rejected: ${src}`);
    }
  });
});
