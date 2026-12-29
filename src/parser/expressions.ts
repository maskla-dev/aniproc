import { createSyntaxDiagnostic } from "../diagnostics/index.js";
import type {
  ArithExpr,
  AssignmentRhs,
  AtomicCondition,
  AxisSlotExpr,
  CompassExpr,
  ComparisonOp,
  ConditionChain,
  ConditionOperand,
  Diagnostic,
  MathHelperName,
  PointLiteralExpr,
  ScalarExpr,
  TargetExpr,
  Token,
  TokenType,
  ValueRef,
} from "../types.js";
import {
  emitDisallowedPercent,
  isCompassToken,
  validateCompassTokens,
} from "./validators.js";

export const MATH_HELPERS: ReadonlySet<string> = new Set([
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
]);

const TRIG_HELPERS: ReadonlySet<string> = new Set(["sin", "cos", "tan"]);
const SINGLE_ARG_HELPERS: ReadonlySet<string> = new Set([
  "sin",
  "cos",
  "tan",
  "sqrt",
  "log",
  "log10",
  "abs",
  "round",
  "floor",
  "ceil",
]);

const TIME_UNITS: ReadonlySet<string> = new Set([
  "milliseconds",
  "seconds",
  "minutes",
]);

const STYLE_OR_FORMAT_LITERALS: ReadonlySet<string> = new Set([
  "solid",
  "dashed",
  "dotted",
  "normal",
  "bold",
  "italics",
  "underline",
]);

const DIRECT_GEOMETRY_PROPS: ReadonlySet<string> = new Set([
  "length",
  "radius",
  "width",
  "height",
  "hypotenuse",
  "adjacent",
  "opposite",
  "major",
  "minor",
]);

export class LineCursor {
  private readonly tokens: readonly Token[];
  private pos = 0;
  public readonly line: number;

  public constructor(tokens: readonly Token[], line: number) {
    this.tokens = tokens;
    this.line = line;
  }

  public isAtEnd(): boolean {
    return this.pos >= this.tokens.length;
  }

  public peek(offset = 0): Token | undefined {
    return this.tokens[this.pos + offset];
  }

  public prev(): Token | undefined {
    return this.pos > 0 ? this.tokens[this.pos - 1] : undefined;
  }

  public advance(): Token | undefined {
    const tok = this.tokens[this.pos];
    if (tok !== undefined) {
      this.pos++;
    }
    return tok;
  }

  public matches(type: TokenType, value?: string): boolean {
    const tok = this.peek();
    if (!tok || tok.type !== type) {
      return false;
    }
    return value === undefined || tok.value === value;
  }

  public consumeIf(type: TokenType, value?: string): Token | undefined {
    if (this.matches(type, value)) {
      return this.advance();
    }
    return undefined;
  }

  public expect(
    type: TokenType,
    value: string | undefined,
    diagnostics: Diagnostic[],
    errorMsg?: string,
    fixTip?: string,
  ): Token | null {
    const tok = this.peek();
    if (tok && tok.type === type && (value === undefined || tok.value === value)) {
      return this.advance() ?? null;
    }
    const errTok = tok ?? this.prev();
    const line = errTok ? errTok.line : this.line;
    const col = errTok ? errTok.column : 1;
    if (!tok || tok.type !== "ERROR") {
      diagnostics.push(
        createSyntaxDiagnostic("E_SYN_UNEXPECTED_TOKEN", line, {
          column: col,
          message:
            errorMsg ??
            (value !== undefined
              ? `Expected '${value}' on this line.`
              : `Unexpected or missing value on this line.`),
          fixTip,
        }),
      );
    }
    return null;
  }

  public remainingTokens(): Token[] {
    const rest = this.tokens.slice(this.pos);
    this.pos = this.tokens.length;
    return rest;
  }

  public getPosition(): number {
    return this.pos;
  }

  public setPosition(pos: number): void {
    this.pos = pos;
  }
}

export function unexpectedAt(
  cursor: LineCursor,
  diagnostics: Diagnostic[],
  message: string,
  fixTip?: string,
): void {
  const tok = cursor.peek() ?? cursor.prev();
  if (tok && tok.type === "ERROR") {
    return;
  }
  diagnostics.push(
    createSyntaxDiagnostic("E_SYN_UNEXPECTED_TOKEN", tok ? tok.line : cursor.line, {
      column: tok ? tok.column : 1,
      message,
      fixTip,
    }),
  );
}

