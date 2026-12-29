import type {
  ArithExpr,
  AssignmentRhs,
  AtomicCondition,
  AxisSlotExpr,
  ConditionChain,
  ConditionOperand,
  MathHelperName,
  Point2D,
  PointLiteralExpr,
  ScalarExpr,
  TargetExpr,
  ValueRef,
} from "../types.js";
import { resolveCanvasCompass } from "../geometry/index.js";
import {
  createPointRuntime,
  markPointDependentPathsDirty,
  throwRuntimeError,
  type BindingCell,
  type PathEndpointRef,
  type PointRuntime,
  type RuntimeEnv,
  type VisualNode,
} from "./env.js";
import { getShapeGeometryProp, type Scene } from "./scene.js";

const NUMERIC_STRING_RE = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/;

function cleanZero(n: number): number {
  return Object.is(n, -0) ? 0 : n;
}

export function angleToDegrees(value: number, unit: "deg" | "rad"): number {
  return unit === "rad" ? cleanZero((value * 180) / Math.PI) : cleanZero(value);
}

export function angleToRadians(value: number, unit: "deg" | "rad"): number {
  return unit === "deg" ? cleanZero((value * Math.PI) / 180) : cleanZero(value);
}

export function coerceCellToNumber(cell: BindingCell, line: number): number {
  switch (cell.kind) {
    case "number":
      return cell.value;
    case "string": {
      const trimmed = cell.value.trim();
      if (trimmed.length > 0 && NUMERIC_STRING_RE.test(trimmed)) {
        const parsed = Number(trimmed);
        if (Number.isFinite(parsed)) {
          return cleanZero(parsed);
        }
      }
      return cell.value.length;
    }
    case "set":
      return cell.value.items.length;
    case "shape":
    case "group":
    case "point":
    case "path":
      throwRuntimeError(
        "E_RUN_TYPE_CONVERSION",
        line,
        `Cannot convert a '${cell.kind}' value into a number.`,
      );
  }
}

export function coerceCellToString(cell: BindingCell, line: number): string {
  switch (cell.kind) {
    case "string":
      return cell.value;
    case "number":
      return String(cleanZero(cell.value));
    case "point":
      return `(${cleanZero(cell.value.horizontal)}, ${cleanZero(cell.value.vertical)})`;
    case "set": {
      const parts = cell.value.items.map((item) => coerceCellToString(item, line));
      return parts.join(", ");
    }
    case "shape":
    case "group":
    case "path":
      throwRuntimeError(
        "E_RUN_TYPE_CONVERSION",
        line,
        `Cannot convert a '${cell.kind}' value into text.`,
      );
  }
}

export function coerceCellToPoint(
  cell: BindingCell,
  scene: Scene,
  line: number,
): Point2D {
  if (cell.kind === "point") {
    return {
      horizontal: cell.value.horizontal,
      vertical: cell.value.vertical,
    };
  }
  if (cell.kind === "shape") {
    const visible = scene.isNodeEffectivelyVisible(cell.value);
    if (!visible || cell.value.position === null) {
      throwRuntimeError(
        "E_RUN_HIDDEN_TARGET",
        line,
        `Cannot read point position from hidden shape '${cell.value.id}'.`,
      );
    }
    return {
      horizontal: cell.value.position.horizontal,
      vertical: cell.value.position.vertical,
    };
  }
  throwRuntimeError(
    "E_RUN_TYPE_CONVERSION",
    line,
    `Cannot convert a '${cell.kind}' value into a point.`,
  );
}

export function coerceCellToSetItems(
  cell: BindingCell,
  line: number,
): BindingCell[] {
  if (cell.kind === "set") {
    return cell.value.items;
  }
  if (cell.kind === "point") {
    return [
      { kind: "number", value: cell.value.horizontal },
      { kind: "number", value: cell.value.vertical },
    ];
  }
  throwRuntimeError(
    "E_RUN_TYPE_CONVERSION",
    line,
    `Cannot iterate or index a '${cell.kind}' value as a set.`,
  );
}

export interface EvaluatedScalar {
  cell: BindingCell;
  angleInfo?: { value: number; unit: "deg" | "rad" };
}

