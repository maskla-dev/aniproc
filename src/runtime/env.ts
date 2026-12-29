import type {
  BorderStyle,
  DiagnosticCode,
  Point2D,
  ShapeKind,
  Statement,
  TextFormat,
} from "../types.js";
import type { ShapeDimensions } from "../geometry/index.js";

export class RuntimeDiagnosticError extends Error {
  public readonly code: DiagnosticCode;
  public readonly line: number;
  public readonly fixTip?: string;

  public constructor(
    code: DiagnosticCode,
    line: number,
    message: string,
    fixTip?: string,
  ) {
    super(message);
    this.name = "RuntimeDiagnosticError";
    this.code = code;
    this.line = line;
    if (fixTip !== undefined) {
      this.fixTip = fixTip;
    }
  }
}

export function throwRuntimeError(
  code: DiagnosticCode,
  line: number,
  message: string,
  fixTip?: string,
): never {
  throw new RuntimeDiagnosticError(code, line, message, fixTip);
}

export type ChannelName =
  | "position"
  | "dimensions"
  | "orientation"
  | "background"
  | "border"
  | "text"
  | "strokeReveal";

export interface PointRuntime {
  kind: "point";
  id: string | null;
  horizontal: number;
  vertical: number;
  dependentPaths: Set<PathNode>;
  queues: {
    position: ScheduledJobRef[];
  };
}

export interface ScheduledJobRef {
  readonly id: number;
  readonly completed: boolean;
}

export interface BaseVisualNode {
  id: string;
  position: Point2D | null;
  anchor: string;
  orientationDeg: number;
  backgroundColor: string | null;
  borderColor: string | null;
  borderWeight: number;
  borderStyle: BorderStyle;
  text: string | null;
  textColor: string | null;
  textWeight: number;
  textFormat: TextFormat;
  parentId: string | null;
  translationAccum: Point2D;
  queues: Record<ChannelName, ScheduledJobRef[]>;
}

export interface ShapeNode extends BaseVisualNode {
  nodeKind: "shape";
  shapeKind: ShapeKind;
  dims: ShapeDimensions;
}

export interface GroupNode extends BaseVisualNode {
  nodeKind: "group";
  memberIds: string[];
}

export type PathEndpointRef =
  | { kind: "static"; point: Point2D }
  | { kind: "livePoint"; point: PointRuntime };

export type PathStepRuntime =
  | { kind: "start"; target: PathEndpointRef }
  | { kind: "line"; target: PathEndpointRef }
  | { kind: "curve"; target: PathEndpointRef; c1: PathEndpointRef; c2?: PathEndpointRef }
  | { kind: "close" };

export interface PathNode extends BaseVisualNode {
  nodeKind: "path";
  closed: boolean;
  strokeRevealPercent: number;
  scaleX: number;
  scaleY: number;
  steps: PathStepRuntime[];
  lutDirty: boolean;
  cachedWorldArcLength: number;
}

export type VisualNode = ShapeNode | GroupNode | PathNode;

export interface SetRuntime {
  kind: "set";
  id: string | null;
  items: BindingCell[];
}

export type RuntimeValueKind =
  | "number"
  | "string"
  | "point"
  | "set"
  | "shape"
  | "group"
  | "path";

export type BindingCell =
  | { kind: "number"; value: number; isReadOnlyLiteral?: boolean }
  | { kind: "string"; value: string; isReadOnlyLiteral?: boolean }
  | { kind: "point"; value: PointRuntime; isReadOnlyLiteral?: boolean }
  | { kind: "set"; value: SetRuntime; isReadOnlyLiteral?: boolean }
  | { kind: "shape"; value: ShapeNode; isReadOnlyLiteral?: boolean }
  | { kind: "group"; value: GroupNode; isReadOnlyLiteral?: boolean }
  | { kind: "path"; value: PathNode; isReadOnlyLiteral?: boolean };

export type ActivityDef = Extract<Statement, { kind: "activityDecl" }>;

interface ExecutionFrame {
  activityName: string | null;
  params: Map<string, BindingCell>;
  loopScopes: Array<Map<string, BindingCell>>;
}

export function createEmptyQueues(): Record<ChannelName, ScheduledJobRef[]> {
  return {
    position: [],
    dimensions: [],
    orientation: [],
    background: [],
    border: [],
    text: [],
    strokeReveal: [],
  };
}

export function createPointRuntime(
  horizontal: number,
  vertical: number,
  id: string | null = null,
): PointRuntime {
  return {
    kind: "point",
    id,
    horizontal: Object.is(horizontal, -0) ? 0 : horizontal,
    vertical: Object.is(vertical, -0) ? 0 : vertical,
    dependentPaths: new Set<PathNode>(),
    queues: { position: [] },
  };
}

export function markPointDependentPathsDirty(point: PointRuntime): void {
  for (const pathNode of point.dependentPaths) {
    pathNode.lutDirty = true;
  }
}

export class RuntimeEnv {
  private readonly globals = new Map<string, BindingCell>();
  private readonly activities = new Map<string, ActivityDef>();
  private readonly frames: ExecutionFrame[] = [
    { activityName: null, params: new Map(), loopScopes: [] },
  ];
  private readonly maxCallDepth: number;

