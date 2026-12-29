import type {
  AniprocEngine,
  Diagnostic,
  EngineOptions,
  EngineState,
  Point2D,
  ProgramAst,
  ScalarExpr,
  SceneSnapshot,
  Statement,
  TargetExpr,
} from "../types.js";
import { CANVAS_HEIGHT, CANVAS_WIDTH } from "../geometry/index.js";
import { createRuntimeDiagnostic } from "../diagnostics/index.js";
import {
  createPointRuntime,
  markPointDependentPathsDirty,
  RuntimeDiagnosticError,
  RuntimeEnv,
  throwRuntimeError,
  type BindingCell,
  type PathStepRuntime,
  type SetRuntime,
  type VisualNode,
} from "./env.js";
import {
  applyPointUpdate,
  coerceCellToNumber,
  coerceCellToPoint,
  coerceCellToSetItems,
  coerceCellToString,
  evalAssignmentRhs,
  evalConditionChain,
  evalDurationMs,
  evalPathEndpoint,
  evalScalar,
  evalScalarAsAngleDeg,
  evalScalarAsNumber,
  evalScalarAsString,
  evalTargetAsCanvasPoint,
  resolveOneBasedIndex,
} from "./evaluator.js";
import { Scene, type PropertyEvalBridge } from "./scene.js";
import { Scheduler, type ScheduledJob } from "./scheduler.js";

const DEFAULT_WAIT_MS = 300;
const DEFAULT_MAX_ZERO_TIME_LOOP = 10_000;
const DEFAULT_MAX_CALL_DEPTH = 1_000;

type ExecFrame =
  | { kind: "block"; stmts: readonly Statement[]; index: number }
  | {
      kind: "while";
      stmt: Extract<Statement, { kind: "while" }>;
      bodyIndex: number;
      inBody: boolean;
    }
  | {
      kind: "whileIn";
      stmt: Extract<Statement, { kind: "whileIn" }>;
      items: BindingCell[];
      itemIndex: number;
      bodyIndex: number;
      inBody: boolean;
      scopePushed: boolean;
    }
  | {
      kind: "activity";
      activityName: string;
      stmts: readonly Statement[];
      index: number;
    };