export function evalScalar(
  expr: ScalarExpr,
  env: RuntimeEnv,
  line: number,
): EvaluatedScalar {
  switch (expr.kind) {
    case "number":
      return { cell: { kind: "number", value: cleanZero(expr.value) } };
    case "string":
      return { cell: { kind: "string", value: expr.value } };
    case "angle":
      return {
        cell: {
          kind: "number",
          value: angleToDegrees(expr.value, expr.unit),
        },
        angleInfo: { value: expr.value, unit: expr.unit },
      };
    case "ident":
    case "varRef": {
      const cell = env.lookup(expr.name, line);
      return { cell };
    }
  }
}

export function evalScalarAsNumber(
  expr: ScalarExpr,
  env: RuntimeEnv,
  line: number,
): number {
  const res = evalScalar(expr, env, line);
  return coerceCellToNumber(res.cell, line);
}

export function evalScalarAsString(
  expr: ScalarExpr,
  env: RuntimeEnv,
  line: number,
): string {
  const res = evalScalar(expr, env, line);
  return coerceCellToString(res.cell, line);
}

export function evalScalarAsAngleDeg(
  expr: ScalarExpr,
  env: RuntimeEnv,
  line: number,
): number {
  const res = evalScalar(expr, env, line);
  return coerceCellToNumber(res.cell, line);
}

export function evalAxisSlot(
  slot: AxisSlotExpr,
  axis: "x" | "y",
  currentVal: number,
  env: RuntimeEnv,
  line: number,
): number {
  switch (slot.kind) {
    case "current":
      return currentVal;
    case "number": {
      const raw = slot.isPercent
        ? (slot.value / 100) * (axis === "x" ? 640 : 360)
        : slot.value;
      if (!Number.isFinite(raw)) {
        throwRuntimeError(
          "E_RUN_MATH_DOMAIN",
          line,
          "Coordinate value must be a finite number.",
        );
      }
      return cleanZero(raw);
    }
    case "varRef": {
      const cell = env.lookup(slot.name, line);
      const num = coerceCellToNumber(cell, line);
      const raw = slot.isPercent
        ? (num / 100) * (axis === "x" ? 640 : 360)
        : num;
      if (!Number.isFinite(raw)) {
        throwRuntimeError(
          "E_RUN_MATH_DOMAIN",
          line,
          "Coordinate value must be a finite number.",
        );
      }
      return cleanZero(raw);
    }
  }
}

export function evalPointLiteral(
  expr: PointLiteralExpr,
  currentPos: Point2D | null,
  env: RuntimeEnv,
  line: number,
): Point2D {
  const curX = currentPos?.horizontal ?? 0;
  const curY = currentPos?.vertical ?? 0;
  return {
    horizontal: evalAxisSlot(expr.horizontal, "x", curX, env, line),
    vertical: evalAxisSlot(expr.vertical, "y", curY, env, line),
  };
}

export function evalTargetAsCanvasPoint(
  target: TargetExpr,
  currentPos: Point2D | null,
  env: RuntimeEnv,
  scene: Scene,
  line: number,
): Point2D {
  switch (target.kind) {
    case "pointLiteral":
      return evalPointLiteral(target, currentPos, env, line);
    case "compass":
      return resolveCanvasCompass(target.indicator);
    case "ident":
    case "varRef": {
      const cell = env.lookup(target.name, line);
      return coerceCellToPoint(cell, scene, line);
    }
  }
}

export function evalPathEndpoint(
  target: TargetExpr,
  pathOrigin: Point2D,
  env: RuntimeEnv,
  line: number,
): PathEndpointRef {
  switch (target.kind) {
    case "pointLiteral":
      return {
        kind: "static",
        point: evalPointLiteral(target, { horizontal: 0, vertical: 0 }, env, line),
      };
    case "compass": {
      const canvasPt = resolveCanvasCompass(target.indicator);
      return {
        kind: "static",
        point: {
          horizontal: cleanZero(canvasPt.horizontal - pathOrigin.horizontal),
          vertical: cleanZero(canvasPt.vertical - pathOrigin.vertical),
        },
      };
    }
    case "ident":
    case "varRef": {
      const cell = env.lookup(target.name, line);
      if (cell.kind === "point") {
        return { kind: "livePoint", point: cell.value };
      }
      if (cell.kind === "shape") {
        if (cell.value.position === null) {
          throwRuntimeError(
            "E_RUN_HIDDEN_TARGET",
            line,
            `Cannot target hidden shape '${cell.value.id}' in path step because it has 'none position'.`,
          );
        }
        return {
          kind: "static",
          point: {
            horizontal: cleanZero(cell.value.position.horizontal - pathOrigin.horizontal),
            vertical: cleanZero(cell.value.position.vertical - pathOrigin.vertical),
          },
        };
      }
      throwRuntimeError(
        "E_RUN_TYPE_CONVERSION",
        line,
        `Cannot use '${target.name}' (type '${cell.kind}') as a path coordinate.`,
      );
    }
  }
}

