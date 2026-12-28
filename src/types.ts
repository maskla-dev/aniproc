export type DiagnosticSeverity = "syntax" | "runtime";

export interface Diagnostic {
  severity: DiagnosticSeverity;
  code: string;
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

export interface SceneNodeSnapshot {
  id: string;
  kind: "square" | "rectangle" | "circle" | "triangle" | "oval" | "group" | "path";
  visible: boolean;
  position: Point2D | null;
  orientationDeg: number;
  size: WrappingBox;
}

export interface SceneSnapshot {
  viewport: { width: 640; height: 360 };
  elapsedMs: number;
  state: EngineState;
  nodes: SceneNodeSnapshot[];
  error: Diagnostic | null;
}

export interface ProgramAst {
  statements: unknown[];
}

export interface ParseResult {
  ast: ProgramAst | null;
  diagnostics: Diagnostic[];
}

export interface EngineOptions {
  rng?: () => number;
}

export interface AniprocEngine {
  play(): void;
  pause(): void;
  stop(): void;
  tick(dtMs: number): SceneSnapshot;
  getState(): EngineState;
}
