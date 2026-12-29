export type TokenType =
  | "IDENT"
  | "KW_CORE"
  | "KW_CTX"
  | "NUM"
  | "ANGLE"
  | "STR"
  | "VAR_REF"
  | "LPAREN"
  | "RPAREN"
  | "COMMA"
  | "PLUS"
  | "MINUS"
  | "STAR"
  | "SLASH"
  | "PERCENT_OP"
  | "INDENT"
  | "DEDENT"
  | "EOL"
  | "ERROR";

export interface Token {
  type: TokenType;
  value: string;
  line: number;
  column: number;
  unit?: "deg" | "rad";
  raw?: string;
}

export type DiagnosticSeverity = "syntax" | "runtime";

export type DiagnosticCode =
  | "E_LEX_SPACE_INDENT"
  | "E_LEX_BAD_INDENT"
  | "E_LEX_UNTERMINATED_STRING"
  | "E_LEX_INVALID_VAR_REF"
  | "E_LEX_LOWER_IDENT"
  | "E_LEX_INVALID_CHAR"
  | "E_SYN_UNEXPECTED_TOKEN"
  | "E_SYN_EMPTY_BLOCK"
  | "E_SYN_UNEXPECTED_INDENT"
  | "E_SYN_ORPHAN_ELSE"
  | "E_SYN_NESTED_ACTIVITY"
  | "E_SYN_DECL_IN_ACTIVITY"
  | "E_SYN_PARAM_SHADOW"
  | "E_SYN_COMPASS_AXIS"
  | "E_SYN_DISALLOWED_PERCENT"
  | "E_SYN_READONLY_PROP"
  | "E_SYN_PAREN_IN_CONDITION"
  | "E_SYN_BAD_PATH_STEP"
  | "E_SYN_DUPLICATE_MODIFIER"
  | "E_RUN_UNDECLARED"
  | "E_RUN_DUPLICATE_DECL"
  | "E_RUN_READONLY_LITERAL"
  | "E_RUN_ARG_COUNT"
  | "E_RUN_TYPE_CONVERSION"
  | "E_RUN_DIV_ZERO"
  | "E_RUN_MATH_DOMAIN"
  | "E_RUN_INDEX_RANGE"
  | "E_RUN_MISSING_REMOVE"
  | "E_RUN_GROUP_MEMBERSHIP"
  | "E_RUN_INVALID_TRIANGLE"
  | "E_RUN_INVALID_SCALE"
  | "E_RUN_NEGATIVE_DURATION"
  | "E_RUN_INVALID_COLOR"
  | "E_RUN_HIDDEN_TARGET"
  | "E_RUN_NONE_PROPERTY"
  | "E_RUN_MISSING_PROPERTY"
  | "E_RUN_ZERO_TIME_LOOP"
  | "E_RUN_STACK_DEPTH";

export interface Diagnostic {
  severity: DiagnosticSeverity;
  code: DiagnosticCode;
  line: number;
  column?: number;
  activity?: string;
  message: string;
  fixTip?: string;
}

export type EngineState = "idle" | "playing" | "paused" | "completed" | "error";

export interface Point2D {
  horizontal: number;
  vertical: number;
}

export interface WrappingBox {
  width: number;
  height: number;
}