export function evalArith(
  expr: ArithExpr,
  env: RuntimeEnv,
  line: number,
): number {
  switch (expr.kind) {
    case "number":
      return cleanZero(expr.value);
    case "ident":
    case "varRef": {
      const cell = env.lookup(expr.name, line);
      return coerceCellToNumber(cell, line);
    }
    case "unaryMinus": {
      const v = evalArith(expr.operand, env, line);
      return cleanZero(-v);
    }
    case "binary": {
      const left = evalArith(expr.left, env, line);
      const right = evalArith(expr.right, env, line);
      let result: number;
      switch (expr.op) {
        case "+":
          result = left + right;
          break;
        case "-":
          result = left - right;
          break;
        case "*":
          result = left * right;
          break;
        case "/":
          if (right === 0) {
            throwRuntimeError(
              "E_RUN_DIV_ZERO",
              line,
              "Cannot divide by 0 in 'operation of'.",
            );
          }
          result = left / right;
          break;
        case "%":
          if (right === 0) {
            throwRuntimeError(
              "E_RUN_DIV_ZERO",
              line,
              "Cannot take modulo (%) by 0 in 'operation of'.",
            );
          }
          result = left % right;
          break;
      }
      if (!Number.isFinite(result)) {
        throwRuntimeError(
          "E_RUN_MATH_DOMAIN",
          line,
          "Arithmetic operation produced a non-finite result.",
        );
      }
      return cleanZero(result);
    }
  }
}

export function evalMathHelper(
  helper: MathHelperName,
  args: readonly ScalarExpr[],
  env: RuntimeEnv,
  line: number,
): number {
  const evalTrigArgRad = (arg: ScalarExpr): number => {
    const res = evalScalar(arg, env, line);
    if (res.angleInfo !== undefined) {
      return angleToRadians(res.angleInfo.value, res.angleInfo.unit);
    }
    return coerceCellToNumber(res.cell, line);
  };

  let result: number;
  switch (helper) {
    case "sin": {
      const rad = evalTrigArgRad(args[0]!);
      if (!Number.isFinite(rad)) {
        throwRuntimeError("E_RUN_MATH_DOMAIN", line, "'sin' input must be finite.");
      }
      result = Math.sin(rad);
      break;
    }
    case "cos": {
      const rad = evalTrigArgRad(args[0]!);
      if (!Number.isFinite(rad)) {
        throwRuntimeError("E_RUN_MATH_DOMAIN", line, "'cos' input must be finite.");
      }
      result = Math.cos(rad);
      break;
    }
    case "tan": {
      const rad = evalTrigArgRad(args[0]!);
      if (!Number.isFinite(rad)) {
        throwRuntimeError("E_RUN_MATH_DOMAIN", line, "'tan' input must be finite.");
      }
      result = Math.tan(rad);
      break;
    }
    case "pow": {
      const base = evalScalarAsNumber(args[0]!, env, line);
      const exp = evalScalarAsNumber(args[1]!, env, line);
      result = Math.pow(base, exp);
      break;
    }
    case "sqrt": {
      const val = evalScalarAsNumber(args[0]!, env, line);
      if (!Number.isFinite(val) || val < 0) {
        throwRuntimeError(
          "E_RUN_MATH_DOMAIN",
          line,
          `Cannot compute 'sqrt' of ${val} (must be >= 0).`,
        );
      }
      result = Math.sqrt(val);
      break;
    }
    case "log": {
      const val = evalScalarAsNumber(args[0]!, env, line);
      if (!Number.isFinite(val) || val <= 0) {
        throwRuntimeError(
          "E_RUN_MATH_DOMAIN",
          line,
          `Cannot compute 'log' of ${val} (must be > 0).`,
        );
      }
      result = Math.log(val);
      break;
    }
    case "log10": {
      const val = evalScalarAsNumber(args[0]!, env, line);
      if (!Number.isFinite(val) || val <= 0) {
        throwRuntimeError(
          "E_RUN_MATH_DOMAIN",
          line,
          `Cannot compute 'log10' of ${val} (must be > 0).`,
        );
      }
      result = Math.log10(val);
      break;
    }
    case "abs": {
      const val = evalScalarAsNumber(args[0]!, env, line);
      result = Math.abs(val);
      break;
    }
    case "round": {
      const val = evalScalarAsNumber(args[0]!, env, line);
      result = Math.round(val);
      break;
    }
    case "floor": {
      const val = evalScalarAsNumber(args[0]!, env, line);
      result = Math.floor(val);
      break;
    }
    case "ceil": {
      const val = evalScalarAsNumber(args[0]!, env, line);
      result = Math.ceil(val);
      break;
    }
    case "min": {
      const vals = args.map((a) => evalScalarAsNumber(a, env, line));
      for (const v of vals) {
        if (!Number.isFinite(v)) {
          throwRuntimeError("E_RUN_MATH_DOMAIN", line, "'min' inputs must be finite.");
        }
      }
      result = Math.min(...vals);
      break;
    }
    case "max": {
      const vals = args.map((a) => evalScalarAsNumber(a, env, line));
      for (const v of vals) {
        if (!Number.isFinite(v)) {
          throwRuntimeError("E_RUN_MATH_DOMAIN", line, "'max' inputs must be finite.");
        }
      }
      result = Math.max(...vals);
      break;
    }
  }

  if (!Number.isFinite(result)) {
    throwRuntimeError(
      "E_RUN_MATH_DOMAIN",
      line,
      `'${helper}' produced a non-finite result.`,
    );
  }
  return cleanZero(result);
}