export function createRuntimeEngine(
  ast: ProgramAst,
  options: EngineOptions = {},
): AniprocEngine {
  const rng = options.rng ?? Math.random;
  const maxZeroTimeLoop =
    options.maxZeroTimeLoopIterations ?? DEFAULT_MAX_ZERO_TIME_LOOP;
  const maxCallDepth = options.maxCallDepth ?? DEFAULT_MAX_CALL_DEPTH;

  const env = new RuntimeEnv(maxCallDepth);
  const scene = new Scene();
  const scheduler = new Scheduler();

  let state: EngineState = "idle";
  let elapsedMs = 0;
  let lastError: Diagnostic | null = null;
  let execStack: ExecFrame[] = [];
  let blockingJob: ScheduledJob | null = null;
  let waitRemainingMs: number | null = null;
  let waitingForAsync = false;
  let zeroTimeLoopIterations = 0;

  const propertyBridge: PropertyEvalBridge = {
    evalScalarAsString: (expr, line) => evalScalarAsString(expr, env, line),
    evalScalarAsNumber: (expr, line) => evalScalarAsNumber(expr, env, line),
    evalScalarAsAngleDeg: (expr, line) => evalScalarAsAngleDeg(expr, env, line),
    evalTargetAsCanvasPoint: (target, curPos, line) =>
      evalTargetAsCanvasPoint(target, curPos, env, scene, line),
    lookupVisualNode: (name, line) => {
      const cell = env.lookup(name, line);
      if (
        cell.kind !== "shape" &&
        cell.kind !== "group" &&
        cell.kind !== "path"
      ) {
        throwRuntimeError(
          "E_RUN_TYPE_CONVERSION",
          line,
          `'${name}' is a '${cell.kind}', not a visual element.`,
        );
      }
      return cell.value;
    },
  };

  function resetRuntime(): void {
    env.reset();
    scene.reset();
    scheduler.reset();
    elapsedMs = 0;
    lastError = null;
    execStack = [{ kind: "block", stmts: ast.statements, index: 0 }];
    blockingJob = null;
    waitRemainingMs = null;
    waitingForAsync = false;
    zeroTimeLoopIterations = 0;
  }

  resetRuntime();

  function buildSnapshot(): SceneSnapshot {
    const { points, variables } = env.getSnapshotVariablesAndPoints();
    return {
      viewport: { width: CANVAS_WIDTH, height: CANVAS_HEIGHT },
      elapsedMs,
      state,
      nodes: scene.buildNodeSnapshots(),
      error: lastError,
      points,
      variables,
    };
  }

  function isBlocked(): boolean {
    if (blockingJob !== null) {
      if (blockingJob.completed) {
        blockingJob = null;
      } else {
        return true;
      }
    }
    if (waitRemainingMs !== null) {
      if (waitRemainingMs <= 1e-12) {
        waitRemainingMs = null;
      } else {
        return true;
      }
    }
    if (waitingForAsync) {
      if (!scheduler.hasAnyPendingJobs()) {
        waitingForAsync = false;
      } else {
        return true;
      }
    }
    return false;
  }

  function executeSingleStatement(stmt: Statement): void {
    switch (stmt.kind) {
      case "varDecl": {
        const rhsCell = evalAssignmentRhs(
          stmt.rhs,
          env,
          scene,
          rng,
          null,
          stmt.line,
        );
        if (stmt.rhs.kind === "get" && rhsCell.kind === stmt.varType) {
          env.declareGlobal(stmt.id, rhsCell, stmt.line);
          return;
        }
        if (stmt.varType === "number") {
          const num = coerceCellToNumber(rhsCell, stmt.line);
          env.declareGlobal(stmt.id, { kind: "number", value: num }, stmt.line);
        } else {
          const str = coerceCellToString(rhsCell, stmt.line);
          env.declareGlobal(stmt.id, { kind: "string", value: str }, stmt.line);
        }
        return;
      }

      case "typedGetDecl": {
        const itemCell = evalAssignmentRhs(
          { kind: "get", index: stmt.index, setRef: stmt.setRef },
          env,
          scene,
          rng,
          null,
          stmt.line,
        );
        if (stmt.targetType === "point") {
          if (itemCell.kind === "point") {
            env.declareGlobal(stmt.id, itemCell, stmt.line);
          } else if (itemCell.kind === "shape") {
            const pt = coerceCellToPoint(itemCell, scene, stmt.line);
            env.declareGlobal(
              stmt.id,
              {
                kind: "point",
                value: createPointRuntime(pt.horizontal, pt.vertical, stmt.id),
              },
              stmt.line,
            );
          } else {
            throwRuntimeError(
              "E_RUN_TYPE_CONVERSION",
              stmt.line,
              `Cannot assign a '${itemCell.kind}' item from '${stmt.setRef.name}' to point '${stmt.id}'.`,
            );
          }
          return;
        }
        if (itemCell.kind !== stmt.targetType) {
          throwRuntimeError(
            "E_RUN_TYPE_CONVERSION",
            stmt.line,
            `Cannot assign a '${itemCell.kind}' item from '${stmt.setRef.name}' to ${stmt.targetType} '${stmt.id}'.`,
          );
        }
        env.declareGlobal(stmt.id, itemCell, stmt.line);
        return;
      }

      case "assign": {
        const targetCell = env.lookup(stmt.id, stmt.line);
        if (targetCell.isReadOnlyLiteral) {
          throwRuntimeError(
            "E_RUN_READONLY_LITERAL",
            stmt.line,
            `Cannot reassign parameter '${stmt.id}' because it received a read-only literal value.`,
          );
        }
        const curPt = targetCell.kind === "point" ? targetCell.value : null;
        const newCell = evalAssignmentRhs(
          stmt.rhs,
          env,
          scene,
          rng,
          curPt,
          stmt.line,
        );

        if (targetCell.kind === "point") {
          if (newCell.kind === "point") {
            applyPointUpdate(targetCell.value, {
              horizontal: newCell.value.horizontal,
              vertical: newCell.value.vertical,
            });
            for (const depPath of targetCell.value.dependentPaths) {
              if (depPath.parentId !== null) {
                scene.syncAncestorGroups(depPath);
              }
            }
            return;
          }
          if (newCell.kind === "shape") {
            const pt = coerceCellToPoint(newCell, scene, stmt.line);
            applyPointUpdate(targetCell.value, pt);
            for (const depPath of targetCell.value.dependentPaths) {
              if (depPath.parentId !== null) {
                scene.syncAncestorGroups(depPath);
              }
            }
            return;
          }
        }

        // Dynamic reassignment on mutable variable binding
        Object.assign(targetCell, {
          kind: newCell.kind,
          value: newCell.value,
        });
        return;
      }

      case "shapeDecl": {
        env.assertAvailableGlobal(stmt.id, stmt.line);
        const node = scene.createShape(stmt.id, stmt.shapeKind);
        env.declareGlobal(stmt.id, { kind: "shape", value: node }, stmt.line);
        try {
          scene.applyProperties(node, stmt.properties, propertyBridge, stmt.line);
        } catch (err) {
          scene.removeNodeOnRollback(node);
          env.deleteGlobal(stmt.id);
          throw err;
        }
        return;
      }

      case "groupDecl": {
        env.assertAvailableGlobal(stmt.id, stmt.line);
        const members: VisualNode[] = stmt.members.map((ref) => {
          const cell = env.lookup(ref.name, stmt.line);
          if (
            cell.kind !== "shape" &&
            cell.kind !== "group" &&
            cell.kind !== "path"
          ) {
            throwRuntimeError(
              "E_RUN_TYPE_CONVERSION",
              stmt.line,
              `'${ref.name}' is a '${cell.kind}' and cannot be a member of group '${stmt.id}'.`,
            );
          }
          return cell.value;
        });
        const group = scene.createGroup(stmt.id, members, stmt.line);
        env.declareGlobal(stmt.id, { kind: "group", value: group }, stmt.line);
        try {
          scene.applyProperties(group, stmt.properties, propertyBridge, stmt.line);
        } catch (err) {
          scene.removeNodeOnRollback(group);
          env.deleteGlobal(stmt.id);
          throw err;
        }
        return;
      }

      case "pointDecl": {
        const pt = evalTargetAsCanvasPoint(
          stmt.target,
          { horizontal: 0, vertical: 0 },
          env,
          scene,
          stmt.line,
        );
        const rt = createPointRuntime(pt.horizontal, pt.vertical, stmt.id);
        env.declareGlobal(stmt.id, { kind: "point", value: rt }, stmt.line);
        return;
      }

      case "pathLineDecl": {
        env.assertAvailableGlobal(stmt.id, stmt.line);
        const pathNode = scene.createPath(stmt.id);
        env.declareGlobal(stmt.id, { kind: "path", value: pathNode }, stmt.line);
        try {
          scene.applyProperties(
            pathNode,
            stmt.properties,
            propertyBridge,
            stmt.line,
          );
          const origin = requirePathOriginForSteps(
            pathNode.position,
            [stmt.from, stmt.to],
            stmt.id,
            env,
            stmt.line,
          );
          const fromEp = evalPathEndpoint(stmt.from, origin, env, stmt.line);
          const toEp = evalPathEndpoint(stmt.to, origin, env, stmt.line);
          scene.setPathSteps(
            pathNode,
            [
              { kind: "start", target: fromEp },
              { kind: "line", target: toEp },
            ],
            false,
          );
        } catch (err) {
          scene.removeNodeOnRollback(pathNode);
          env.deleteGlobal(stmt.id);
          throw err;
        }
        return;
      }

      case "pathBlockDecl": {
        env.assertAvailableGlobal(stmt.id, stmt.line);
        const pathNode = scene.createPath(stmt.id);
        env.declareGlobal(stmt.id, { kind: "path", value: pathNode }, stmt.line);
        try {
          scene.applyProperties(
            pathNode,
            stmt.properties,
            propertyBridge,
            stmt.line,
          );

          const runtimeSteps: PathStepRuntime[] = [];
          let closed = false;
          for (const step of stmt.steps) {
            switch (step.kind) {
              case "start": {
                const origin = requirePathOriginForSteps(
                  pathNode.position,
                  [step.target],
                  stmt.id,
                  env,
                  step.line,
                );
                runtimeSteps.push({
                  kind: "start",
                  target: evalPathEndpoint(step.target, origin, env, step.line),
                });
                break;
              }
              case "line": {
                const origin = requirePathOriginForSteps(
                  pathNode.position,
                  [step.target],
                  stmt.id,
                  env,
                  step.line,
                );
                runtimeSteps.push({
                  kind: "line",
                  target: evalPathEndpoint(step.target, origin, env, step.line),
                });
                break;
              }
              case "curve": {
                const targets = step.c2
                  ? [step.target, step.c1, step.c2]
                  : [step.target, step.c1];
                const origin = requirePathOriginForSteps(
                  pathNode.position,
                  targets,
                  stmt.id,
                  env,
                  step.line,
                );
                const rtStep: Extract<PathStepRuntime, { kind: "curve" }> = {
                  kind: "curve",
                  target: evalPathEndpoint(step.target, origin, env, step.line),
                  c1: evalPathEndpoint(step.c1, origin, env, step.line),
                };
                if (step.c2 !== undefined) {
                  rtStep.c2 = evalPathEndpoint(step.c2, origin, env, step.line);
                }
                runtimeSteps.push(rtStep);
                break;
              }
              case "close":
                closed = true;
                runtimeSteps.push({ kind: "close" });
                break;
            }
          }
          scene.setPathSteps(pathNode, runtimeSteps, closed);
        } catch (err) {
          scene.removeNodeOnRollback(pathNode);
          env.deleteGlobal(stmt.id);
          throw err;
        }
        return;
      }

      case "setDecl": {
        const items: BindingCell[] = stmt.items.map((itemExpr) => {
          const res = evalScalar(itemExpr, env, stmt.line);
          return toMutableSetItemCell(itemExpr, res.cell);
        });
        const setRt: SetRuntime = { kind: "set", id: stmt.id, items };
        env.declareGlobal(stmt.id, { kind: "set", value: setRt }, stmt.line);
        return;
      }

      case "have": {
        const cell = env.lookup(stmt.target.name, stmt.line);
        if (cell.isReadOnlyLiteral) {
          throwRuntimeError(
            "E_RUN_READONLY_LITERAL",
            stmt.line,
            `Cannot modify '${stmt.target.name}' because it holds a read-only literal value.`,
          );
        }
        if (
          cell.kind !== "shape" &&
          cell.kind !== "group" &&
          cell.kind !== "path"
        ) {
          throwRuntimeError(
            "E_RUN_TYPE_CONVERSION",
            stmt.line,
            `'have' requires a shape, group, or path, not '${stmt.target.name}' (${cell.kind}).`,
          );
        }
        scene.applyProperties(
          cell.value,
          stmt.properties,
          propertyBridge,
          stmt.line,
        );
        return;
      }

      case "contains": {
        const cell = env.lookup(stmt.target.name, stmt.line);
        if (cell.isReadOnlyLiteral) {
          throwRuntimeError(
            "E_RUN_READONLY_LITERAL",
            stmt.line,
            `Cannot set text on '${stmt.target.name}' because it holds a read-only literal value.`,
          );
        }
        if (
          cell.kind !== "shape" &&
          cell.kind !== "group" &&
          cell.kind !== "path"
        ) {
          throwRuntimeError(
            "E_RUN_TYPE_CONVERSION",
            stmt.line,
            `'contains' requires a shape, group, or path, not '${stmt.target.name}' (${cell.kind}).`,
          );
        }
        const textStr = evalScalarAsString(stmt.text, env, stmt.line);
        cell.value.text = textStr;
        if (cell.value.textColor === null) {
          cell.value.textColor = "#ffffff";
        }
        return;
      }

      case "goes": {
        const cell = env.lookup(stmt.target.name, stmt.line);
        if (
          cell.kind !== "shape" &&
          cell.kind !== "group" &&
          cell.kind !== "path"
        ) {
          throwRuntimeError(
            "E_RUN_TYPE_CONVERSION",
            stmt.line,
            `'goes' requires a shape, group, or path, not '${stmt.target.name}' (${cell.kind}).`,
          );
        }
        let refNode: VisualNode | undefined;
        if (stmt.reference !== undefined) {
          const refCell = env.lookup(stmt.reference.name, stmt.line);
          if (
            refCell.kind !== "shape" &&
            refCell.kind !== "group" &&
            refCell.kind !== "path"
          ) {
            throwRuntimeError(
              "E_RUN_TYPE_CONVERSION",
              stmt.line,
              `'${stmt.reference.name}' must be a shape, group, or path.`,
            );
          }
          refNode = refCell.value;
        }
        scene.reorderLayer(cell.value, stmt.placement, refNode, stmt.line);
        return;
      }

      case "add": {
        const targetCell = env.lookup(stmt.target.name, stmt.line);
        if (targetCell.kind === "group") {
          if (stmt.item.kind !== "ident" && stmt.item.kind !== "varRef") {
            throwRuntimeError(
              "E_RUN_TYPE_CONVERSION",
              stmt.line,
              `Can only add a declared shape, group, or path to group '${stmt.target.name}'.`,
            );
          }
          const itemCell = env.lookup(stmt.item.name, stmt.line);
          if (
            itemCell.kind !== "shape" &&
            itemCell.kind !== "group" &&
            itemCell.kind !== "path"
          ) {
            throwRuntimeError(
              "E_RUN_TYPE_CONVERSION",
              stmt.line,
              `Cannot add '${stmt.item.name}' (type '${itemCell.kind}') to group '${stmt.target.name}'.`,
            );
          }
          scene.addMemberToGroup(itemCell.value, targetCell.value, stmt.line);
          return;
        }
        if (targetCell.kind === "set") {
          const res = evalScalar(stmt.item, env, stmt.line);
          const itemCell = toMutableSetItemCell(stmt.item, res.cell);
          targetCell.value.items.push(itemCell);
          return;
        }
        throwRuntimeError(
          "E_RUN_TYPE_CONVERSION",
          stmt.line,
          `Cannot 'add' to '${stmt.target.name}' (type '${targetCell.kind}'); expected a 'set' or 'group'.`,
        );
        break;
      }

      case "remove": {
        const targetCell = env.lookup(stmt.target.name, stmt.line);
        if (targetCell.kind === "group") {
          if (stmt.item.kind !== "ident" && stmt.item.kind !== "varRef") {
            throwRuntimeError(
              "E_RUN_TYPE_CONVERSION",
              stmt.line,
              `Can only remove a declared shape, group, or path from group '${stmt.target.name}'.`,
            );
          }
          const itemCell = env.lookup(stmt.item.name, stmt.line);
          if (
            itemCell.kind !== "shape" &&
            itemCell.kind !== "group" &&
            itemCell.kind !== "path"
          ) {
            throwRuntimeError(
              "E_RUN_TYPE_CONVERSION",
              stmt.line,
              `Cannot remove '${stmt.item.name}' (type '${itemCell.kind}') from group '${stmt.target.name}'.`,
            );
          }
          scene.removeMemberFromGroup(
            itemCell.value,
            targetCell.value,
            stmt.line,
          );
          return;
        }
        if (targetCell.kind === "set") {
          const res = evalScalar(stmt.item, env, stmt.line);
          const matchIdx = findMatchingSetItemIndex(
            targetCell.value.items,
            res.cell,
          );
          if (matchIdx === -1) {
            throwRuntimeError(
              "E_RUN_MISSING_REMOVE",
              stmt.line,
              `Cannot remove item from '${stmt.target.name}' because it is not currently in the collection.`,
            );
          }
          targetCell.value.items.splice(matchIdx, 1);
          return;
        }
        throwRuntimeError(
          "E_RUN_TYPE_CONVERSION",
          stmt.line,
          `Cannot 'remove' from '${stmt.target.name}' (type '${targetCell.kind}'); expected a 'set' or 'group'.`,
        );
        break;
      }

      case "setItem": {
        const setCell = env.lookup(stmt.setRef.name, stmt.line);
        if (setCell.kind !== "set") {
          throwRuntimeError(
            "E_RUN_TYPE_CONVERSION",
            stmt.line,
            `Cannot replace item in '${stmt.setRef.name}' because it is a '${setCell.kind}', not a 'set'.`,
          );
        }
        const idx = resolveOneBasedIndex(
          stmt.index,
          setCell.value.items.length,
          stmt.setRef.name,
          env,
          stmt.line,
        );
        const valRes = evalScalar(stmt.value, env, stmt.line);
        const itemCell = toMutableSetItemCell(stmt.value, valRes.cell);
        setCell.value.items[idx] = itemCell;
        return;
      }

      case "moveDelta": {
        const job = scheduler.scheduleMoveDelta(stmt, env, scene);
        if (!stmt.isAsync) {
          blockingJob = job;
        }
        return;
      }

      case "moveTo": {
        const job = scheduler.scheduleMoveTo(stmt, env, scene);
        if (!stmt.isAsync) {
          blockingJob = job;
        }
        return;
      }

      case "moveAlong": {
        const job = scheduler.scheduleMoveAlong(stmt, env, scene);
        if (!stmt.isAsync) {
          blockingJob = job;
        }
        return;
      }

      case "resize": {
        const job = scheduler.scheduleResize(stmt, env, scene);
        if (!stmt.isAsync) {
          blockingJob = job;
        }
        return;
      }

      case "rotate": {
        const job = scheduler.scheduleRotate(stmt, env, scene);
        if (!stmt.isAsync) {
          blockingJob = job;
        }
        return;
      }

      case "recolor": {
        const job = scheduler.scheduleRecolor(stmt, env, scene);
        if (!stmt.isAsync) {
          blockingJob = job;
        }
        return;
      }

      case "draw":
      case "erase": {
        const job = scheduler.scheduleDrawOrErase(stmt, env, scene);
        if (!stmt.isAsync) {
          blockingJob = job;
        }
        return;
      }

      case "wait": {
        if (stmt.mode === "async") {
          if (scheduler.hasAnyPendingJobs()) {
            waitingForAsync = true;
          }
          return;
        }
        const durMs =
          stmt.mode === "default"
            ? DEFAULT_WAIT_MS
            : evalDurationMs(
                stmt.duration!.amount,
                stmt.duration!.unit,
                env,
                stmt.line,
              );
        if (durMs > 0) {
          waitRemainingMs = durMs;
        }
        return;
      }

      case "when": {
        const cond = evalConditionChain(stmt.condition, env, scene, stmt.line);
        if (cond) {
          execStack.push({ kind: "block", stmts: stmt.thenBody, index: 0 });
        } else if (stmt.elseBody !== undefined) {
          execStack.push({ kind: "block", stmts: stmt.elseBody, index: 0 });
        }
        return;
      }

      case "while": {
        const cond = evalConditionChain(stmt.condition, env, scene, stmt.line);
        if (cond) {
          execStack.push({
            kind: "while",
            stmt,
            bodyIndex: 0,
            inBody: true,
          });
        }
        return;
      }

      case "whileIn": {
        const collCell = env.lookup(stmt.collection.name, stmt.line);
        const items = coerceCellToSetItems(collCell, stmt.line);
        if (items.length > 0) {
          const firstItem = items[0]!;
          env.pushLoopScope(stmt.itemVar, firstItem);
          execStack.push({
            kind: "whileIn",
            stmt,
            items,
            itemIndex: 0,
            bodyIndex: 0,
            inBody: true,
            scopePushed: true,
          });
        }
        return;
      }

      case "activityDecl": {
        env.registerActivity(stmt);
        return;
      }

      case "do": {
        const def = env.getActivity(stmt.activityId, stmt.line);
        if (stmt.args.length !== def.params.length) {
          throwRuntimeError(
            "E_RUN_ARG_COUNT",
            stmt.line,
            `Activity '${def.id}' expects ${def.params.length} argument(s), but got ${stmt.args.length}.`,
          );
        }
        const paramBindings = new Map<string, BindingCell>();
        for (let i = 0; i < def.params.length; i++) {
          const paramName = def.params[i]!;
          const argExpr = stmt.args[i]!;
          if (argExpr.kind === "ident" || argExpr.kind === "varRef") {
            const cell = env.lookup(argExpr.name, stmt.line);
            paramBindings.set(paramName, cell);
          } else {
            const evalRes = evalScalar(argExpr, env, stmt.line);
            const roCell: BindingCell =
              evalRes.cell.kind === "number"
                ? {
                    kind: "number",
                    value: evalRes.cell.value,
                    isReadOnlyLiteral: true,
                  }
                : {
                    kind: "string",
                    value: (evalRes.cell as Extract<BindingCell, { kind: "string" }>).value,
                    isReadOnlyLiteral: true,
                  };
            paramBindings.set(paramName, roCell);
          }
        }
        env.pushCallFrame(def.id, paramBindings, stmt.line);
        execStack.push({
          kind: "activity",
          activityName: def.id,
          stmts: def.body,
          index: 0,
        });
        return;
      }
    }
  }

  function stepInterpreter(): boolean {
    let advancedProgram = false;

    while (state === "playing" && !isBlocked()) {
      if (execStack.length === 0) {
        if (!scheduler.hasAnyPendingJobs()) {
          state = "completed";
        }
        break;
      }

      const top = execStack[execStack.length - 1]!;

      if (top.kind === "block") {
        if (top.index >= top.stmts.length) {
          execStack.pop();
          continue;
        }
        const stmt = top.stmts[top.index]!;
        top.index++;
        advancedProgram = true;
        executeSingleStatement(stmt);
        // Immediately start any ready 0ms jobs if needed
        scheduler.startReadyJobs();
        continue;
      }

      if (top.kind === "activity") {
        if (top.index >= top.stmts.length) {
          execStack.pop();
          env.popCallFrame();
          continue;
        }
        const stmt = top.stmts[top.index]!;
        top.index++;
        advancedProgram = true;
        executeSingleStatement(stmt);
        scheduler.startReadyJobs();
        continue;
      }

      if (top.kind === "while") {
        if (top.bodyIndex >= top.stmt.body.length) {
          zeroTimeLoopIterations++;
          if (zeroTimeLoopIterations > maxZeroTimeLoop) {
            throwRuntimeError(
              "E_RUN_ZERO_TIME_LOOP",
              top.stmt.line,
              `'while' loop repeated over ${maxZeroTimeLoop} times without advancing animation time. Add a positive timed animation or 'wait' inside the loop.`,
            );
          }
          const cond = evalConditionChain(
            top.stmt.condition,
            env,
            scene,
            top.stmt.line,
          );
          if (!cond) {
            execStack.pop();
            continue;
          }
          top.bodyIndex = 0;
        }
        const stmt = top.stmt.body[top.bodyIndex]!;
        top.bodyIndex++;
        advancedProgram = true;
        executeSingleStatement(stmt);
        scheduler.startReadyJobs();
        continue;
      }

      if (top.kind === "whileIn") {
        if (top.bodyIndex >= top.stmt.body.length) {
          zeroTimeLoopIterations++;
          if (zeroTimeLoopIterations > maxZeroTimeLoop) {
            throwRuntimeError(
              "E_RUN_ZERO_TIME_LOOP",
              top.stmt.line,
              `'while ... in' loop repeated over ${maxZeroTimeLoop} times without advancing animation time. Add a positive timed animation or 'wait' inside the loop.`,
            );
          }
          top.itemIndex++;
          if (top.itemIndex >= top.items.length) {
            if (top.scopePushed) {
              env.popLoopScope();
            }
            execStack.pop();
            continue;
          }
          const nextItem = top.items[top.itemIndex]!;
          env.updateTopLoopScope(top.stmt.itemVar, nextItem);
          top.bodyIndex = 0;
        }
        const stmt = top.stmt.body[top.bodyIndex]!;
        top.bodyIndex++;
        advancedProgram = true;
        executeSingleStatement(stmt);
        scheduler.startReadyJobs();
        continue;
      }
    }

    return advancedProgram;
  }

  function handleRuntimeError(err: unknown): void {
    const activeName = env.getCurrentActivityName();
    if (err instanceof RuntimeDiagnosticError) {
      lastError = createRuntimeDiagnostic(err.code, err.line, {
        activity: activeName,
        message: err.message,
        fixTip: err.fixTip,
      });
    } else {
      const msg = err instanceof Error ? err.message : String(err);
      lastError = createRuntimeDiagnostic("E_RUN_MATH_DOMAIN", 1, {
        activity: activeName,
        message: msg,
      });
    }
    state = "error";
  }

  return {
    play() {
      if (state === "error") {
        return;
      }
      if (state === "completed") {
        resetRuntime();
      }
      state = "playing";
    },
    pause() {
      if (state === "playing") {
        state = "paused";
      }
    },
    stop() {
      state = "idle";
      resetRuntime();
    },
    getState() {
      return state;
    },
    getSnapshot() {
      return buildSnapshot();
    },
    tick(dtMs: number): SceneSnapshot {
      if (state !== "playing") {
        return buildSnapshot();
      }

      let remainingDt = !Number.isFinite(dtMs) || dtMs <= 0 ? 0 : dtMs;

      try {
        while (state === "playing") {
          stepInterpreter();
          if (state !== "playing") break;

          const zeroCompleted = scheduler.startReadyJobs();
          if (zeroCompleted && !isBlocked()) {
            continue;
          }

          if (execStack.length === 0 && !scheduler.hasAnyPendingJobs()) {
            state = "completed";
            break;
          }

          if (remainingDt <= 0) {
            break;
          }

          const nextJobDt = scheduler.getNextCompletionDt();
          const nextWaitDt =
            waitRemainingMs !== null ? Math.max(0, waitRemainingMs) : Infinity;
          const nextEventDt = Math.min(nextJobDt, nextWaitDt);
          const stepDt = Math.min(remainingDt, nextEventDt);

          if (!Number.isFinite(stepDt) || stepDt <= 0) {
            break;
          }

          elapsedMs += stepDt;
          remainingDt -= stepDt;
          zeroTimeLoopIterations = 0;

          if (waitRemainingMs !== null) {
            waitRemainingMs = Math.max(0, waitRemainingMs - stepDt);
          }

          scheduler.advance(stepDt);
          scheduler.startReadyJobs();

          if (execStack.length === 0 && !scheduler.hasAnyPendingJobs()) {
            state = "completed";
            break;
          }
        }
      } catch (err) {
        handleRuntimeError(err);
      }

      return buildSnapshot();
    },
  };
}