export function parseValueRef(
  cursor: LineCursor,
  diagnostics: Diagnostic[],
  errorMsg = "Expected a variable or element name starting with an uppercase letter (A-Z).",
): ValueRef | null {
  const tok = cursor.peek();
  if (!tok) {
    unexpectedAt(cursor, diagnostics, errorMsg);
    return null;
  }
  if (tok.type === "IDENT") {
    cursor.advance();
    return { kind: "ident", name: tok.value };
  }
  if (tok.type === "VAR_REF") {
    cursor.advance();
    return { kind: "varRef", name: tok.value };
  }
  unexpectedAt(cursor, diagnostics, errorMsg);
  return null;
}

export function parseScalarNoPercent(
  cursor: LineCursor,
  contextLabel: string,
  diagnostics: Diagnostic[],
): ScalarExpr | null {
  const expr = parseRawScalar(cursor, diagnostics);
  if (!expr) {
    return null;
  }
  const next = cursor.peek();
  if (next && next.type === "KW_CTX" && next.value === "percent") {
    emitDisallowedPercent(next, contextLabel, diagnostics);
    cursor.advance();
  }
  return expr;
}

export function parseScalarAllowPercent(
  cursor: LineCursor,
  diagnostics: Diagnostic[],
): { expr: ScalarExpr; isPercent: boolean } | null {
  const expr = parseRawScalar(cursor, diagnostics);
  if (!expr) {
    return null;
  }
  let isPercent = false;
  if (cursor.consumeIf("KW_CTX", "percent")) {
    isPercent = true;
  }
  return { expr, isPercent };
}

function parseRawScalar(
  cursor: LineCursor,
  diagnostics: Diagnostic[],
): ScalarExpr | null {
  const tok = cursor.peek();
  if (!tok) {
    unexpectedAt(cursor, diagnostics, "Expected a number, text string, or variable.");
    return null;
  }
  switch (tok.type) {
    case "NUM":
      cursor.advance();
      return { kind: "number", value: Number(tok.value) };
    case "STR":
      cursor.advance();
      return { kind: "string", value: tok.value };
    case "ANGLE":
      cursor.advance();
      return {
        kind: "angle",
        value: Number(tok.value),
        unit: tok.unit ?? "deg",
      };
    case "IDENT":
      cursor.advance();
      return { kind: "ident", name: tok.value };
    case "VAR_REF":
      cursor.advance();
      return { kind: "varRef", name: tok.value };
    case "ERROR":
      cursor.advance();
      return null;
    default:
      unexpectedAt(cursor, diagnostics, `Unexpected '${tok.value}' where a value was expected.`);
      return null;
  }
}

export function parseCompassExpr(
  cursor: LineCursor,
  diagnostics: Diagnostic[],
): CompassExpr | null {
  const first = cursor.peek();
  if (!isCompassToken(first)) {
    unexpectedAt(
      cursor,
      diagnostics,
      "Expected a compass direction (up, down, left, right, center, or a vertical + horizontal pair).",
    );
    return null;
  }
  const collected: Token[] = [cursor.advance()!];
  const second = cursor.peek();
  if (isCompassToken(second)) {
    collected.push(cursor.advance()!);
  }
  return validateCompassTokens(collected, diagnostics);
}