export function resolveOneBasedIndex(
  indexExpr: ScalarExpr,
  length: number,
  targetName: string,
  env: RuntimeEnv,
  line: number,
): number {
  const idx = evalScalarAsNumber(indexExpr, env, line);
  if (!Number.isInteger(idx) || idx < 1 || idx > length) {
    throwRuntimeError(
      "E_RUN_INDEX_RANGE",
      line,
      `Cannot access item ${idx} from '${targetName}' because valid 1-based positions are 1 to ${length}.`,
    );
  }
  return idx - 1;
}

export function evalAssignmentRhs(
  rhs: AssignmentRhs,
  env: RuntimeEnv,
  scene: Scene,
  rng: () => number,
  currentPoint: PointRuntime | null,
  line: number,
): BindingCell {
  switch (rhs.kind) {
    case "scalar": {
      const res = evalScalar(rhs.expr, env, line);
      if (rhs.expr.kind === "ident" || rhs.expr.kind === "varRef") {
        // Clone primitive cell when assigning into a new scalar var, or pass reference cell for elements
        const src = res.cell;
        if (src.kind === "number") {
          return { kind: "number", value: src.value };
        }
        if (src.kind === "string") {
          return { kind: "string", value: src.value };
        }
        return src;
      }
      return res.cell;
    }
    case "point": {
      const pt = evalTargetAsCanvasPoint(
        rhs.target,
        currentPoint
          ? { horizontal: currentPoint.horizontal, vertical: currentPoint.vertical }
          : { horizontal: 0, vertical: 0 },
        env,
        scene,
        line,
      );
      return {
        kind: "point",
        value: createPointRuntime(pt.horizontal, pt.vertical),
      };
    }
    case "random": {
      const min = evalScalarAsNumber(rhs.min, env, line);
      const max = evalScalarAsNumber(rhs.max, env, line);
      if (!Number.isFinite(min) || !Number.isFinite(max) || min > max) {
        throwRuntimeError(
          "E_RUN_MATH_DOMAIN",
          line,
          `Invalid 'random' range from ${min} to ${max} (minimum must be <= maximum and finite).`,
        );
      }
      if (min === max) {
        return { kind: "number", value: cleanZero(min) };
      }
      const r = rng();
      const raw = min + r * (max - min);
      const clamped = Math.min(max, Math.max(min, raw));
      return { kind: "number", value: cleanZero(clamped) };
    }
    case "concatenate": {
      const sep = evalScalarAsString(rhs.separator, env, line);
      const parts = rhs.items.map((item) => evalScalarAsString(item, env, line));
      return { kind: "string", value: parts.join(sep) };
    }
    case "operation": {
      const val = evalArith(rhs.expr, env, line);
      return { kind: "number", value: val };
    }
    case "helper": {
      const val = evalMathHelper(rhs.helper, rhs.args, env, line);
      return { kind: "number", value: val };
    }
    case "get": {
      const setCell = env.lookup(rhs.setRef.name, line);
      const items = coerceCellToSetItems(setCell, line);
      const zeroIdx = resolveOneBasedIndex(
        rhs.index,
        items.length,
        rhs.setRef.name,
        env,
        line,
      );
      return items[zeroIdx]!;
    }
  }
}

