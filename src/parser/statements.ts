import { createSyntaxDiagnostic } from "../diagnostics/index.js";
import type {
  BorderStyle,
  ColorChannel,
  Diagnostic,
  Direction,
  DurationSpec,
  EasingCurve,
  GeometryPropName,
  MoveDeltaStep,
  OffsetSpec,
  ParseResult,
  PathStep,
  PropertyAssignment,
  ScalarExpr,
  ShapeKind,
  Statement,
  TargetExpr,
  TextFormat,
  TimeUnit,
  Token,
  ValueRef,
} from "../types.js";
import {
  LineCursor,
  parseAssignmentRhs,
  parseCompassExpr,
  parseConditionChain,
  parseScalarAllowPercent,
  parseScalarNoPercent,
  parseTargetExpr,
  parseValueRef,
  unexpectedAt,
} from "./expressions.js";
import {
  type AnimationModifierCategory,
  type AnimationWithForm,
  PathBlockValidator,
  READONLY_PROPERTIES,
  RETIRED_COMPASS_WORDS,
  ScopeTracker,
  emitDisallowedPercent,
  emitReadonlyProperty,
  isNoneErasableTarget,
  validateAnimationModifier,
} from "./validators.js";

const SHAPE_KINDS: ReadonlySet<string> = new Set([
  "square",
  "rectangle",
  "circle",
  "triangle",
  "oval",
]);

const EASING_CURVES: ReadonlySet<string> = new Set([
  "linear",
  "ease",
  "ease-in",
  "ease-out",
  "ease-in-out",
]);

const TIME_UNITS: ReadonlySet<string> = new Set([
  "milliseconds",
  "seconds",
  "minutes",
]);

const DIRECTIONS: ReadonlySet<string> = new Set(["up", "down", "left", "right"]);

const BORDER_STYLES: ReadonlySet<string> = new Set([
  "solid",
  "dashed",
  "dotted",
]);