export interface BoundingBox2D {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export type ShapeKind = "square" | "rectangle" | "circle" | "triangle" | "oval";
export type NodeKind = ShapeKind | "group" | "path";
export type BorderStyle = "solid" | "dashed" | "dotted";
export type TextFormat = "normal" | "bold" | "italics" | "underline";
export type EasingCurve = "linear" | "ease" | "ease-in" | "ease-out" | "ease-in-out";
export type Direction = "up" | "down" | "left" | "right";
export type TimeUnit = "milliseconds" | "seconds" | "minutes";
export type AngleUnit = "deg" | "rad";
export type ColorChannel = "background" | "border" | "text";

export type ShapeGeometrySnapshot =
  | { kind: "square"; length: number }
  | { kind: "rectangle"; width: number; height: number }
  | { kind: "circle"; radius: number }
  | {
      kind: "triangle";
      hypotenuse: number;
      adjacent: number;
      opposite: number;
      vertices: [Point2D, Point2D, Point2D];
    }
  | { kind: "oval"; major: number; minor: number };

export type ResolvedPathSegment =
  | { kind: "line"; from: Point2D; to: Point2D }
  | { kind: "quad"; from: Point2D; control: Point2D; to: Point2D }
  | { kind: "cubic"; from: Point2D; control1: Point2D; control2: Point2D; to: Point2D };

export interface PathSnapshotData {
  closed: boolean;
  strokeRevealPercent: number;
  arcLength: number;
  scaleX: number;
  scaleY: number;
  segments: ResolvedPathSegment[];
}

export interface SceneNodeSnapshot {
  id: string;
  kind: NodeKind;
  visible: boolean;
  position: Point2D | null;
  orientationDeg: number;
  size: WrappingBox;
  anchor?: string;
  zIndex?: number;
  parentId?: string | null;
  backgroundColor?: string | null;
  borderColor?: string | null;
  borderWeight?: number;
  borderStyle?: BorderStyle;
  text?: string | null;
  textColor?: string | null;
  textWeight?: number;
  textFormat?: TextFormat;
  bounds?: BoundingBox2D | null;
  geometry?: ShapeGeometrySnapshot;
  members?: string[];
  pathData?: PathSnapshotData;
}

export interface SceneSnapshot {
  viewport: { width: 640; height: 360 };
  elapsedMs: number;
  state: EngineState;
  nodes: SceneNodeSnapshot[];
  error: Diagnostic | null;
  points?: Record<string, Point2D>;
  variables?: Record<string, unknown>;
}

export interface EngineOptions {
  rng?: () => number;
  maxZeroTimeLoopIterations?: number;
  maxCallDepth?: number;
}

export interface AniprocEngine {
  play(): void;
  pause(): void;
  stop(): void;
  tick(dtMs: number): SceneSnapshot;
  getState(): EngineState;
  getSnapshot?(): SceneSnapshot;
}

export interface ValueRef {
  kind: "ident" | "varRef";
  name: string;
}

export type ScalarExpr =
  | { kind: "number"; value: number }
  | { kind: "string"; value: string }
  | { kind: "angle"; value: number; unit: AngleUnit }
  | ValueRef;

export type AxisSlotExpr =
  | { kind: "current" }
  | { kind: "number"; value: number; isPercent: boolean }
  | { kind: "varRef"; name: string; isPercent: boolean };

export type PointLiteralExpr = {
  kind: "pointLiteral";
  horizontal: AxisSlotExpr;
  vertical: AxisSlotExpr;
};

export type CompassExpr = {
  kind: "compass";
  indicator: string;
};

export type TargetExpr = PointLiteralExpr | CompassExpr | ValueRef;

export type ArithExpr =
  | { kind: "number"; value: number }
  | ValueRef
  | { kind: "unaryMinus"; operand: ArithExpr }
  | { kind: "binary"; op: "+" | "-" | "*" | "/" | "%"; left: ArithExpr; right: ArithExpr };

export type MathHelperName =
  | "sin"
  | "cos"
  | "tan"
  | "pow"
  | "sqrt"
  | "log"
  | "log10"
  | "abs"
  | "round"
  | "floor"
  | "ceil"
  | "min"
  | "max";

export type AssignmentRhs =
  | { kind: "scalar"; expr: ScalarExpr }
  | { kind: "point"; target: TargetExpr }
  | { kind: "random"; min: ScalarExpr; max: ScalarExpr }
  | { kind: "concatenate"; items: ScalarExpr[]; separator: ScalarExpr }
  | { kind: "operation"; expr: ArithExpr }
  | { kind: "helper"; helper: MathHelperName; args: ScalarExpr[] }
  | { kind: "get"; index: ScalarExpr; setRef: ValueRef };

export type GeometryPropName =
  | "length"
  | "radius"
  | "width"
  | "height"
  | "hypotenuse"
  | "adjacent"
  | "opposite"
  | "major"
  | "minor";

export type PropertyAssignment =
  | { kind: "borderColor"; value: ScalarExpr }
  | { kind: "borderWeight"; value: ScalarExpr }
  | { kind: "borderStyle"; value: BorderStyle }
  | { kind: "textColor"; value: ScalarExpr }
  | { kind: "textWeight"; value: ScalarExpr }
  | { kind: "textFormat"; value: TextFormat }
  | { kind: "backgroundColor"; value: ScalarExpr }
  | { kind: "positionAt"; target: TargetExpr }
  | { kind: "anchor"; compass: CompassExpr }
  | { kind: "orientation"; value: ScalarExpr }
  | { kind: "geometry"; prop: GeometryPropName; value: ScalarExpr }
  | { kind: "layer"; placement: "front" | "back"; reference?: ValueRef }
  | { kind: "none"; target: "border" | "background" | "text" | "position" | "anchor" | "draw" };

export type PathStep =
  | { kind: "start"; line: number; target: TargetExpr }
  | { kind: "line"; line: number; target: TargetExpr }
  | { kind: "curve"; line: number; target: TargetExpr; c1: TargetExpr; c2?: TargetExpr }
  | { kind: "close"; line: number };

export interface DurationSpec {
  amount: ScalarExpr;
  unit: TimeUnit;
}

export interface OffsetSpec {
  distance: ScalarExpr;
  isPercent: boolean;
  direction: Direction;
}

export type MoveDeltaStep = {
  distance: ScalarExpr;
  isPercent: boolean;
  direction: Direction;
};

export type ConditionOperand =
  | { kind: "scalar"; expr: ScalarExpr }
  | { kind: "point"; expr: PointLiteralExpr }
  | { kind: "compass"; expr: CompassExpr }
  | { kind: "property"; path: string[]; target: ValueRef };

export type ComparisonOp =
  | "eq"
  | "gt"
  | "lt"
  | "gte"
  | "lte"
  | "layerFront"
  | "layerBack";

export interface AtomicCondition {
  left: ConditionOperand;
  negated: boolean;
  op: ComparisonOp;
  right: ConditionOperand | { kind: "layerRef"; target?: ValueRef };
}

export interface ConditionChain {
  first: AtomicCondition;
  rest: Array<{ combinator: "and" | "or"; check: AtomicCondition }>;
}

export type Statement =
  | { kind: "varDecl"; line: number; varType: "number" | "string"; id: string; rhs: AssignmentRhs }
  | { kind: "typedGetDecl"; line: number; targetType: "shape" | "group" | "point" | "path"; id: string; index: ScalarExpr; setRef: ValueRef }
  | { kind: "assign"; line: number; id: string; rhs: AssignmentRhs }
  | { kind: "shapeDecl"; line: number; id: string; shapeKind: ShapeKind; properties: PropertyAssignment[] }
  | { kind: "groupDecl"; line: number; id: string; members: ValueRef[]; properties: PropertyAssignment[] }
  | { kind: "pointDecl"; line: number; id: string; target: TargetExpr }
  | { kind: "pathLineDecl"; line: number; id: string; from: TargetExpr; to: TargetExpr; properties: PropertyAssignment[] }
  | { kind: "pathBlockDecl"; line: number; id: string; properties: PropertyAssignment[]; steps: PathStep[] }
  | { kind: "setDecl"; line: number; id: string; items: ScalarExpr[] }
  | { kind: "have"; line: number; target: ValueRef; properties: PropertyAssignment[] }
  | { kind: "contains"; line: number; target: ValueRef; text: ScalarExpr }
  | { kind: "goes"; line: number; target: ValueRef; placement: "front" | "back"; reference?: ValueRef }
  | { kind: "add"; line: number; item: ScalarExpr; target: ValueRef }
  | { kind: "remove"; line: number; item: ScalarExpr; target: ValueRef }
  | { kind: "setItem"; line: number; index: ScalarExpr; setRef: ValueRef; value: ScalarExpr }
  | { kind: "moveDelta"; line: number; isAsync: boolean; target: ValueRef; steps: MoveDeltaStep[]; duration?: DurationSpec; curve?: EasingCurve }
  | { kind: "moveTo"; line: number; isAsync: boolean; target: ValueRef; destination: TargetExpr; duration?: DurationSpec; curve?: EasingCurve; offset?: OffsetSpec }
  | { kind: "moveAlong"; line: number; isAsync: boolean; target: ValueRef; pathRef: ValueRef; fromPercent?: ScalarExpr; toPercent?: ScalarExpr; duration?: DurationSpec; curve?: EasingCurve; reverse?: boolean; facing?: boolean; offset?: OffsetSpec }
  | { kind: "resize"; line: number; isAsync: boolean; target: ValueRef; property: GeometryPropName | "size" | "size width" | "size height"; scale?: { value: ScalarExpr; isPercent: boolean }; toTarget?: ValueRef; duration?: DurationSpec; curve?: EasingCurve; pivot?: TargetExpr }
  | { kind: "rotate"; line: number; isAsync: boolean; target: ValueRef; angle?: ScalarExpr; direction?: "left" | "right"; toTarget?: ValueRef; duration?: DurationSpec; curve?: EasingCurve }
  | { kind: "recolor"; line: number; isAsync: boolean; target: ValueRef; channel: ColorChannel; color?: ScalarExpr; toTarget?: ValueRef; duration?: DurationSpec; curve?: EasingCurve }
  | { kind: "draw"; line: number; isAsync: boolean; target: ValueRef; duration?: DurationSpec; curve?: EasingCurve }
  | { kind: "erase"; line: number; isAsync: boolean; target: ValueRef; duration?: DurationSpec; curve?: EasingCurve }
  | { kind: "wait"; line: number; mode: "default" | "async" | "timed"; duration?: DurationSpec }
  | { kind: "when"; line: number; condition: ConditionChain; thenBody: Statement[]; elseBody?: Statement[] }
  | { kind: "while"; line: number; condition: ConditionChain; body: Statement[] }
  | { kind: "whileIn"; line: number; itemVar: string; collection: ValueRef; body: Statement[] }
  | { kind: "activityDecl"; line: number; id: string; params: string[]; body: Statement[] }
  | { kind: "do"; line: number; activityId: string; args: ScalarExpr[] };

export interface ProgramAst {
  statements: Statement[];
}

export interface ParseResult {
  ast: ProgramAst | null;
  diagnostics: Diagnostic[];
}