function parseAxisSlot(
  cursor: LineCursor,
  diagnostics: Diagnostic[],
): AxisSlotExpr | null {
  const tok = cursor.peek();
  if (!tok) {
    unexpectedAt(cursor, diagnostics, "Expected a coordinate value, 'current', or $Var.");
    return null;
  }
  if (tok.type === "KW_CORE" && tok.value === "current") {
    cursor.advance();
    const next = cursor.peek();
    if (next && next.type === "KW_CTX" && next.value === "percent") {
      emitDisallowedPercent(next, "'current' coordinate slot", diagnostics);
      cursor.advance();
    }
    return { kind: "current" };
  }
  if (tok.type === "NUM") {
    cursor.advance();
    const isPercent = cursor.consumeIf("KW_CTX", "percent") !== undefined;
    return { kind: "number", value: Number(tok.value), isPercent };
  }
  if (tok.type === "VAR_REF") {
    cursor.advance();
    const isPercent = cursor.consumeIf("KW_CTX", "percent") !== undefined;
    return { kind: "varRef", name: tok.value, isPercent };
  }
  if (tok.type === "IDENT") {
    unexpectedAt(
      cursor,
      diagnostics,
      `Use '$${tok.value}' inside parenthesized '(horizontal, vertical)' coordinates.`,
      `Prefix variable names with '$' inside coordinate parentheses, e.g. ($${tok.value}, 50).`,
    );
    return null;
  }
  unexpectedAt(cursor, diagnostics, "Expected a number, $Var, or 'current' inside '(h, v)'.");
  return null;
}

export function parsePointLiteralExpr(
  cursor: LineCursor,
  diagnostics: Diagnostic[],
): PointLiteralExpr | null {
  if (!cursor.expect("LPAREN", undefined, diagnostics, "Expected '(' to start '(horizontal, vertical)' coordinates.")) {
    return null;
  }
  const horizontal = parseAxisSlot(cursor, diagnostics);
  if (!horizontal) {
    return null;
  }
  if (!cursor.expect("COMMA", undefined, diagnostics, "Expected ',' between horizontal and vertical coordinates.")) {
    return null;
  }
  const vertical = parseAxisSlot(cursor, diagnostics);
  if (!vertical) {
    return null;
  }
  if (!cursor.expect("RPAREN", undefined, diagnostics, "Expected ')' after vertical coordinate.")) {
    return null;
  }
  return { kind: "pointLiteral", horizontal, vertical };
}

export function parseTargetExpr(
  cursor: LineCursor,
  diagnostics: Diagnostic[],
): TargetExpr | null {
  const tok = cursor.peek();
  if (!tok) {
    unexpectedAt(cursor, diagnostics, "Expected a point '(h, v)', compass direction, or element name.");
    return null;
  }
  if (tok.type === "LPAREN") {
    return parsePointLiteralExpr(cursor, diagnostics);
  }
  if (isCompassToken(tok)) {
    return parseCompassExpr(cursor, diagnostics);
  }
  if (tok.type === "IDENT") {
    cursor.advance();
    return { kind: "ident", name: tok.value };
  }
  if (tok.type === "VAR_REF") {
    cursor.advance();
    return { kind: "varRef", name: tok.value };
  }
  if (tok.type === "ERROR") {
    cursor.advance();
    return null;
  }
  unexpectedAt(cursor, diagnostics, "Expected a point '(h, v)', compass direction, or element name.");
  return null;
}

export function expandArithTokens(tokens: readonly Token[]): Token[] {
  const out: Token[] = [];
  let afterOperand = false;
  for (const tok of tokens) {
    if (tok.type === "NUM" && tok.value.startsWith("-") && afterOperand) {
      out.push({
        type: "MINUS",
        value: "-",
        line: tok.line,
        column: tok.column,
      });
      out.push({
        type: "NUM",
        value: tok.value.slice(1),
        line: tok.line,
        column: tok.column + 1,
      });
      afterOperand = true;
    } else {
      out.push(tok);
      afterOperand =
        tok.type === "NUM" ||
        tok.type === "IDENT" ||
        tok.type === "VAR_REF" ||
        tok.type === "RPAREN";
    }
  }
  return out;
}

export function parseArithExpr(
  rawTokens: readonly Token[],
  line: number,
  diagnostics: Diagnostic[],
): ArithExpr | null {
  if (rawTokens.length === 0) {
    diagnostics.push(
      createSyntaxDiagnostic("E_SYN_UNEXPECTED_TOKEN", line, {
        message: "Expected an arithmetic expression after 'operation of'.",
      }),
    );
    return null;
  }
  const expanded = expandArithTokens(rawTokens);
  const cursor = new LineCursor(expanded, line);
  const expr = parseAddSub(cursor, diagnostics);
  if (!expr) {
    return null;
  }
  if (!cursor.isAtEnd()) {
    const extra = cursor.peek()!;
    if (extra.type === "KW_CTX" && extra.value === "percent") {
      emitDisallowedPercent(extra, "'operation of' formulas", diagnostics);
    } else {
      unexpectedAt(
        cursor,
        diagnostics,
        `Unexpected '${extra.value}' inside 'operation of' expression.`,
      );
    }
    return null;
  }
  return expr;
}