export function applyPointUpdate(
  targetPoint: PointRuntime,
  newPt: Point2D,
): void {
  targetPoint.horizontal = cleanZero(newPt.horizontal);
  targetPoint.vertical = cleanZero(newPt.vertical);
  markPointDependentPathsDirty(targetPoint);
}

export function evalPropertyRead(
  path: readonly string[],
  targetRef: ValueRef,
  env: RuntimeEnv,
  scene: Scene,
  line: number,
): BindingCell {
  const cell = env.lookup(targetRef.name, line);

  if (path.length === 1 && (path[0] === "horizontal" || path[0] === "vertical")) {
    const pt = coerceCellToPoint(cell, scene, line);
    return {
      kind: "number",
      value: path[0] === "horizontal" ? pt.horizontal : pt.vertical,
    };
  }

  if (
    cell.kind !== "shape" &&
    cell.kind !== "group" &&
    cell.kind !== "path"
  ) {
    throwRuntimeError(
      "E_RUN_MISSING_PROPERTY",
      line,
      `'${targetRef.name}' (type '${cell.kind}') does not have property '${path.join(" ")}'.`,
    );
  }

  const node: VisualNode = cell.value;

  if (path[0] === "position") {
    const visible = scene.isNodeEffectivelyVisible(node);
    if (!visible || node.position === null) {
      throwRuntimeError(
        "E_RUN_HIDDEN_TARGET",
        line,
        `Cannot read 'position' from '${node.id}' because it is hidden or empty.`,
      );
    }
    if (path.length === 1) {
      return {
        kind: "point",
        value: createPointRuntime(node.position.horizontal, node.position.vertical),
      };
    }
    if (path[1] === "horizontal") {
      return { kind: "number", value: node.position.horizontal };
    }
    if (path[1] === "vertical") {
      return { kind: "number", value: node.position.vertical };
    }
  }

  if (path[0] === "size") {
    const layout = scene.getNodeLayout(node);
    if (path[1] === "width") {
      return { kind: "number", value: layout.size.width };
    }
    if (path[1] === "height") {
      return { kind: "number", value: layout.size.height };
    }
  }

  if (path[0] === "orientation") {
    return { kind: "number", value: node.orientationDeg };
  }

  if (path[0] === "anchor") {
    return { kind: "string", value: node.anchor };
  }

  if (path[0] === "background" && path[1] === "color") {
    if (node.backgroundColor === null || (node.nodeKind === "path" && !node.closed)) {
      throwRuntimeError(
        "E_RUN_NONE_PROPERTY",
        line,
        `Cannot read 'background color' from '${node.id}' because it is currently set to 'none'.`,
      );
    }
    return { kind: "string", value: node.backgroundColor };
  }

  if (path[0] === "border") {
    if (node.borderColor === null) {
      throwRuntimeError(
        "E_RUN_NONE_PROPERTY",
        line,
        `Cannot read 'border ${path[1]}' from '${node.id}' because border is currently set to 'none'.`,
      );
    }
    if (path[1] === "color") {
      return { kind: "string", value: node.borderColor };
    }
    if (path[1] === "weight") {
      return { kind: "number", value: node.borderWeight };
    }
    if (path[1] === "style") {
      return { kind: "string", value: node.borderStyle };
    }
  }

  if (path[0] === "text") {
    if (node.textColor === null) {
      throwRuntimeError(
        "E_RUN_NONE_PROPERTY",
        line,
        `Cannot read 'text ${path[1]}' from '${node.id}' because text is currently set to 'none'.`,
      );
    }
    if (path[1] === "color") {
      return { kind: "string", value: node.textColor };
    }
    if (path[1] === "weight") {
      return { kind: "number", value: node.textWeight };
    }
    if (path[1] === "format") {
      return { kind: "string", value: node.textFormat };
    }
  }

  const propName = path[0];
  if (propName !== undefined) {
    if (propName === "length" && node.nodeKind === "path") {
      const lut = scene.getOrRebuildPathLut(node);
      return { kind: "number", value: lut.arcLength };
    }
    if (node.nodeKind === "shape") {
      const val = getShapeGeometryProp(node.dims, propName);
      if (val !== null) {
        return { kind: "number", value: val };
      }
    }
  }

  throwRuntimeError(
    "E_RUN_MISSING_PROPERTY",
    line,
    `'${node.id}' does not have property '${path.join(" ")}'.`,
  );
}