function toMutableSetItemCell(
  expr: ScalarExpr,
  cell: BindingCell,
): BindingCell {
  if ((expr.kind === "ident" || expr.kind === "varRef") && !cell.isReadOnlyLiteral) {
    return cell;
  }
  return { kind: cell.kind, value: cell.value } as BindingCell;
}

function requirePathOriginForSteps(
  pathPos: Point2D | null,
  targets: readonly TargetExpr[],
  pathId: string,
  env: RuntimeEnv,
  line: number,
): Point2D {
  if (pathPos !== null) {
    return pathPos;
  }
  for (const t of targets) {
    if (t.kind === "compass") {
      throwRuntimeError(
        "E_RUN_HIDDEN_TARGET",
        line,
        `Path '${pathId}' has 'none position' and cannot convert a compass landmark into local path coordinates.`,
      );
    }
    if (t.kind === "ident" || t.kind === "varRef") {
      const cell = env.lookup(t.name, line);
      if (cell.kind === "shape") {
        throwRuntimeError(
          "E_RUN_HIDDEN_TARGET",
          line,
          `Path '${pathId}' has 'none position' and cannot convert shape '${cell.value.id}' into local path coordinates.`,
        );
      }
    }
  }
  return { horizontal: 0, vertical: 0 };
}

function findMatchingSetItemIndex(
  items: readonly BindingCell[],
  target: BindingCell,
): number {
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item === undefined) continue;
    if (item.kind !== target.kind) continue;
    if (item.kind === "number" || item.kind === "string") {
      if (item.value === target.value) return i;
    } else if (item.value === target.value) {
      return i;
    }
  }
  return -1;
}

export { markPointDependentPathsDirty };