function parseAddSub(
  cursor: LineCursor,
  diagnostics: Diagnostic[],
): ArithExpr | null {
  let left = parseMulDiv(cursor, diagnostics);
  if (!left) {
    return null;
  }
  while (!cursor.isAtEnd()) {
    const tok = cursor.peek()!;
    if (tok.type === "PLUS" || tok.type === "MINUS") {
      cursor.advance();
      const right = parseMulDiv(cursor, diagnostics);
      if (!right) {
        return null;
      }
      left = {
        kind: "binary",
        op: tok.type === "PLUS" ? "+" : "-",
        left,
        right,
      };
    } else {
      break;
    }
  }
  return left;
}

function parseMulDiv(
  cursor: LineCursor,
  diagnostics: Diagnostic[],
): ArithExpr | null {
  let left = parseUnary(cursor, diagnostics);
  if (!left) {
    return null;
  }
  while (!cursor.isAtEnd()) {
    const tok = cursor.peek()!;
    if (
      tok.type === "STAR" ||
      tok.type === "SLASH" ||
      tok.type === "PERCENT_OP"
    ) {
      cursor.advance();
      const right = parseUnary(cursor, diagnostics);
      if (!right) {
        return null;
      }
      const op =
        tok.type === "STAR" ? "*" : tok.type === "SLASH" ? "/" : "%";
      left = { kind: "binary", op, left, right };
    } else {
      break;
    }
  }
  return left;
}

function parseUnary(
  cursor: LineCursor,
  diagnostics: Diagnostic[],
): ArithExpr | null {
  if (cursor.consumeIf("MINUS")) {
    const operand = parseUnary(cursor, diagnostics);
    if (!operand) {
      return null;
    }
    return { kind: "unaryMinus", operand };
  }
  return parsePrimaryArith(cursor, diagnostics);
}

function parsePrimaryArith(
  cursor: LineCursor,
  diagnostics: Diagnostic[],
): ArithExpr | null {
  const tok = cursor.peek();
  if (!tok) {
    unexpectedAt(cursor, diagnostics, "Incomplete arithmetic expression after operator.");
    return null;
  }

  let result: ArithExpr | null = null;
  if (tok.type === "NUM") {
    cursor.advance();
    result = { kind: "number", value: Number(tok.value) };
  } else if (tok.type === "IDENT") {
    cursor.advance();
    result = { kind: "ident", name: tok.value };
  } else if (tok.type === "VAR_REF") {
    cursor.advance();
    result = { kind: "varRef", name: tok.value };
  } else if (tok.type === "LPAREN") {
    cursor.advance();
    const inner = parseAddSub(cursor, diagnostics);
    if (!inner) {
      return null;
    }
    if (!cursor.expect("RPAREN", undefined, diagnostics, "Missing ')' in 'operation of' expression.")) {
      return null;
    }
    result = inner;
  } else if (tok.type === "KW_CTX" && tok.value === "percent") {
    emitDisallowedPercent(tok, "'operation of' formulas", diagnostics);
    return null;
  } else if (tok.type === "KW_CTX" && MATH_HELPERS.has(tok.value)) {
    unexpectedAt(
      cursor,
      diagnostics,
      `Math helper '${tok.value}' cannot be nested inside 'operation of'.`,
      `Compute '${tok.value} of ...' on its own line first, then use that variable in 'operation of'.`,
    );
    return null;
  } else if (
    tok.type === "ANGLE" ||
    (tok.type === "KW_CORE" && TIME_UNITS.has(tok.value))
  ) {
    unexpectedAt(
      cursor,
      diagnostics,
      "Angles and time units cannot be used inside 'operation of' formulas.",
    );
    return null;
  } else if (tok.type === "ERROR") {
    cursor.advance();
    return null;
  } else {
    unexpectedAt(
      cursor,
      diagnostics,
      `Unexpected '${tok.value}' inside 'operation of' expression.`,
    );
    return null;
  }

  const after = cursor.peek();
  if (after && after.type === "KW_CTX" && after.value === "percent") {
    emitDisallowedPercent(after, "'operation of' formulas", diagnostics);
    return null;
  }
  if (after && after.type === "KW_CORE" && TIME_UNITS.has(after.value)) {
    unexpectedAt(
      cursor,
      diagnostics,
      "Time units cannot be used inside 'operation of' formulas.",
    );
    return null;
  }

  return result;
}