type ResolvedConditionVal =
  | { kind: "cell"; cell: BindingCell }
  | { kind: "pointLiteral"; point: Point2D }
  | { kind: "compass"; indicator: string };

function evalConditionOperand(
  operand: ConditionOperand,
  env: RuntimeEnv,
  scene: Scene,
  line: number,
): ResolvedConditionVal {
  switch (operand.kind) {
    case "scalar":
      return { kind: "cell", cell: evalScalar(operand.expr, env, line).cell };
    case "point":
      return {
        kind: "pointLiteral",
        point: evalPointLiteral(operand.expr, { horizontal: 0, vertical: 0 }, env, line),
      };
    case "compass":
      return { kind: "compass", indicator: operand.expr.indicator };
    case "property":
      return {
        kind: "cell",
        cell: evalPropertyRead(operand.path, operand.target, env, scene, line),
      };
  }
}

function resolvedToCellForEquality(
  val: ResolvedConditionVal,
): BindingCell | { kind: "compass"; indicator: string } {
  if (val.kind === "cell") return val.cell;
  if (val.kind === "pointLiteral") {
    return {
      kind: "point",
      value: createPointRuntime(val.point.horizontal, val.point.vertical),
    };
  }
  return { kind: "compass", indicator: val.indicator };
}

function resolvedToNumber(
  val: ResolvedConditionVal,
  line: number,
): number {
  if (val.kind !== "cell") {
    throwRuntimeError(
      "E_RUN_TYPE_CONVERSION",
      line,
      "Cannot use a point or compass direction in a numeric greater/less comparison.",
    );
  }
  return coerceCellToNumber(val.cell, line);
}

function evalEquality(
  leftOp: ResolvedConditionVal,
  rightOp: ResolvedConditionVal,
  scene: Scene,
  line: number,
): boolean {
  const l = resolvedToCellForEquality(leftOp);
  const r = resolvedToCellForEquality(rightOp);

  // Handle compass comparisons
  if (l.kind === "compass" && r.kind === "compass") {
    return l.indicator === r.indicator;
  }
  if (l.kind === "compass") {
    return compareCompassWithCell(l.indicator, r as BindingCell, scene, line);
  }
  if (r.kind === "compass") {
    return compareCompassWithCell(r.indicator, l, scene, line);
  }

  // Same type equality
  if (l.kind === r.kind) {
    switch (l.kind) {
      case "number":
        return l.value === (r as Extract<BindingCell, { kind: "number" }>).value;
      case "string":
        return l.value === (r as Extract<BindingCell, { kind: "string" }>).value;
      case "point": {
        const rp = (r as Extract<BindingCell, { kind: "point" }>).value;
        return l.value.horizontal === rp.horizontal && l.value.vertical === rp.vertical;
      }
      case "shape":
      case "group":
      case "path":
      case "set":
        return l.value === r.value;
    }
  }

  // Mixed-type conversions per §2.6 & Ch 5 §5.2
  if (
    (l.kind === "string" && r.kind === "number") ||
    (l.kind === "number" && r.kind === "string")
  ) {
    return coerceCellToNumber(l, line) === coerceCellToNumber(r, line);
  }
  if (
    (l.kind === "set" && r.kind === "number") ||
    (l.kind === "number" && r.kind === "set")
  ) {
    return coerceCellToNumber(l, line) === coerceCellToNumber(r, line);
  }
  if (
    (l.kind === "set" && r.kind === "string") ||
    (l.kind === "string" && r.kind === "set")
  ) {
    return coerceCellToString(l, line) === coerceCellToString(r, line);
  }
  if (
    (l.kind === "shape" && r.kind === "point") ||
    (l.kind === "point" && r.kind === "shape")
  ) {
    const lp = coerceCellToPoint(l, scene, line);
    const rp = coerceCellToPoint(r, scene, line);
    return lp.horizontal === rp.horizontal && lp.vertical === rp.vertical;
  }
  if (
    (l.kind === "point" && r.kind === "string") ||
    (l.kind === "string" && r.kind === "point")
  ) {
    return coerceCellToString(l, line) === coerceCellToString(r, line);
  }

  throwRuntimeError(
    "E_RUN_TYPE_CONVERSION",
    line,
    `Cannot compare incompatible types '${l.kind}' and '${r.kind}'.`,
  );
}