  public constructor(maxCallDepth = 1000) {
    this.maxCallDepth = maxCallDepth;
  }

  public reset(): void {
    this.globals.clear();
    this.activities.clear();
    this.frames.length = 0;
    this.frames.push({ activityName: null, params: new Map(), loopScopes: [] });
  }

  public hasGlobal(name: string): boolean {
    return this.globals.has(name);
  }

  public deleteGlobal(name: string): void {
    this.globals.delete(name);
  }

  public assertAvailableGlobal(name: string, line: number): void {
    if (this.globals.has(name) || this.activities.has(name)) {
      throwRuntimeError(
        "E_RUN_DUPLICATE_DECL",
        line,
        `Cannot declare '${name}' because it is already declared in scope.`,
      );
    }
  }

  public declareGlobal(
    name: string,
    cell: BindingCell,
    line: number,
  ): void {
    this.assertAvailableGlobal(name, line);
    this.globals.set(name, cell);
  }

  public registerActivity(def: ActivityDef): void {
    if (this.activities.has(def.id) || this.globals.has(def.id)) {
      throwRuntimeError(
        "E_RUN_DUPLICATE_DECL",
        def.line,
        `Cannot declare activity '${def.id}' because '${def.id}' is already declared.`,
      );
    }
    this.activities.set(def.id, def);
  }

  public getActivity(name: string, line: number): ActivityDef {
    const def = this.activities.get(name);
    if (def === undefined) {
      throwRuntimeError(
        "E_RUN_UNDECLARED",
        line,
        `Cannot call activity '${name}' because no activity named '${name}' has been declared.`,
      );
    }
    return def;
  }

  public getCurrentActivityName(): string | undefined {
    for (let i = this.frames.length - 1; i >= 0; i--) {
      const frame = this.frames[i];
      if (frame !== undefined && frame.activityName !== null) {
        return frame.activityName;
      }
    }
    return undefined;
  }

  public getCallDepth(): number {
    return this.frames.length - 1;
  }

  public pushCallFrame(
    activityName: string,
    paramBindings: Map<string, BindingCell>,
    line: number,
  ): void {
    if (this.getCallDepth() >= this.maxCallDepth) {
      throwRuntimeError(
        "E_RUN_STACK_DEPTH",
        line,
        `Activity '${activityName}' exceeded the maximum call depth (${this.maxCallDepth}) without stopping.`,
      );
    }
    this.frames.push({
      activityName,
      params: paramBindings,
      loopScopes: [],
    });
  }

  public popCallFrame(): void {
    if (this.frames.length > 1) {
      this.frames.pop();
    }
  }

  public pushLoopScope(itemVar: string, cell: BindingCell): void {
    const top = this.frames[this.frames.length - 1];
    if (top === undefined) return;
    const scope = new Map<string, BindingCell>();
    scope.set(itemVar, cell);
    top.loopScopes.push(scope);
  }

  public updateTopLoopScope(itemVar: string, cell: BindingCell): void {
    const top = this.frames[this.frames.length - 1];
    if (top === undefined) return;
    const current = top.loopScopes[top.loopScopes.length - 1];
    if (current !== undefined) {
      current.set(itemVar, cell);
    }
  }

  public popLoopScope(): void {
    const top = this.frames[this.frames.length - 1];
    if (top === undefined) return;
    top.loopScopes.pop();
  }

  public lookup(name: string, line: number): BindingCell {
    const top = this.frames[this.frames.length - 1];
    if (top !== undefined) {
      for (let i = top.loopScopes.length - 1; i >= 0; i--) {
        const scope = top.loopScopes[i];
        const cell = scope?.get(name);
        if (cell !== undefined) {
          return cell;
        }
      }
      const paramCell = top.params.get(name);
      if (paramCell !== undefined) {
        return paramCell;
      }
    }
    const globalCell = this.globals.get(name);
    if (globalCell !== undefined) {
      return globalCell;
    }
    throwRuntimeError(
      "E_RUN_UNDECLARED",
      line,
      `Cannot use '${name}' because no element or variable named '${name}' exists yet.`,
    );
  }

  public getSnapshotVariablesAndPoints(): {
    points: Record<string, Point2D>;
    variables: Record<string, unknown>;
  } {
    const points: Record<string, Point2D> = {};
    const variables: Record<string, unknown> = {};

    for (const [name, cell] of this.globals.entries()) {
      if (cell.kind === "point") {
        points[name] = {
          horizontal: cell.value.horizontal,
          vertical: cell.value.vertical,
        };
      } else if (cell.kind === "number" || cell.kind === "string") {
        variables[name] = cell.value;
      } else if (cell.kind === "set") {
        variables[name] = cell.value.items.map((item) => serializeCellForSnapshot(item));
      }
    }

    return { points, variables };
  }
}

function serializeCellForSnapshot(cell: BindingCell): unknown {
  switch (cell.kind) {
    case "number":
    case "string":
      return cell.value;
    case "point":
      return {
        horizontal: cell.value.horizontal,
        vertical: cell.value.vertical,
      };
    case "shape":
    case "group":
    case "path":
      return cell.value.id;
    case "set":
      return cell.value.items.map((it) => serializeCellForSnapshot(it));
  }
}