export function parseAssignmentRhs(
  cursor: LineCursor,
  diagnostics: Diagnostic[],
): AssignmentRhs | null {
  const tok = cursor.peek();
  if (!tok) {
    unexpectedAt(cursor, diagnostics, "Expected a value or expression after 'is'.");
    return null;
  }

  // random from {min} to {max}
  if (tok.type === "KW_CORE" && tok.value === "random") {
    cursor.advance();
    if (!cursor.expect("KW_CORE", "from", diagnostics, "Expected 'from' after 'random'.")) {
      return null;
    }
    const min = parseScalarNoPercent(cursor, "'random'", diagnostics);
    if (!min) {
      return null;
    }
    if (!cursor.expect("KW_CORE", "to", diagnostics, "Expected 'to' after minimum value in 'random'.")) {
      return null;
    }
    const max = parseScalarNoPercent(cursor, "'random'", diagnostics);
    if (!max) {
      return null;
    }
    return { kind: "random", min, max };
  }

  // concatenate {v1}, {v2}, ... with {sep}
  if (tok.type === "KW_CORE" && tok.value === "concatenate") {
    cursor.advance();
    const items: ScalarExpr[] = [];
    const firstItem = parseScalarNoPercent(cursor, "'concatenate'", diagnostics);
    if (!firstItem) {
      return null;
    }
    items.push(firstItem);
    while (cursor.consumeIf("COMMA")) {
      const item = parseScalarNoPercent(cursor, "'concatenate'", diagnostics);
      if (!item) {
        return null;
      }
      items.push(item);
    }
    if (!cursor.expect("KW_CORE", "with", diagnostics, "Expected 'with' and a separator string after 'concatenate' items.")) {
      return null;
    }
    const separator = parseScalarNoPercent(cursor, "'concatenate'", diagnostics);
    if (!separator) {
      return null;
    }
    return { kind: "concatenate", items, separator };
  }

  // operation of {arith}
  if (tok.type === "KW_CORE" && tok.value === "operation") {
    cursor.advance();
    if (!cursor.expect("KW_CORE", "of", diagnostics, "Expected 'of' after 'operation'.")) {
      return null;
    }
    const arithTokens = cursor.remainingTokens();
    const expr = parseArithExpr(arithTokens, tok.line, diagnostics);
    if (!expr) {
      return null;
    }
    return { kind: "operation", expr };
  }

  // Math helper: {fn} of {args}
  if (tok.type === "KW_CTX" && MATH_HELPERS.has(tok.value)) {
    const helper = tok.value as MathHelperName;
    cursor.advance();
    if (!cursor.expect("KW_CORE", "of", diagnostics, `Expected 'of' after '${helper}'.`)) {
      return null;
    }
    const args: ScalarExpr[] = [];
    const parseArg = (): ScalarExpr | null => {
      const arg = parseScalarNoPercent(cursor, `'${helper}'`, diagnostics);
      if (!arg) {
        return null;
      }
      if (arg.kind === "angle" && !TRIG_HELPERS.has(helper)) {
        diagnostics.push(
          createSyntaxDiagnostic("E_SYN_UNEXPECTED_TOKEN", tok.line, {
            column: tok.column,
            message: `Angle literals ('deg'/'rad') are only supported by 'sin', 'cos', and 'tan', not '${helper}'.`,
          }),
        );
        return null;
      }
      return arg;
    };

    const firstArg = parseArg();
    if (!firstArg) {
      return null;
    }
    args.push(firstArg);
    while (cursor.consumeIf("COMMA")) {
      const nextArg = parseArg();
      if (!nextArg) {
        return null;
      }
      args.push(nextArg);
    }

    if (SINGLE_ARG_HELPERS.has(helper) && args.length !== 1) {
      diagnostics.push(
        createSyntaxDiagnostic("E_SYN_UNEXPECTED_TOKEN", tok.line, {
          column: tok.column,
          message: `'${helper}' takes exactly 1 argument.`,
        }),
      );
      return null;
    }
    if (helper === "pow" && args.length !== 2) {
      diagnostics.push(
        createSyntaxDiagnostic("E_SYN_UNEXPECTED_TOKEN", tok.line, {
          column: tok.column,
          message: "'pow' requires exactly 2 comma-separated arguments: 'pow of base, exponent'.",
        }),
      );
      return null;
    }
    return { kind: "helper", helper, args };
  }

  // get {idx} item from {SetRef}
  if (tok.type === "KW_CORE" && tok.value === "get") {
    cursor.advance();
    const index = parseScalarNoPercent(cursor, "'get'", diagnostics);
    if (!index) {
      return null;
    }
    if (!cursor.expect("KW_CORE", "item", diagnostics, "Expected 'item' after index in 'get'.")) {
      return null;
    }
    if (!cursor.expect("KW_CORE", "from", diagnostics, "Expected 'from' before collection name in 'get'.")) {
      return null;
    }
    const setRef = parseValueRef(cursor, diagnostics, "Expected collection name after 'from'.");
    if (!setRef) {
      return null;
    }
    return { kind: "get", index, setRef };
  }

  // Point literal (h, v)
  if (tok.type === "LPAREN") {
    const pt = parsePointLiteralExpr(cursor, diagnostics);
    return pt ? { kind: "point", target: pt } : null;
  }

  // Compass indicator
  if (isCompassToken(tok)) {
    const compass = parseCompassExpr(cursor, diagnostics);
    return compass ? { kind: "point", target: compass } : null;
  }

  // Plain scalar
  const scalar = parseScalarNoPercent(cursor, "variable assignment", diagnostics);
  return scalar ? { kind: "scalar", expr: scalar } : null;
}