function compareCompassWithCell(
  indicator: string,
  cell: BindingCell,
  scene: Scene,
  line: number,
): boolean {
  if (cell.kind === "string") {
    return cell.value === indicator;
  }
  if (cell.kind === "point" || cell.kind === "shape") {
    const pt = coerceCellToPoint(cell, scene, line);
    const compassPt = resolveCanvasCompass(indicator);
    return pt.horizontal === compassPt.horizontal && pt.vertical === compassPt.vertical;
  }
  throwRuntimeError(
    "E_RUN_TYPE_CONVERSION",
    line,
    `Cannot compare compass direction '${indicator}' with '${cell.kind}'.`,
  );
}

function evalAtomicCondition(
  atom: AtomicCondition,
  env: RuntimeEnv,
  scene: Scene,
  line: number,
): boolean {
  let raw: boolean;

  if (atom.op === "layerFront" || atom.op === "layerBack") {
    const leftVal = evalConditionOperand(atom.left, env, scene, line);
    if (
      leftVal.kind !== "cell" ||
      (leftVal.cell.kind !== "shape" &&
        leftVal.cell.kind !== "group" &&
        leftVal.cell.kind !== "path")
    ) {
      throwRuntimeError(
        "E_RUN_TYPE_CONVERSION",
        line,
        "Layer checks ('front' / 'back') require a shape, group, or path element.",
      );
    }
    const placement = atom.op === "layerFront" ? "front" : "back";
    let refNode: VisualNode | undefined;
    if (atom.right.kind === "layerRef" && atom.right.target !== undefined) {
      const refCell = env.lookup(atom.right.target.name, line);
      if (
        refCell.kind !== "shape" &&
        refCell.kind !== "group" &&
        refCell.kind !== "path"
      ) {
        throwRuntimeError(
          "E_RUN_TYPE_CONVERSION",
          line,
          `Layer reference '${atom.right.target.name}' must be a shape, group, or path.`,
        );
      }
      refNode = refCell.value;
    }
    raw = scene.checkLayerOrder(leftVal.cell.value, placement, refNode, line);
  } else {
    const leftVal = evalConditionOperand(atom.left, env, scene, line);
    const rightVal = evalConditionOperand(
      atom.right as ConditionOperand,
      env,
      scene,
      line,
    );

    switch (atom.op) {
      case "eq":
        raw = evalEquality(leftVal, rightVal, scene, line);
        break;
      case "gt":
        raw = resolvedToNumber(leftVal, line) > resolvedToNumber(rightVal, line);
        break;
      case "lt":
        raw = resolvedToNumber(leftVal, line) < resolvedToNumber(rightVal, line);
        break;
      case "gte":
        raw = resolvedToNumber(leftVal, line) >= resolvedToNumber(rightVal, line);
        break;
      case "lte":
        raw = resolvedToNumber(leftVal, line) <= resolvedToNumber(rightVal, line);
        break;
    }
  }

  return atom.negated ? !raw : raw;
}

export function evalConditionChain(
  chain: ConditionChain,
  env: RuntimeEnv,
  scene: Scene,
  line: number,
): boolean {
  let acc = evalAtomicCondition(chain.first, env, scene, line);
  for (const link of chain.rest) {
    if (link.combinator === "and") {
      if (acc) {
        acc = evalAtomicCondition(link.check, env, scene, line);
      }
    } else {
      if (!acc) {
        acc = evalAtomicCondition(link.check, env, scene, line);
      }
    }
  }
  return acc;
}

export function evalDurationMs(
  amountExpr: ScalarExpr,
  unit: "milliseconds" | "seconds" | "minutes",
  env: RuntimeEnv,
  line: number,
): number {
  const amount = evalScalarAsNumber(amountExpr, env, line);
  if (!Number.isFinite(amount) || amount < 0) {
    throwRuntimeError(
      "E_RUN_NEGATIVE_DURATION",
      line,
      `Duration must be a finite number >= 0 (got ${amount}).`,
    );
  }
  switch (unit) {
    case "milliseconds":
      return cleanZero(amount);
    case "seconds":
      return cleanZero(amount * 1000);
    case "minutes":
      return cleanZero(amount * 60_000);
  }
}