const TEXT_FORMATS: ReadonlySet<string> = new Set([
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

const COLOR_CHANNELS: ReadonlySet<string> = new Set([
  "background",
  "border",
  "text",
]);

interface ParsedLine {
  line: number;
  indentCount: number;
  dedentCount: number;
  tokens: Token[];
  hasErrorToken: boolean;
  hasSpaceIndentDiag: boolean;
  hasBadIndentDiag: boolean;
}

class LineStream {
  private readonly lines: ParsedLine[];
  private pos = 0;
  private trailingDedents: number;

  public constructor(lines: ParsedLine[], trailingDedents: number) {
    this.lines = lines;
    this.trailingDedents = trailingDedents;
  }

  public isAtEnd(): boolean {
    return this.pos >= this.lines.length;
  }

  public peekLine(): ParsedLine | undefined {
    return this.lines[this.pos];
  }

  public consumeLine(): ParsedLine | undefined {
    const line = this.lines[this.pos];
    if (line !== undefined) {
      this.pos++;
    }
    return line;
  }

  public hasPendingDedent(): boolean {
    const cur = this.lines[this.pos];
    if (cur !== undefined) {
      return cur.dedentCount > 0;
    }
    return this.trailingDedents > 0;
  }

  public consumeDedent(): boolean {
    const cur = this.lines[this.pos];
    if (cur !== undefined) {
      if (cur.dedentCount > 0) {
        cur.dedentCount--;
        return true;
      }
      return false;
    }
    if (this.trailingDedents > 0) {
      this.trailingDedents--;
      return true;
    }
    return false;
  }
}

function groupLines(
  tokens: readonly Token[],
  lexDiagnostics: readonly Diagnostic[],
): LineStream {
  const spaceIndentLines = new Set<number>();
  const badIndentLines = new Set<number>();
  for (const d of lexDiagnostics) {
    if (d.code === "E_LEX_SPACE_INDENT") {
      spaceIndentLines.add(d.line);
    } else if (d.code === "E_LEX_BAD_INDENT") {
      badIndentLines.add(d.line);
    }
  }

  const lines: ParsedLine[] = [];
  let pendingIndent = 0;
  let pendingDedent = 0;
  let currentTokens: Token[] = [];

  for (const tok of tokens) {
    if (tok.type === "INDENT") {
      pendingIndent++;
    } else if (tok.type === "DEDENT") {
      pendingDedent++;
    } else if (tok.type === "EOL") {
      const hasErrorToken = currentTokens.some((t) => t.type === "ERROR");
      lines.push({
        line: tok.line,
        indentCount: pendingIndent,
        dedentCount: pendingDedent,
        tokens: currentTokens,
        hasErrorToken,
        hasSpaceIndentDiag: spaceIndentLines.has(tok.line),
        hasBadIndentDiag: badIndentLines.has(tok.line),
      });
      pendingIndent = 0;
      pendingDedent = 0;
      currentTokens = [];
    } else {
      currentTokens.push(tok);
    }
  }

  return new LineStream(lines, pendingDedent);
}

function hasOnlyRetiredCompassErrors(tokens: readonly Token[]): boolean {
  let hasError = false;
  for (const tok of tokens) {
    if (tok.type === "ERROR") {
      hasError = true;
      if (!RETIRED_COMPASS_WORDS.has(tok.value)) {
        return false;
      }
    }
  }
  return hasError;
}

function ensureLineConsumed(
  cursor: LineCursor,
  diagnostics: Diagnostic[],
  context = "instruction",
): boolean {
  if (cursor.isAtEnd()) {
    return true;
  }
  const extra = cursor.peek()!;
  if (extra.type !== "ERROR") {
    diagnostics.push(
      createSyntaxDiagnostic("E_SYN_UNEXPECTED_TOKEN", extra.line, {
        column: extra.column,
        message: `Unexpected '${extra.value}' at the end of ${context}.`,
      }),
    );
  }
  return false;
}

function parseDirection(
  cursor: LineCursor,
  diagnostics: Diagnostic[],
): Direction | null {
  const tok = cursor.peek();
  if (!tok) {
    unexpectedAt(
      cursor,
      diagnostics,
      "Expected a direction ('up', 'down', 'left', or 'right').",
    );
    return null;
  }
  if (tok.type === "KW_CORE" && DIRECTIONS.has(tok.value)) {
    cursor.advance();
    return tok.value as Direction;
  }
  if (tok.type === "ERROR" && RETIRED_COMPASS_WORDS.has(tok.value)) {
    const replacement = tok.value === "top" ? "up" : "down";
    cursor.advance();
    diagnostics.push(
      createSyntaxDiagnostic("E_SYN_COMPASS_AXIS", tok.line, {
        column: tok.column,
        message: `'${tok.value}' is retired in aniproc; use '${replacement}' instead.`,
      }),
    );
    return null;
  }
  unexpectedAt(
    cursor,
    diagnostics,
    `Expected 'up', 'down', 'left', or 'right', got '${tok.value}'.`,
  );
  return null;
}

function parseOptionalDuration(
  cursor: LineCursor,
  diagnostics: Diagnostic[],
): { ok: boolean; duration?: DurationSpec } {
  if (!cursor.consumeIf("KW_CORE", "in")) {
    return { ok: true };
  }
  const amount = parseScalarNoPercent(cursor, "duration 'in'", diagnostics);
  if (!amount) {
    return { ok: false };
  }
  const unitTok = cursor.peek();
  if (!unitTok || unitTok.type !== "KW_CORE" || !TIME_UNITS.has(unitTok.value)) {
    unexpectedAt(
      cursor,
      diagnostics,
      "Expected a time unit ('milliseconds', 'seconds', or 'minutes') after duration.",
      "Write e.g. 'in 1 seconds' or 'in 300 milliseconds'.",
    );
    return { ok: false };
  }
  cursor.advance();
  return {
    ok: true,
    duration: { amount, unit: unitTok.value as TimeUnit },
  };
}

interface ParsedWithModifiers {
  ok: boolean;
  curve?: EasingCurve;
  offset?: OffsetSpec;
  pivot?: TargetExpr;
  reverse?: boolean;
  facing?: boolean;
}

function parseOptionalAnimationWith(
  form: AnimationWithForm,
  cursor: LineCursor,
  diagnostics: Diagnostic[],
): ParsedWithModifiers {
  if (!cursor.consumeIf("KW_CORE", "with")) {
    return { ok: true };
  }

  const seen = new Set<AnimationModifierCategory>();
  const result: ParsedWithModifiers = { ok: true };

  const parseOne = (): boolean => {
    const tok = cursor.peek();
    if (!tok) {
      unexpectedAt(cursor, diagnostics, "Expected an option after 'with'.");
      return false;
    }

    if (tok.type === "KW_CTX" && EASING_CURVES.has(tok.value)) {
      cursor.advance();
      if (!validateAnimationModifier(form, "curve", seen, tok, diagnostics)) {
        return false;
      }
      result.curve = tok.value as EasingCurve;
      return true;
    }

    if (tok.type === "KW_CTX" && tok.value === "reverse") {
      cursor.advance();
      if (!validateAnimationModifier(form, "reverse", seen, tok, diagnostics)) {
        return false;
      }
      result.reverse = true;
      return true;
    }

    if (tok.type === "KW_CTX" && tok.value === "facing") {
      cursor.advance();
      if (!validateAnimationModifier(form, "facing", seen, tok, diagnostics)) {
        return false;
      }
      result.facing = true;
      return true;
    }

    if (tok.type === "KW_CTX" && tok.value === "pivot") {
      cursor.advance();
      if (!validateAnimationModifier(form, "pivot", seen, tok, diagnostics)) {
        return false;
      }
      if (!cursor.expect("KW_CORE", "at", diagnostics, "Expected 'at' after 'pivot'.")) {
        return false;
      }
      const target = parseTargetExpr(cursor, diagnostics);
      if (!target) {
        return false;
      }
      result.pivot = target;
      return true;
    }

    // Offset modifier: {distance} [percent] {up|down|left|right} offset
    if (
      tok.type === "NUM" ||
      tok.type === "STR" ||
      tok.type === "VAR_REF" ||
      tok.type === "IDENT"
    ) {
      const dist = parseScalarAllowPercent(cursor, diagnostics);
      if (!dist) {
        return false;
      }
      const dir = parseDirection(cursor, diagnostics);
      if (!dir) {
        return false;
      }
      if (!cursor.expect("KW_CTX", "offset", diagnostics, "Expected 'offset' after offset direction.")) {
        return false;
      }
      if (!validateAnimationModifier(form, "offset", seen, tok, diagnostics)) {
        return false;
      }
      result.offset = {
        distance: dist.expr,
        isPercent: dist.isPercent,
        direction: dir,
      };
      return true;
    }

    unexpectedAt(
      cursor,
      diagnostics,
      `Unexpected '${tok.value}' inside 'with' clause.`,
    );
    return false;
  };

  if (!parseOne()) {
    return { ok: false };
  }

  while (cursor.consumeIf("KW_CORE", "and") || cursor.consumeIf("COMMA")) {
    if (!parseOne()) {
      return { ok: false };
    }
  }

  return result;
}

function parsePropertyAssignments(
  cursor: LineCursor,
  diagnostics: Diagnostic[],
): PropertyAssignment[] | null {
  const props: PropertyAssignment[] = [];

  const parseItem = (): boolean => {
    const tok = cursor.peek();
    if (!tok) {
      unexpectedAt(cursor, diagnostics, "Expected a property assignment.");
      return false;
    }

    // none {target}
    if (tok.type === "KW_CORE" && tok.value === "none") {
      cursor.advance();
      const targetTok = cursor.peek();
      if (!targetTok) {
        unexpectedAt(
          cursor,
          diagnostics,
          "Expected property name after 'none' (border, background, text, position, anchor, or draw).",
        );
        return false;
      }
      cursor.advance();
      if (
        (targetTok.type === "KW_CORE" || targetTok.type === "KW_CTX") &&
        isNoneErasableTarget(targetTok.value)
      ) {
        props.push({ kind: "none", target: targetTok.value });
        return true;
      }
      emitReadonlyProperty(
        targetTok,
        `'none' cannot be applied to '${targetTok.value}'; use 'none' only on border, background, text, position, anchor, or draw.`,
        diagnostics,
      );
      return false;
    }

    // border {val} {color|weight|style} [and ...]
    if (tok.type === "KW_CORE" && tok.value === "border") {
      cursor.advance();
      const parseBorderSub = (): boolean => {
        const valTok = cursor.peek();
        if (!valTok) {
          unexpectedAt(cursor, diagnostics, "Expected a value after 'border'.");
          return false;
        }
        if (valTok.type === "KW_CTX" && BORDER_STYLES.has(valTok.value)) {
          cursor.advance();
          if (!cursor.expect("KW_CTX", "style", diagnostics, "Expected 'style' after border style keyword.")) {
            return false;
          }
          props.push({ kind: "borderStyle", value: valTok.value as BorderStyle });
          return true;
        }
        const val = parseScalarAllowPercent(cursor, diagnostics);
        if (!val) {
          return false;
        }
        const subTok = cursor.peek();
        if (!subTok) {
          unexpectedAt(
            cursor,
            diagnostics,
            "Expected 'color', 'weight', or 'style' after border value.",
          );
          return false;
        }
        if (subTok.type === "KW_CORE" && subTok.value === "color") {
          if (val.isPercent) {
            emitDisallowedPercent(subTok, "'border color'", diagnostics);
          }
          cursor.advance();
          props.push({ kind: "borderColor", value: val.expr });
          return true;
        }
        if (subTok.type === "KW_CORE" && subTok.value === "weight") {
          if (val.isPercent) {
            emitDisallowedPercent(valTok, "'border weight'", diagnostics);
          }
          cursor.advance();
          props.push({ kind: "borderWeight", value: val.expr });
          return true;
        }
        if (subTok.type === "KW_CTX" && subTok.value === "style") {
          cursor.advance();
          if (val.isPercent) {
            emitDisallowedPercent(valTok, "'border style'", diagnostics);
          }
          if (
            val.expr.kind === "string" &&
            BORDER_STYLES.has(val.expr.value)
          ) {
            props.push({
              kind: "borderStyle",
              value: val.expr.value as BorderStyle,
            });
            return true;
          }
          unexpectedAt(
            cursor,
            diagnostics,
            "Border style must be 'solid', 'dashed', or 'dotted'.",
          );
          return false;
        }
        unexpectedAt(
          cursor,
          diagnostics,
          `Expected 'color', 'weight', or 'style' after border value, got '${subTok.value}'.`,
        );
        return false;
      };

      if (!parseBorderSub()) {
        return false;
      }
      while (cursor.consumeIf("KW_CORE", "and")) {
        if (!parseBorderSub()) {
          return false;
        }
      }
      return true;
    }

    // text {val} {color|weight|format} [and ...]
    if (tok.type === "KW_CORE" && tok.value === "text") {
      cursor.advance();
      const parseTextSub = (): boolean => {
        const valTok = cursor.peek();
        if (!valTok) {
          unexpectedAt(cursor, diagnostics, "Expected a value after 'text'.");
          return false;
        }
        if (valTok.type === "KW_CTX" && TEXT_FORMATS.has(valTok.value)) {
          cursor.advance();
          if (!cursor.expect("KW_CORE", "format", diagnostics, "Expected 'format' after text format keyword.")) {
            return false;
          }
          props.push({ kind: "textFormat", value: valTok.value as TextFormat });
          return true;
        }
        const val = parseScalarAllowPercent(cursor, diagnostics);
        if (!val) {
          return false;
        }
        const subTok = cursor.peek();
        if (!subTok) {
          unexpectedAt(
            cursor,
            diagnostics,
            "Expected 'color', 'weight', or 'format' after text value.",
          );
          return false;
        }
        if (subTok.type === "KW_CORE" && subTok.value === "color") {
          if (val.isPercent) {
            emitDisallowedPercent(subTok, "'text color'", diagnostics);
          }
          cursor.advance();
          props.push({ kind: "textColor", value: val.expr });
          return true;
        }
        if (subTok.type === "KW_CORE" && subTok.value === "weight") {
          if (val.isPercent) {
            emitDisallowedPercent(valTok, "'text weight'", diagnostics);
          }
          cursor.advance();
          props.push({ kind: "textWeight", value: val.expr });
          return true;
        }
        if (subTok.type === "KW_CORE" && subTok.value === "format") {
          cursor.advance();
          if (val.isPercent) {
            emitDisallowedPercent(valTok, "'text format'", diagnostics);
          }
          if (val.expr.kind === "string" && TEXT_FORMATS.has(val.expr.value)) {
            props.push({
              kind: "textFormat",
              value: val.expr.value as TextFormat,
            });
            return true;
          }
          unexpectedAt(
            cursor,
            diagnostics,
            "Text format must be 'normal', 'bold', 'italics', or 'underline'.",
          );
          return false;
        }
        unexpectedAt(
          cursor,
          diagnostics,
          `Expected 'color', 'weight', or 'format' after text value, got '${subTok.value}'.`,
        );
        return false;
      };

      if (!parseTextSub()) {
        return false;
      }
      while (cursor.consumeIf("KW_CORE", "and")) {
        if (!parseTextSub()) {
          return false;
        }
      }
      return true;
    }

    // background {val} color
    if (tok.type === "KW_CORE" && tok.value === "background") {
      cursor.advance();
      const val = parseScalarNoPercent(cursor, "'background color'", diagnostics);
      if (!val) {
        return false;
      }
      if (!cursor.expect("KW_CORE", "color", diagnostics, "Expected 'color' after background color value.")) {
        return false;
      }
      props.push({ kind: "backgroundColor", value: val });
      return true;
    }

    // position at {TargetExpr}
    if (tok.type === "KW_CORE" && tok.value === "position") {
      cursor.advance();
      const next = cursor.peek();
      if (
        next &&
        next.type === "KW_CORE" &&
        (next.value === "horizontal" || next.value === "vertical")
      ) {
        emitReadonlyProperty(
          next,
          `Cannot assign 'position ${next.value}' directly; use 'position at (h, v)' or 'current'.`,
          diagnostics,
        );
        return false;
      }
      if (!cursor.expect("KW_CORE", "at", diagnostics, "Expected 'at' after 'position' (e.g., 'position at (100, 200)').")) {
        return false;
      }
      const target = parseTargetExpr(cursor, diagnostics);
      if (!target) {
        return false;
      }
      props.push({ kind: "positionAt", target });
      return true;
    }

    // Read-only properties: size, horizontal, vertical
    if (
      (tok.type === "KW_CORE" || tok.type === "KW_CTX") &&
      READONLY_PROPERTIES.has(tok.value)
    ) {
      emitReadonlyProperty(
        tok,
        `'${tok.value}' is read-only and cannot be assigned directly.`,
        diagnostics,
      );
      return false;
    }

    // anchor {compass}
    if (tok.type === "KW_CTX" && tok.value === "anchor") {
      cursor.advance();
      const compass = parseCompassExpr(cursor, diagnostics);
      if (!compass) {
        return false;
      }
      props.push({ kind: "anchor", compass });
      return true;
    }

    // orientation {angle | $Var}
    if (tok.type === "KW_CTX" && tok.value === "orientation") {
      cursor.advance();
      const value = parseScalarNoPercent(cursor, "'orientation'", diagnostics);
      if (!value) {
        return false;
      }
      props.push({ kind: "orientation", value });
      return true;
    }

    // Direct geometry property
    if (
      (tok.type === "KW_CTX" || tok.type === "KW_CORE") &&
      DIRECT_GEOMETRY_PROPS.has(tok.value)
    ) {
      const prop = tok.value as GeometryPropName;
      cursor.advance();
      const value = parseScalarNoPercent(
        cursor,
        `static '${prop}' geometry`,
        diagnostics,
      );
      if (!value) {
        return false;
      }
      props.push({ kind: "geometry", prop, value });
      return true;
    }

    // front | back [from {RefId}]
    if (
      tok.type === "KW_CORE" &&
      (tok.value === "front" || tok.value === "back")
    ) {
      const placement = tok.value as "front" | "back";
      cursor.advance();
      let reference: ValueRef | undefined;
      if (cursor.consumeIf("KW_CORE", "from")) {
        const ref = parseValueRef(
          cursor,
          diagnostics,
          "Expected reference element name after 'from'.",
        );
        if (!ref) {
          return false;
        }
        reference = ref;
      }
      props.push(
        reference !== undefined
          ? { kind: "layer", placement, reference }
          : { kind: "layer", placement },
      );
      return true;
    }

    unexpectedAt(
      cursor,
      diagnostics,
      `Unexpected '${tok.value}' in property assignment.`,
    );
    return false;
  };

  if (!parseItem()) {
    return null;
  }
  while (cursor.consumeIf("COMMA")) {
    if (!parseItem()) {
      return null;
    }
  }
  return props;
}

function parsePathStepsBlock(
  stream: LineStream,
  headerLine: number,
  diagnostics: Diagnostic[],
): PathStep[] {
  const next = stream.peekLine();
  if (!next || next.indentCount === 0) {
    if (!next || !next.hasSpaceIndentDiag) {
      diagnostics.push(
        createSyntaxDiagnostic("E_SYN_EMPTY_BLOCK", headerLine, {
          message: "'path' block has zero indented steps.",
        }),
      );
    }
    return [];
  }

  next.indentCount--;
  const validator = new PathBlockValidator();
  const steps: PathStep[] = [];

  while (!stream.isAtEnd()) {
    if (stream.hasPendingDedent()) {
      stream.consumeDedent();
      break;
    }

    const lineObj = stream.consumeLine()!;
    const cursor = new LineCursor(lineObj.tokens, lineObj.line);
    const first = cursor.peek();

    if (lineObj.hasErrorToken && !hasOnlyRetiredCompassErrors(lineObj.tokens)) {
      if (first && first.type === "KW_CORE") {
        if (first.value === "start") {
          validator.step("start", lineObj.line, first.column, diagnostics);
        } else if (first.value === "line") {
          validator.step("line", lineObj.line, first.column, diagnostics);
        } else if (first.value === "curve") {
          validator.step("curve", lineObj.line, first.column, diagnostics);
        } else if (first.value === "close") {
          validator.step("close", lineObj.line, first.column, diagnostics);
        }
      }
      consumeUnexpectedIndents(stream, diagnostics);
      continue;
    }

    if (!first) {
      consumeUnexpectedIndents(stream, diagnostics);
      continue;
    }

    if (first.type === "KW_CORE" && first.value === "start") {
      cursor.advance();
      validator.step("start", lineObj.line, first.column, diagnostics);
      if (cursor.expect("KW_CORE", "at", diagnostics, "Expected 'at' after 'start' in path block.")) {
        const target = parseTargetExpr(cursor, diagnostics);
        if (target && ensureLineConsumed(cursor, diagnostics, "'start at' step")) {
          steps.push({ kind: "start", line: lineObj.line, target });
        }
      }
    } else if (first.type === "KW_CORE" && first.value === "line") {
      cursor.advance();
      validator.step("line", lineObj.line, first.column, diagnostics);
      if (cursor.expect("KW_CORE", "to", diagnostics, "Expected 'to' after 'line' in path block.")) {
        const target = parseTargetExpr(cursor, diagnostics);
        if (target && ensureLineConsumed(cursor, diagnostics, "'line to' step")) {
          steps.push({ kind: "line", line: lineObj.line, target });
        }
      }
    } else if (first.type === "KW_CORE" && first.value === "curve") {
      cursor.advance();
      validator.step("curve", lineObj.line, first.column, diagnostics);
      if (cursor.expect("KW_CORE", "to", diagnostics, "Expected 'to' after 'curve' in path block.")) {
        const target = parseTargetExpr(cursor, diagnostics);
        if (
          target &&
          cursor.expect("KW_CORE", "via", diagnostics, "Expected 'via' and control point(s) after 'curve to' target.")
        ) {
          const c1 = parseTargetExpr(cursor, diagnostics);
          let c2: TargetExpr | undefined;
          let ok = c1 !== null;
          if (ok && cursor.consumeIf("KW_CORE", "and")) {
            const secondCtrl = parseTargetExpr(cursor, diagnostics);
            if (!secondCtrl) {
              ok = false;
            } else {
              c2 = secondCtrl;
            }
          }
          if (ok && c1 && ensureLineConsumed(cursor, diagnostics, "'curve to' step")) {
            steps.push(
              c2 !== undefined
                ? { kind: "curve", line: lineObj.line, target, c1, c2 }
                : { kind: "curve", line: lineObj.line, target, c1 },
            );
          }
        }
      }
    } else if (first.type === "KW_CORE" && first.value === "close") {
      cursor.advance();
      validator.step("close", lineObj.line, first.column, diagnostics);
      if (ensureLineConsumed(cursor, diagnostics, "'close' step")) {
        steps.push({ kind: "close", line: lineObj.line });
      }
    } else {
      diagnostics.push(
        createSyntaxDiagnostic("E_SYN_BAD_PATH_STEP", lineObj.line, {
          column: first.column,
          message: `Unknown path step starting with '${first.value}'. Expected 'start at', 'line to', 'curve to', or 'close'.`,
        }),
      );
    }

    consumeUnexpectedIndents(stream, diagnostics);
  }

  validator.finish(headerLine, diagnostics);
  return steps;
}

function consumeUnexpectedIndents(
  stream: LineStream,
  diagnostics: Diagnostic[],
): void {
  const next = stream.peekLine();
  if (!next || next.indentCount === 0) {
    return;
  }
  if (!next.hasSpaceIndentDiag && !next.hasBadIndentDiag) {
    diagnostics.push(
      createSyntaxDiagnostic("E_SYN_UNEXPECTED_INDENT", next.line, {
        column: 1,
      }),
    );
  }
  next.indentCount--;
  while (!stream.isAtEnd()) {
    if (stream.hasPendingDedent()) {
      stream.consumeDedent();
      break;
    }
    stream.consumeLine();
    consumeUnexpectedIndents(stream, diagnostics);
  }
}

function parseBlockBody(
  stream: LineStream,
  headerLine: number,
  blockLabel: string,
  depth: number,
  scope: ScopeTracker,
  diagnostics: Diagnostic[],
): Statement[] {
  const next = stream.peekLine();
  if (!next || next.indentCount === 0) {
    if (!next || !next.hasSpaceIndentDiag) {
      diagnostics.push(
        createSyntaxDiagnostic("E_SYN_EMPTY_BLOCK", headerLine, {
          message: `'${blockLabel}' block has zero indented steps inside it.`,
        }),
      );
    }
    return [];
  }

  next.indentCount--;
  return parseStatementsUntilDedent(stream, depth + 1, scope, diagnostics);
}

function parseAnimationTail(
  form: AnimationWithForm,
  cursor: LineCursor,
  diagnostics: Diagnostic[],
): {
  ok: boolean;
  duration?: DurationSpec;
  curve?: EasingCurve;
  offset?: OffsetSpec;
  pivot?: TargetExpr;
  reverse?: boolean;
  facing?: boolean;
} {
  const durRes = parseOptionalDuration(cursor, diagnostics);
  if (!durRes.ok) {
    return { ok: false };
  }
  const withRes = parseOptionalAnimationWith(form, cursor, diagnostics);
  if (!withRes.ok) {
    return { ok: false };
  }
  if (!ensureLineConsumed(cursor, diagnostics, "animation")) {
    return { ok: false };
  }
  return {
    ok: true,
    duration: durRes.duration,
    curve: withRes.curve,
    offset: withRes.offset,
    pivot: withRes.pivot,
    reverse: withRes.reverse,
    facing: withRes.facing,
  };
}

function parseAnimationStatement(
  lineNum: number,
  isAsync: boolean,
  cursor: LineCursor,
  diagnostics: Diagnostic[],
): Statement | null {
  const verbTok = cursor.peek();
  if (!verbTok || verbTok.type !== "KW_CORE") {
    unexpectedAt(
      cursor,
      diagnostics,
      "Expected 'move', 'resize', 'rotate', 'recolor', 'draw', or 'erase' after 'async'.",
    );
    return null;
  }
  const verb = verbTok.value;
  cursor.advance();

  if (verb === "move") {
    const target = parseValueRef(cursor, diagnostics, "Expected target name after 'move'.");
    if (!target) {
      return null;
    }

    // move {Target} to {dest}
    if (cursor.consumeIf("KW_CORE", "to")) {
      const destination = parseTargetExpr(cursor, diagnostics);
      if (!destination) {
        return null;
      }
      const tail = parseAnimationTail("moveTo", cursor, diagnostics);
      if (!tail.ok) {
        return null;
      }
      const stmt: Statement = {
        kind: "moveTo",
        line: lineNum,
        isAsync,
        target,
        destination,
      };
      if (tail.duration !== undefined) {
        stmt.duration = tail.duration;
      }
      if (tail.curve !== undefined) {
        stmt.curve = tail.curve;
      }
      if (tail.offset !== undefined) {
        stmt.offset = tail.offset;
      }
      return stmt;
    }

    // move {Target} along {Path}
    if (cursor.consumeIf("KW_CORE", "along")) {
      const pathRef = parseValueRef(cursor, diagnostics, "Expected path name after 'along'.");
      if (!pathRef) {
        return null;
      }
      let fromPercent: ScalarExpr | undefined;
      let toPercent: ScalarExpr | undefined;
      if (cursor.consumeIf("KW_CORE", "from")) {
        const startAmt = parseScalarAllowPercent(cursor, diagnostics);
        if (!startAmt) {
          return null;
        }
        if (!startAmt.isPercent) {
          unexpectedAt(
            cursor,
            diagnostics,
            "Expected 'percent' after starting value in 'move ... along ... from ... percent to ... percent'.",
          );
          return null;
        }
        if (!cursor.expect("KW_CORE", "to", diagnostics, "Expected 'to' after 'from ... percent'.")) {
          return null;
        }
        const endAmt = parseScalarAllowPercent(cursor, diagnostics);
        if (!endAmt) {
          return null;
        }
        if (!endAmt.isPercent) {
          unexpectedAt(
            cursor,
            diagnostics,
            "Expected 'percent' after ending value in 'move ... along ... from ... percent to ... percent'.",
          );
          return null;
        }
        fromPercent = startAmt.expr;
        toPercent = endAmt.expr;
      }
      const tail = parseAnimationTail("moveAlong", cursor, diagnostics);
      if (!tail.ok) {
        return null;
      }
      const stmt: Statement = {
        kind: "moveAlong",
        line: lineNum,
        isAsync,
        target,
        pathRef,
      };
      if (fromPercent !== undefined) {
        stmt.fromPercent = fromPercent;
      }
      if (toPercent !== undefined) {
        stmt.toPercent = toPercent;
      }
      if (tail.duration !== undefined) {
        stmt.duration = tail.duration;
      }
      if (tail.curve !== undefined) {
        stmt.curve = tail.curve;
      }
      if (tail.reverse !== undefined) {
        stmt.reverse = tail.reverse;
      }
      if (tail.facing !== undefined) {
        stmt.facing = tail.facing;
      }
      if (tail.offset !== undefined) {
        stmt.offset = tail.offset;
      }
      return stmt;
    }

    // move {Target} {dist} {dir} [and {dist} {dir}]
    const steps: MoveDeltaStep[] = [];
    const parseDeltaStep = (): boolean => {
      const dist = parseScalarAllowPercent(cursor, diagnostics);
      if (!dist) {
        return false;
      }
      const dir = parseDirection(cursor, diagnostics);
      if (!dir) {
        return false;
      }
      steps.push({ distance: dist.expr, isPercent: dist.isPercent, direction: dir });
      return true;
    };

    if (!parseDeltaStep()) {
      return null;
    }
    while (cursor.consumeIf("KW_CORE", "and")) {
      if (!parseDeltaStep()) {
        return null;
      }
    }
    const tail = parseAnimationTail("moveDelta", cursor, diagnostics);
    if (!tail.ok) {
      return null;
    }
    const stmt: Statement = {
      kind: "moveDelta",
      line: lineNum,
      isAsync,
      target,
      steps,
    };
    if (tail.duration !== undefined) {
      stmt.duration = tail.duration;
    }
    if (tail.curve !== undefined) {
      stmt.curve = tail.curve;
    }
    return stmt;
  }

  if (verb === "resize") {
    const target = parseValueRef(cursor, diagnostics, "Expected target name after 'resize'.");
    if (!target) {
      return null;
    }
    const propTok = cursor.peek();
    if (!propTok) {
      unexpectedAt(cursor, diagnostics, "Expected property ('size', 'size width', 'size height', or geometry property) after 'resize' target.");
      return null;
    }
    let property: GeometryPropName | "size" | "size width" | "size height";
    let isSizeProp = false;
    if (propTok.type === "KW_CTX" && propTok.value === "size") {
      cursor.advance();
      isSizeProp = true;
      if (cursor.consumeIf("KW_CORE", "width")) {
        property = "size width";
      } else if (cursor.consumeIf("KW_CORE", "height")) {
        property = "size height";
      } else {
        property = "size";
      }
    } else if (
      (propTok.type === "KW_CTX" || propTok.type === "KW_CORE") &&
      DIRECT_GEOMETRY_PROPS.has(propTok.value)
    ) {
      cursor.advance();
      property = propTok.value as GeometryPropName;
    } else {
      unexpectedAt(
        cursor,
        diagnostics,
        `Expected 'size', 'size width', 'size height', or a geometry property in 'resize', got '${propTok.value}'.`,
      );
      return null;
    }

    let scale: { value: ScalarExpr; isPercent: boolean } | undefined;
    let toTarget: ValueRef | undefined;
    if (cursor.consumeIf("KW_CORE", "to")) {
      const ref = parseValueRef(cursor, diagnostics, "Expected target element name after 'to'.");
      if (!ref) {
        return null;
      }
      toTarget = ref;
    } else {
      const s = parseScalarAllowPercent(cursor, diagnostics);
      if (!s) {
        return null;
      }
      scale = { value: s.expr, isPercent: s.isPercent };
    }

    const tail = parseAnimationTail(
      isSizeProp ? "resizeSize" : "resizeGeom",
      cursor,
      diagnostics,
    );
    if (!tail.ok) {
      return null;
    }
    const stmt: Statement = {
      kind: "resize",
      line: lineNum,
      isAsync,
      target,
      property,
    };
    if (scale !== undefined) {
      stmt.scale = scale;
    }
    if (toTarget !== undefined) {
      stmt.toTarget = toTarget;
    }
    if (tail.duration !== undefined) {
      stmt.duration = tail.duration;
    }
    if (tail.curve !== undefined) {
      stmt.curve = tail.curve;
    }
    if (tail.pivot !== undefined) {
      stmt.pivot = tail.pivot;
    }
    return stmt;
  }

  if (verb === "rotate") {
    const target = parseValueRef(cursor, diagnostics, "Expected target name after 'rotate'.");
    if (!target) {
      return null;
    }
    let angle: ScalarExpr | undefined;
    let direction: "left" | "right" | undefined;
    let toTarget: ValueRef | undefined;

    if (cursor.consumeIf("KW_CORE", "to")) {
      const ref = parseValueRef(cursor, diagnostics, "Expected target element name after 'to'.");
      if (!ref) {
        return null;
      }
      toTarget = ref;
    } else {
      const angTok = cursor.peek();
      if (!angTok) {
        unexpectedAt(cursor, diagnostics, "Expected an angle (e.g., '45deg') or 'to {Target}' after 'rotate'.");
        return null;
      }
      if (angTok.type === "NUM") {
        unexpectedAt(
          cursor,
          diagnostics,
          `Angle '${angTok.value}' must include 'deg' or 'rad' (e.g., '${angTok.value}deg').`,
        );
        return null;
      }
      const parsedAngle = parseScalarNoPercent(cursor, "'rotate'", diagnostics);
      if (!parsedAngle) {
        return null;
      }
      angle = parsedAngle;
      const dirTok = cursor.peek();
      if (
        !dirTok ||
        dirTok.type !== "KW_CORE" ||
        (dirTok.value !== "left" && dirTok.value !== "right")
      ) {
        unexpectedAt(
          cursor,
          diagnostics,
          "Expected rotation direction 'left' or 'right' after angle.",
        );
        return null;
      }
      cursor.advance();
      direction = dirTok.value as "left" | "right";
    }

    const tail = parseAnimationTail("rotate", cursor, diagnostics);
    if (!tail.ok) {
      return null;
    }
    const stmt: Statement = {
      kind: "rotate",
      line: lineNum,
      isAsync,
      target,
    };
    if (angle !== undefined) {
      stmt.angle = angle;
    }
    if (direction !== undefined) {
      stmt.direction = direction;
    }
    if (toTarget !== undefined) {
      stmt.toTarget = toTarget;
    }
    if (tail.duration !== undefined) {
      stmt.duration = tail.duration;
    }
    if (tail.curve !== undefined) {
      stmt.curve = tail.curve;
    }
    return stmt;
  }

  if (verb === "recolor") {
    const target = parseValueRef(cursor, diagnostics, "Expected target name after 'recolor'.");
    if (!target) {
      return null;
    }
    const chanTok = cursor.peek();
    if (!chanTok || chanTok.type !== "KW_CORE" || !COLOR_CHANNELS.has(chanTok.value)) {
      unexpectedAt(
        cursor,
        diagnostics,
        "Expected 'background', 'border', or 'text' in 'recolor'.",
        "Specify which part to recolor, e.g. 'recolor Card background \"#ff0000\"'.",
      );
      return null;
    }
    cursor.advance();
    const channel = chanTok.value as ColorChannel;

    let color: ScalarExpr | undefined;
    let toTarget: ValueRef | undefined;
    if (cursor.consumeIf("KW_CORE", "to")) {
      const ref = parseValueRef(cursor, diagnostics, "Expected target element name after 'to'.");
      if (!ref) {
        return null;
      }
      toTarget = ref;
    } else {
      const c = parseScalarNoPercent(cursor, "'recolor'", diagnostics);
      if (!c) {
        return null;
      }
      color = c;
    }

    const tail = parseAnimationTail("recolor", cursor, diagnostics);
    if (!tail.ok) {
      return null;
    }
    const stmt: Statement = {
      kind: "recolor",
      line: lineNum,
      isAsync,
      target,
      channel,
    };
    if (color !== undefined) {
      stmt.color = color;
    }
    if (toTarget !== undefined) {
      stmt.toTarget = toTarget;
    }
    if (tail.duration !== undefined) {
      stmt.duration = tail.duration;
    }
    if (tail.curve !== undefined) {
      stmt.curve = tail.curve;
    }
    return stmt;
  }

  if (verb === "draw" || verb === "erase") {
    const target = parseValueRef(cursor, diagnostics, `Expected path name after '${verb}'.`);
    if (!target) {
      return null;
    }
    const tail = parseAnimationTail(
      verb === "draw" ? "draw" : "erase",
      cursor,
      diagnostics,
    );
    if (!tail.ok) {
      return null;
    }
    const stmt: Extract<Statement, { kind: "draw" | "erase" }> = {
      kind: verb,
      line: lineNum,
      isAsync,
      target,
    };
    if (tail.duration !== undefined) {
      stmt.duration = tail.duration;
    }
    if (tail.curve !== undefined) {
      stmt.curve = tail.curve;
    }
    return stmt;
  }

  unexpectedAt(
    cursor,
    diagnostics,
    `Unexpected '${verb}' after 'async'.`,
  );
  return null;
}

function parseStatementsUntilDedent(
  stream: LineStream,
  depth: number,
  scope: ScopeTracker,
  diagnostics: Diagnostic[],
): Statement[] {
  const stmts: Statement[] = [];

  while (!stream.isAtEnd()) {
    if (stream.hasPendingDedent()) {
      if (depth > 0) {
        stream.consumeDedent();
        break;
      }
      // At depth 0, drain stray dedents defensively
      stream.consumeDedent();
    }

    const lineObj = stream.consumeLine();
    if (!lineObj) {
      break;
    }

    if (lineObj.indentCount > 0) {
      if (!lineObj.hasSpaceIndentDiag && !lineObj.hasBadIndentDiag) {
        diagnostics.push(
          createSyntaxDiagnostic("E_SYN_UNEXPECTED_INDENT", lineObj.line, {
            column: 1,
          }),
        );
      }
      lineObj.indentCount = 0;
    }

    const lineNum = lineObj.line;
    const cursor = new LineCursor(lineObj.tokens, lineNum);
    const first = cursor.peek();

    // Check if this line is a block header even when it has a lexical error
    const isWhenHeader = first?.type === "KW_CORE" && first.value === "when";
    const isWhileHeader = first?.type === "KW_CORE" && first.value === "while";
    const isActivityHeader = first?.type === "KW_CORE" && first.value === "activity";
    const isElseHeader = first?.type === "KW_CORE" && first.value === "else";
    const isPathBlockHeader =
      first?.type === "KW_CORE" &&
      first.value === "path" &&
      !lineObj.tokens.slice(1).some((t) => t.type === "KW_CORE" && t.value === "is");

    if (lineObj.hasErrorToken && !hasOnlyRetiredCompassErrors(lineObj.tokens)) {
      if (isWhenHeader || isWhileHeader || isElseHeader) {
        if (isWhenHeader && scope.inActivity) {
          // valid inside activity
        }
        const body = parseBlockBody(
          stream,
          lineNum,
          first!.value,
          depth,
          scope,
          diagnostics,
        );
        if (isWhenHeader) {
          const next = stream.peekLine();
          if (
            next &&
            !stream.hasPendingDedent() &&
            next.tokens[0]?.type === "KW_CORE" &&
            next.tokens[0]?.value === "else"
          ) {
            const elseLine = stream.consumeLine()!;
            parseBlockBody(stream, elseLine.line, "else", depth, scope, diagnostics);
          }
        }
        void body;
      } else if (isActivityHeader) {
        if (depth > 0 || scope.inActivity) {
          diagnostics.push(
            createSyntaxDiagnostic("E_SYN_NESTED_ACTIVITY", lineNum, {
              column: first!.column,
            }),
          );
        }
        const prevIn = scope.inActivity;
        const entered = scope.enterActivity("_Invalid", first!, [], depth, diagnostics);
        parseBlockBody(stream, lineNum, "activity", depth, scope, diagnostics);
        scope.exitActivity(prevIn, entered.prevParams);
      } else if (isPathBlockHeader) {
        scope.validateTopLevelDecl(first!, diagnostics);
        parsePathStepsBlock(stream, lineNum, diagnostics);
      } else {
        consumeUnexpectedIndents(stream, diagnostics);
      }
      continue;
    }

    if (!first) {
      consumeUnexpectedIndents(stream, diagnostics);
      continue;
    }

    // 1. Blocks: when, else, while, activity, path block
    if (isWhenHeader) {
      cursor.advance();
      const condition = parseConditionChain(cursor, true, diagnostics);
      const thenBody = parseBlockBody(stream, lineNum, "when", depth, scope, diagnostics);
      let elseBody: Statement[] | undefined;

      const next = stream.peekLine();
      if (
        next &&
        !stream.hasPendingDedent() &&
        next.tokens[0]?.type === "KW_CORE" &&
        next.tokens[0]?.value === "else"
      ) {
        const elseLine = stream.consumeLine()!;
        const elseCursor = new LineCursor(elseLine.tokens, elseLine.line);
        elseCursor.advance();
        if (!elseCursor.isAtEnd()) {
          const extra = elseCursor.peek()!;
          if (extra.type === "KW_CORE" && extra.value === "when") {
            diagnostics.push(
              createSyntaxDiagnostic("E_SYN_UNEXPECTED_TOKEN", extra.line, {
                column: extra.column,
                message: "'else when' is not supported on a single line.",
                fixTip: "Place a new 'when ... then' block indented inside 'else'.",
              }),
            );
          } else {
            ensureLineConsumed(elseCursor, diagnostics, "'else'");
          }
        }
        elseBody = parseBlockBody(
          stream,
          elseLine.line,
          "else",
          depth,
          scope,
          diagnostics,
        );
      }

      if (condition) {
        const stmt: Statement = {
          kind: "when",
          line: lineNum,
          condition,
          thenBody,
        };
        if (elseBody !== undefined) {
          stmt.elseBody = elseBody;
        }
        stmts.push(stmt);
      }
      continue;
    }

    if (isElseHeader) {
      diagnostics.push(
        createSyntaxDiagnostic("E_SYN_ORPHAN_ELSE", lineNum, {
          column: first.column,
        }),
      );
      parseBlockBody(stream, lineNum, "else", depth, scope, diagnostics);
      continue;
    }

    if (isWhileHeader) {
      cursor.advance();
      const tok1 = cursor.peek(0);
      const tok2 = cursor.peek(1);
      if (
        tok1 &&
        tok1.type === "IDENT" &&
        tok2 &&
        tok2.type === "KW_CORE" &&
        tok2.value === "in"
      ) {
        cursor.advance();
        cursor.advance();
        const collection = parseValueRef(
          cursor,
          diagnostics,
          "Expected collection name after 'in'.",
        );
        const ok = collection !== null && ensureLineConsumed(cursor, diagnostics, "'while ... in'");
        scope.enterWhileIn(tok1, diagnostics);
        const body = parseBlockBody(
          stream,
          lineNum,
          "while ... in",
          depth,
          scope,
          diagnostics,
        );
        scope.exitWhileIn();
        if (ok && collection) {
          stmts.push({
            kind: "whileIn",
            line: lineNum,
            itemVar: tok1.value,
            collection,
            body,
          });
        }
      } else {
        const condition = parseConditionChain(cursor, false, diagnostics);
        const body = parseBlockBody(stream, lineNum, "while", depth, scope, diagnostics);
        if (condition) {
          stmts.push({ kind: "while", line: lineNum, condition, body });
        }
      }
      continue;
    }

    if (isActivityHeader) {
      cursor.advance();
      const idTok = cursor.expect(
        "IDENT",
        undefined,
        diagnostics,
        "Expected an uppercase activity name after 'activity'.",
      );
      const paramTokens: Token[] = [];
      let headerOk = idTok !== null;

      if (headerOk && cursor.consumeIf("KW_CORE", "with")) {
        const p1 = cursor.expect(
          "IDENT",
          undefined,
          diagnostics,
          "Expected an uppercase parameter name after 'with'.",
        );
        if (p1) {
          paramTokens.push(p1);
          while (cursor.consumeIf("COMMA")) {
            const pn = cursor.expect(
              "IDENT",
              undefined,
              diagnostics,
              "Expected an uppercase parameter name after ','.",
            );
            if (pn) {
              paramTokens.push(pn);
            } else {
              headerOk = false;
              break;
            }
          }
        } else {
          headerOk = false;
        }
      }

      if (headerOk) {
        headerOk = ensureLineConsumed(cursor, diagnostics, "'activity' header");
      }

      const entered = scope.enterActivity(
        idTok ? idTok.value : "_Invalid",
        first,
        paramTokens,
        depth,
        diagnostics,
      );
      const body = parseBlockBody(
        stream,
        lineNum,
        "activity",
        depth,
        scope,
        diagnostics,
      );
      scope.exitActivity(entered.prevInActivity, entered.prevParams);

      if (headerOk && idTok) {
        stmts.push({
          kind: "activityDecl",
          line: lineNum,
          id: idTok.value,
          params: entered.params,
          body,
        });
      }
      continue;
    }

    // 2. Path declarations (single-line, typed get, or multi-segment block)
    if (first.type === "KW_CORE" && first.value === "path") {
      scope.validateTopLevelDecl(first, diagnostics);
      cursor.advance();
      const idTok = cursor.expect(
        "IDENT",
        undefined,
        diagnostics,
        "Expected an uppercase path name after 'path'.",
      );

      if (!isPathBlockHeader) {
        if (idTok && cursor.consumeIf("KW_CORE", "is")) {
          if (cursor.consumeIf("KW_CORE", "get")) {
            const idx = parseScalarNoPercent(cursor, "'get'", diagnostics);
            if (
              idx &&
              cursor.expect("KW_CORE", "item", diagnostics) &&
              cursor.expect("KW_CORE", "from", diagnostics)
            ) {
              const setRef = parseValueRef(cursor, diagnostics);
              if (setRef && ensureLineConsumed(cursor, diagnostics, "'path ... is get'")) {
                scope.declareOuter(idTok.value);
                stmts.push({
                  kind: "typedGetDecl",
                  line: lineNum,
                  targetType: "path",
                  id: idTok.value,
                  index: idx,
                  setRef,
                });
              }
            }
          } else if (cursor.expect("KW_CORE", "line", diagnostics, "Expected 'line from ...' or 'get ...' after 'path {Id} is'.")) {
            if (cursor.expect("KW_CORE", "from", diagnostics, "Expected 'from' after 'line'.")) {
              const from = parseTargetExpr(cursor, diagnostics);
              if (from && cursor.expect("KW_CORE", "to", diagnostics, "Expected 'to' in 'path ... is line from ... to ...'.")) {
                const to = parseTargetExpr(cursor, diagnostics);
                let properties: PropertyAssignment[] = [];
                let ok = to !== null;
                if (ok && cursor.consumeIf("KW_CORE", "with")) {
                  const parsedProps = parsePropertyAssignments(cursor, diagnostics);
                  if (!parsedProps) {
                    ok = false;
                  } else {
                    properties = parsedProps;
                  }
                }
                if (ok && to && ensureLineConsumed(cursor, diagnostics, "'path' declaration")) {
                  scope.declareOuter(idTok.value);
                  stmts.push({
                    kind: "pathLineDecl",
                    line: lineNum,
                    id: idTok.value,
                    from,
                    to,
                    properties,
                  });
                }
              }
            }
          }
        } else if (idTok) {
          unexpectedAt(
            cursor,
            diagnostics,
            "Expected 'is' or 'with' after path name.",
          );
        }
        consumeUnexpectedIndents(stream, diagnostics);
        continue;
      }

      // Multi-segment path block
      let properties: PropertyAssignment[] = [];
      let headerOk = idTok !== null;
      if (headerOk && cursor.consumeIf("KW_CORE", "with")) {
        const parsedProps = parsePropertyAssignments(cursor, diagnostics);
        if (!parsedProps) {
          headerOk = false;
        } else {
          properties = parsedProps;
        }
      }
      if (headerOk) {
        headerOk = ensureLineConsumed(cursor, diagnostics, "'path' header");
      }
      if (idTok) {
        scope.declareOuter(idTok.value);
      }
      const steps = parsePathStepsBlock(stream, lineNum, diagnostics);
      if (headerOk && idTok && steps.length > 0) {
        stmts.push({
          kind: "pathBlockDecl",
          line: lineNum,
          id: idTok.value,
          properties,
          steps,
        });
      }
      continue;
    }

    // 3. Single-line statements (must not have an indented block under them)
    let parsed: Statement | null = null;

    if (
      first.type === "KW_CORE" &&
      (first.value === "number" || first.value === "string")
    ) {
      const varType = first.value as "number" | "string";
      scope.validateTopLevelDecl(first, diagnostics);
      cursor.advance();
      const idTok = cursor.expect(
        "IDENT",
        undefined,
        diagnostics,
        `Expected an uppercase variable name after '${varType}'.`,
      );
      if (idTok && cursor.expect("KW_CORE", "is", diagnostics)) {
        const rhs = parseAssignmentRhs(cursor, diagnostics);
        if (rhs && ensureLineConsumed(cursor, diagnostics, `'${varType}' declaration`)) {
          scope.declareOuter(idTok.value);
          parsed = { kind: "varDecl", line: lineNum, varType, id: idTok.value, rhs };
        }
      }
    } else if (first.type === "KW_CORE" && first.value === "shape") {
      scope.validateTopLevelDecl(first, diagnostics);
      cursor.advance();
      const idTok = cursor.expect(
        "IDENT",
        undefined,
        diagnostics,
        "Expected an uppercase shape name after 'shape'.",
      );
      if (idTok && cursor.expect("KW_CORE", "is", diagnostics)) {
        if (cursor.consumeIf("KW_CORE", "get")) {
          const idx = parseScalarNoPercent(cursor, "'get'", diagnostics);
          if (
            idx &&
            cursor.expect("KW_CORE", "item", diagnostics) &&
            cursor.expect("KW_CORE", "from", diagnostics)
          ) {
            const setRef = parseValueRef(cursor, diagnostics);
            if (setRef && ensureLineConsumed(cursor, diagnostics, "'shape ... is get'")) {
              scope.declareOuter(idTok.value);
              parsed = {
                kind: "typedGetDecl",
                line: lineNum,
                targetType: "shape",
                id: idTok.value,
                index: idx,
                setRef,
              };
            }
          }
        } else {
          const kindTok = cursor.peek();
          if (
            !kindTok ||
            kindTok.type !== "KW_CORE" ||
            !SHAPE_KINDS.has(kindTok.value)
          ) {
            unexpectedAt(
              cursor,
              diagnostics,
              "Expected a lowercase shape type ('square', 'rectangle', 'circle', 'triangle', or 'oval').",
            );
          } else {
            cursor.advance();
            let properties: PropertyAssignment[] = [];
            let ok = true;
            if (cursor.consumeIf("KW_CORE", "with")) {
              const p = parsePropertyAssignments(cursor, diagnostics);
              if (!p) {
                ok = false;
              } else {
                properties = p;
              }
            }
            if (ok && ensureLineConsumed(cursor, diagnostics, "'shape' declaration")) {
              scope.declareOuter(idTok.value);
              parsed = {
                kind: "shapeDecl",
                line: lineNum,
                id: idTok.value,
                shapeKind: kindTok.value as ShapeKind,
                properties,
              };
            }
          }
        }
      }
    } else if (first.type === "KW_CORE" && first.value === "group") {
      scope.validateTopLevelDecl(first, diagnostics);
      cursor.advance();
      const idTok = cursor.expect(
        "IDENT",
        undefined,
        diagnostics,
        "Expected an uppercase group name after 'group'.",
      );
      if (idTok) {
        if (cursor.consumeIf("KW_CORE", "is")) {
          if (cursor.expect("KW_CORE", "get", diagnostics)) {
            const idx = parseScalarNoPercent(cursor, "'get'", diagnostics);
            if (
              idx &&
              cursor.expect("KW_CORE", "item", diagnostics) &&
              cursor.expect("KW_CORE", "from", diagnostics)
            ) {
              const setRef = parseValueRef(cursor, diagnostics);
              if (setRef && ensureLineConsumed(cursor, diagnostics, "'group ... is get'")) {
                scope.declareOuter(idTok.value);
                parsed = {
                  kind: "typedGetDecl",
                  line: lineNum,
                  targetType: "group",
                  id: idTok.value,
                  index: idx,
                  setRef,
                };
              }
            }
          }
        } else if (cursor.expect("KW_CORE", "of", diagnostics, "Expected 'of' followed by group members.")) {
          const members: ValueRef[] = [];
          const m1 = parseValueRef(cursor, diagnostics, "Expected member shape or group name after 'of'.");
          let ok = m1 !== null;
          if (m1) {
            members.push(m1);
          }
          while (ok && cursor.consumeIf("COMMA")) {
            const mn = parseValueRef(cursor, diagnostics, "Expected member shape or group name after ','.");
            if (!mn) {
              ok = false;
            } else {
              members.push(mn);
            }
          }
          let properties: PropertyAssignment[] = [];
          if (ok && cursor.consumeIf("KW_CORE", "with")) {
            const p = parsePropertyAssignments(cursor, diagnostics);
            if (!p) {
              ok = false;
            } else {
              properties = p;
            }
          }
          if (ok && ensureLineConsumed(cursor, diagnostics, "'group' declaration")) {
            scope.declareOuter(idTok.value);
            parsed = {
              kind: "groupDecl",
              line: lineNum,
              id: idTok.value,
              members,
              properties,
            };
          }
        }
      }
    } else if (first.type === "KW_CORE" && first.value === "point") {
      scope.validateTopLevelDecl(first, diagnostics);
      cursor.advance();
      const idTok = cursor.expect(
        "IDENT",
        undefined,
        diagnostics,
        "Expected an uppercase point name after 'point'.",
      );
      if (idTok && cursor.expect("KW_CORE", "is", diagnostics)) {
        if (cursor.consumeIf("KW_CORE", "get")) {
          const idx = parseScalarNoPercent(cursor, "'get'", diagnostics);
          if (
            idx &&
            cursor.expect("KW_CORE", "item", diagnostics) &&
            cursor.expect("KW_CORE", "from", diagnostics)
          ) {
            const setRef = parseValueRef(cursor, diagnostics);
            if (setRef && ensureLineConsumed(cursor, diagnostics, "'point ... is get'")) {
              scope.declareOuter(idTok.value);
              parsed = {
                kind: "typedGetDecl",
                line: lineNum,
                targetType: "point",
                id: idTok.value,
                index: idx,
                setRef,
              };
            }
          }
        } else {
          const target = parseTargetExpr(cursor, diagnostics);
          if (target && ensureLineConsumed(cursor, diagnostics, "'point' declaration")) {
            scope.declareOuter(idTok.value);
            parsed = { kind: "pointDecl", line: lineNum, id: idTok.value, target };
          }
        }
      }
    } else if (first.type === "KW_CORE" && first.value === "set") {
      scope.validateTopLevelDecl(first, diagnostics);
      cursor.advance();
      const idTok = cursor.expect(
        "IDENT",
        undefined,
        diagnostics,
        "Expected an uppercase collection name after 'set'.",
      );
      if (idTok && cursor.expect("KW_CORE", "of", diagnostics, "Expected 'of' after collection name.")) {
        const items: ScalarExpr[] = [];
        const firstItem = parseScalarNoPercent(cursor, "'set'", diagnostics);
        let ok = firstItem !== null;
        if (firstItem) {
          items.push(firstItem);
        }
        while (ok && cursor.consumeIf("COMMA")) {
          const nextItem = parseScalarNoPercent(cursor, "'set'", diagnostics);
          if (!nextItem) {
            ok = false;
          } else {
            items.push(nextItem);
          }
        }
        if (ok && ensureLineConsumed(cursor, diagnostics, "'set' declaration")) {
          scope.declareOuter(idTok.value);
          parsed = { kind: "setDecl", line: lineNum, id: idTok.value, items };
        }
      }
    } else if (first.type === "KW_CORE" && first.value === "add") {
      cursor.advance();
      const item = parseScalarNoPercent(cursor, "'add'", diagnostics);
      if (item && cursor.expect("KW_CORE", "to", diagnostics)) {
        const target = parseValueRef(cursor, diagnostics);
        if (target && ensureLineConsumed(cursor, diagnostics, "'add'")) {
          parsed = { kind: "add", line: lineNum, item, target };
        }
      }
    } else if (first.type === "KW_CORE" && first.value === "remove") {
      cursor.advance();
      const item = parseScalarNoPercent(cursor, "'remove'", diagnostics);
      if (item && cursor.expect("KW_CORE", "from", diagnostics)) {
        const target = parseValueRef(cursor, diagnostics);
        if (target && ensureLineConsumed(cursor, diagnostics, "'remove'")) {
          parsed = { kind: "remove", line: lineNum, item, target };
        }
      }
    } else if (first.type === "KW_CORE" && first.value === "item") {
      cursor.advance();
      const index = parseScalarNoPercent(cursor, "'item'", diagnostics);
      if (index && cursor.expect("KW_CORE", "from", diagnostics)) {
        const setRef = parseValueRef(cursor, diagnostics);
        if (setRef && cursor.expect("KW_CORE", "is", diagnostics)) {
          const value = parseScalarNoPercent(cursor, "'item ... is'", diagnostics);
          if (value && ensureLineConsumed(cursor, diagnostics, "'item ... is'")) {
            parsed = { kind: "setItem", line: lineNum, index, setRef, value };
          }
        }
      }
    } else if (first.type === "KW_CORE" && first.value === "do") {
      cursor.advance();
      const actTok = cursor.expect(
        "IDENT",
        undefined,
        diagnostics,
        "Expected an uppercase activity name after 'do'.",
      );
      if (actTok) {
        const args: ScalarExpr[] = [];
        let ok = true;
        if (cursor.consumeIf("KW_CORE", "with")) {
          const arg1 = parseScalarNoPercent(cursor, "'do ... with'", diagnostics);
          if (!arg1) {
            ok = false;
          } else {
            args.push(arg1);
            while (ok && cursor.consumeIf("COMMA")) {
              const argn = parseScalarNoPercent(cursor, "'do ... with'", diagnostics);
              if (!argn) {
                ok = false;
              } else {
                args.push(argn);
              }
            }
          }
        }
        if (ok && ensureLineConsumed(cursor, diagnostics, "'do'")) {
          parsed = { kind: "do", line: lineNum, activityId: actTok.value, args };
        }
      }
    } else if (first.type === "KW_CORE" && first.value === "wait") {
      cursor.advance();
      if (cursor.isAtEnd()) {
        parsed = { kind: "wait", line: lineNum, mode: "default" };
      } else if (cursor.consumeIf("KW_CORE", "async")) {
        if (ensureLineConsumed(cursor, diagnostics, "'wait async'")) {
          parsed = { kind: "wait", line: lineNum, mode: "async" };
        }
      } else {
        const amount = parseScalarNoPercent(cursor, "'wait'", diagnostics);
        if (amount) {
          const unitTok = cursor.peek();
          if (
            !unitTok ||
            unitTok.type !== "KW_CORE" ||
            !TIME_UNITS.has(unitTok.value)
          ) {
            unexpectedAt(
              cursor,
              diagnostics,
              "Expected 'milliseconds', 'seconds', or 'minutes' in 'wait'.",
            );
          } else {
            cursor.advance();
            if (ensureLineConsumed(cursor, diagnostics, "'wait'")) {
              parsed = {
                kind: "wait",
                line: lineNum,
                mode: "timed",
                duration: { amount, unit: unitTok.value as TimeUnit },
              };
            }
          }
        }
      }
    } else if (first.type === "KW_CORE" && first.value === "async") {
      cursor.advance();
      parsed = parseAnimationStatement(lineNum, true, cursor, diagnostics);
    } else if (
      first.type === "KW_CORE" &&
      (first.value === "move" ||
        first.value === "resize" ||
        first.value === "rotate" ||
        first.value === "recolor" ||
        first.value === "draw" ||
        first.value === "erase")
    ) {
      parsed = parseAnimationStatement(lineNum, false, cursor, diagnostics);
    } else if (first.type === "IDENT" || first.type === "VAR_REF") {
      const target: ValueRef = {
        kind: first.type === "IDENT" ? "ident" : "varRef",
        name: first.value,
      };
      cursor.advance();
      const verb = cursor.peek();
      if (!verb) {
        unexpectedAt(
          cursor,
          diagnostics,
          `Incomplete instruction starting with '${first.value}'.`,
        );
      } else if (verb.type === "KW_CORE" && verb.value === "is") {
        if (first.type === "VAR_REF") {
          diagnostics.push(
            createSyntaxDiagnostic("E_SYN_UNEXPECTED_TOKEN", first.line, {
              column: first.column,
              message: `Write '${first.value} is ...' without '$' on the left side of 'is'.`,
            }),
          );
        } else {
          cursor.advance();
          const rhs = parseAssignmentRhs(cursor, diagnostics);
          if (rhs && ensureLineConsumed(cursor, diagnostics, "assignment")) {
            parsed = { kind: "assign", line: lineNum, id: first.value, rhs };
          }
        }
      } else if (verb.type === "KW_CORE" && verb.value === "have") {
        cursor.advance();
        const properties = parsePropertyAssignments(cursor, diagnostics);
        if (properties && ensureLineConsumed(cursor, diagnostics, "'have'")) {
          parsed = { kind: "have", line: lineNum, target, properties };
        }
      } else if (verb.type === "KW_CORE" && verb.value === "contains") {
        cursor.advance();
        const text = parseScalarNoPercent(cursor, "'contains'", diagnostics);
        if (text && ensureLineConsumed(cursor, diagnostics, "'contains'")) {
          parsed = { kind: "contains", line: lineNum, target, text };
        }
      } else if (verb.type === "KW_CORE" && verb.value === "goes") {
        cursor.advance();
        const dirTok = cursor.peek();
        if (
          !dirTok ||
          dirTok.type !== "KW_CORE" ||
          (dirTok.value !== "front" && dirTok.value !== "back")
        ) {
          unexpectedAt(
            cursor,
            diagnostics,
            "Expected 'front' or 'back' after 'goes'.",
          );
        } else {
          cursor.advance();
          const placement = dirTok.value as "front" | "back";
          let reference: ValueRef | undefined;
          let ok = true;
          if (cursor.consumeIf("KW_CORE", "from")) {
            const ref = parseValueRef(cursor, diagnostics);
            if (!ref) {
              ok = false;
            } else {
              reference = ref;
            }
          }
          if (ok && ensureLineConsumed(cursor, diagnostics, "'goes'")) {
            parsed =
              reference !== undefined
                ? { kind: "goes", line: lineNum, target, placement, reference }
                : { kind: "goes", line: lineNum, target, placement };
          }
        }
      } else {
        unexpectedAt(
          cursor,
          diagnostics,
          `Unexpected '${verb.value}' after '${first.value}'. Expected 'is', 'have', 'contains', or 'goes'.`,
        );
      }
    } else {
      unexpectedAt(
        cursor,
        diagnostics,
        `Unrecognized instruction starting with '${first.value}'.`,
      );
    }

    if (parsed !== null) {
      stmts.push(parsed);
    }
    consumeUnexpectedIndents(stream, diagnostics);
  }

  return stmts;
}

export function parseProgram(
  tokens: readonly Token[],
  lexDiagnostics: readonly Diagnostic[],
): ParseResult {
  const diagnostics: Diagnostic[] = [...lexDiagnostics];
  const stream = groupLines(tokens, lexDiagnostics);
  const scope = new ScopeTracker();
  const statements = parseStatementsUntilDedent(stream, 0, scope, diagnostics);

  const hasSyntaxError = diagnostics.some((d) => d.severity === "syntax");
  return {
    ast: hasSyntaxError ? null : { statements },
    diagnostics,
  };
}