function isPointLiteralAhead(cursor: LineCursor): boolean {
  const startPos = cursor.getPosition();
  const first = cursor.peek();
  if (!first || first.type !== "LPAREN") {
    return false;
  }
  let offset = 1;
  let depth = 1;
  let hasCommaAtDepth1 = false;
  let hasConditionWord = false;
  while (true) {
    const t = cursor.peek(offset);
    if (!t) {
      break;
    }
    if (t.type === "LPAREN") {
      depth++;
    } else if (t.type === "RPAREN") {
      depth--;
      if (depth === 0) {
        break;
      }
    } else if (depth === 1) {
      if (t.type === "COMMA") {
        hasCommaAtDepth1 = true;
      } else if (
        t.type === "KW_CORE" &&
        (t.value === "is" ||
          t.value === "and" ||
          t.value === "or" ||
          t.value === "from" ||
          t.value === "then")
      ) {
        hasConditionWord = true;
      }
    }
    offset++;
  }
  cursor.setPosition(startPos);
  return hasCommaAtDepth1 && !hasConditionWord;
}

function parseConditionPropertyPath(
  cursor: LineCursor,
  diagnostics: Diagnostic[],
): string[] | null {
  const tok = cursor.peek();
  if (!tok) {
    return null;
  }

  if (tok.type === "KW_CORE" && tok.value === "position") {
    cursor.advance();
    const sub = cursor.peek();
    if (
      sub &&
      sub.type === "KW_CORE" &&
      (sub.value === "horizontal" || sub.value === "vertical")
    ) {
      cursor.advance();
      return ["position", sub.value];
    }
    return ["position"];
  }

  if (
    tok.type === "KW_CORE" &&
    (tok.value === "horizontal" || tok.value === "vertical")
  ) {
    cursor.advance();
    return [tok.value];
  }

  if (tok.type === "KW_CTX" && tok.value === "size") {
    cursor.advance();
    const sub = cursor.peek();
    if (
      sub &&
      sub.type === "KW_CORE" &&
      (sub.value === "width" || sub.value === "height")
    ) {
      cursor.advance();
      return ["size", sub.value];
    }
    diagnostics.push(
      createSyntaxDiagnostic("E_SYN_UNEXPECTED_TOKEN", tok.line, {
        column: tok.column,
        message: "Specify 'size width' or 'size height' when reading size in a condition.",
        fixTip: "Write 'size width from Box' or 'size height from Box'.",
      }),
    );
    return null;
  }

  if (tok.type === "KW_CORE" && tok.value === "border") {
    cursor.advance();
    const sub = cursor.peek();
    if (
      sub &&
      ((sub.type === "KW_CORE" &&
        (sub.value === "color" || sub.value === "weight")) ||
        (sub.type === "KW_CTX" && sub.value === "style"))
    ) {
      cursor.advance();
      return ["border", sub.value];
    }
    unexpectedAt(
      cursor,
      diagnostics,
      "Expected 'color', 'weight', or 'style' after 'border' in condition.",
    );
    return null;
  }

  if (tok.type === "KW_CORE" && tok.value === "text") {
    cursor.advance();
    const sub = cursor.peek();
    if (
      sub &&
      sub.type === "KW_CORE" &&
      (sub.value === "color" ||
        sub.value === "weight" ||
        sub.value === "format")
    ) {
      cursor.advance();
      return ["text", sub.value];
    }
    unexpectedAt(
      cursor,
      diagnostics,
      "Expected 'color', 'weight', or 'format' after 'text' in condition.",
    );
    return null;
  }

  if (tok.type === "KW_CORE" && tok.value === "background") {
    cursor.advance();
    if (!cursor.expect("KW_CORE", "color", diagnostics, "Expected 'color' after 'background' in condition.")) {
      return null;
    }
    return ["background", "color"];
  }

  if (
    tok.type === "KW_CTX" &&
    (tok.value === "orientation" || tok.value === "anchor")
  ) {
    cursor.advance();
    return [tok.value];
  }

  if (
    (tok.type === "KW_CTX" || tok.type === "KW_CORE") &&
    DIRECT_GEOMETRY_PROPS.has(tok.value)
  ) {
    cursor.advance();
    return [tok.value];
  }

  return null;
}

function isPropertyHead(tok: Token | undefined): boolean {
  if (!tok) {
    return false;
  }
  if (tok.type === "KW_CORE") {
    return (
      tok.value === "position" ||
      tok.value === "horizontal" ||
      tok.value === "vertical" ||
      tok.value === "border" ||
      tok.value === "text" ||
      tok.value === "background" ||
      tok.value === "width" ||
      tok.value === "height"
    );
  }
  if (tok.type === "KW_CTX") {
    return (
      tok.value === "size" ||
      tok.value === "orientation" ||
      tok.value === "anchor" ||
      DIRECT_GEOMETRY_PROPS.has(tok.value)
    );
  }
  return false;
}

function parseConditionOperand(
  cursor: LineCursor,
  diagnostics: Diagnostic[],
): ConditionOperand | null {
  const tok = cursor.peek();
  if (!tok) {
    unexpectedAt(cursor, diagnostics, "Expected a value or property in condition.");
    return null;
  }

  if (tok.type === "LPAREN") {
    if (!isPointLiteralAhead(cursor)) {
      diagnostics.push(
        createSyntaxDiagnostic("E_SYN_PAREN_IN_CONDITION", tok.line, {
          column: tok.column,
        }),
      );
      return null;
    }
    const pt = parsePointLiteralExpr(cursor, diagnostics);
    return pt ? { kind: "point", expr: pt } : null;
  }

  if (isCompassToken(tok)) {
    const compass = parseCompassExpr(cursor, diagnostics);
    return compass ? { kind: "compass", expr: compass } : null;
  }

  if (isPropertyHead(tok)) {
    const path = parseConditionPropertyPath(cursor, diagnostics);
    if (!path) {
      return null;
    }
    if (
      !cursor.expect(
        "KW_CORE",
        "from",
        diagnostics,
        `Expected 'from {Target}' after '${path.join(" ")}' in condition.`,
      )
    ) {
      return null;
    }
    const target = parseValueRef(
      cursor,
      diagnostics,
      "Expected element or point name after 'from'.",
    );
    if (!target) {
      return null;
    }
    return { kind: "property", path, target };
  }

  if (tok.type === "KW_CTX" && STYLE_OR_FORMAT_LITERALS.has(tok.value)) {
    cursor.advance();
    return {
      kind: "scalar",
      expr: { kind: "string", value: tok.value },
    };
  }

  const scalar = parseScalarNoPercent(cursor, "conditions", diagnostics);
  return scalar ? { kind: "scalar", expr: scalar } : null;
}

function parseAtomicCondition(
  cursor: LineCursor,
  diagnostics: Diagnostic[],
): AtomicCondition | null {
  const left = parseConditionOperand(cursor, diagnostics);
  if (!left) {
    return null;
  }

  if (!cursor.expect("KW_CORE", "is", diagnostics, "Expected 'is' in condition check.")) {
    return null;
  }

  const negated = cursor.consumeIf("KW_CORE", "not") !== undefined;

  // Check layer comparison: is [not] {front | back} [from {Target}]
  const next = cursor.peek();
  if (
    next &&
    next.type === "KW_CORE" &&
    (next.value === "front" || next.value === "back")
  ) {
    cursor.advance();
    const op: ComparisonOp = next.value === "front" ? "layerFront" : "layerBack";
    let target: ValueRef | undefined;
    if (cursor.consumeIf("KW_CORE", "from")) {
      const ref = parseValueRef(
        cursor,
        diagnostics,
        "Expected reference element name after 'from'.",
      );
      if (!ref) {
        return null;
      }
      target = ref;
    }
    return {
      left,
      negated,
      op,
      right: target !== undefined ? { kind: "layerRef", target } : { kind: "layerRef" },
    };
  }

  // Check relational comparison: is [not] {greater | less} [or equals] than {rhs}
  if (
    next &&
    next.type === "KW_CORE" &&
    (next.value === "greater" || next.value === "less")
  ) {
    cursor.advance();
    const isGreater = next.value === "greater";
    let orEquals = false;
    if (cursor.consumeIf("KW_CORE", "or")) {
      if (
        !cursor.expect(
          "KW_CORE",
          "equals",
          diagnostics,
          "Expected 'equals' after 'or' (e.g., 'is greater or equals than').",
        )
      ) {
        return null;
      }
      orEquals = true;
    }
    if (
      !cursor.expect(
        "KW_CORE",
        "than",
        diagnostics,
        "Expected 'than' in comparison (e.g., 'is greater than').",
      )
    ) {
      return null;
    }
    const right = parseConditionOperand(cursor, diagnostics);
    if (!right) {
      return null;
    }
    const op: ComparisonOp = isGreater
      ? orEquals
        ? "gte"
        : "gt"
      : orEquals
        ? "lte"
        : "lt";
    return { left, negated, op, right };
  }

  // Equality check: is [not] {rhs}
  const right = parseConditionOperand(cursor, diagnostics);
  if (!right) {
    return null;
  }
  return { left, negated, op: "eq", right };
}

export function parseConditionChain(
  cursor: LineCursor,
  stopOnThen: boolean,
  diagnostics: Diagnostic[],
): ConditionChain | null {
  const first = parseAtomicCondition(cursor, diagnostics);
  if (!first) {
    return null;
  }

  const rest: Array<{ combinator: "and" | "or"; check: AtomicCondition }> = [];
  while (!cursor.isAtEnd()) {
    const tok = cursor.peek()!;
    if (tok.type === "KW_CORE" && (tok.value === "and" || tok.value === "or")) {
      cursor.advance();
      const check = parseAtomicCondition(cursor, diagnostics);
      if (!check) {
        return null;
      }
      rest.push({ combinator: tok.value, check });
    } else {
      break;
    }
  }

  if (stopOnThen) {
    if (!cursor.expect("KW_CORE", "then", diagnostics, "Expected 'then' at the end of 'when' condition.")) {
      return null;
    }
  }

  if (!cursor.isAtEnd()) {
    const extra = cursor.peek()!;
    if (extra.type === "LPAREN" || extra.type === "RPAREN") {
      diagnostics.push(
        createSyntaxDiagnostic("E_SYN_PAREN_IN_CONDITION", extra.line, {
          column: extra.column,
        }),
      );
    } else {
      unexpectedAt(cursor, diagnostics, `Unexpected '${extra.value}' after condition.`);
    }
    return null;
  }

  return { first, rest };
}
