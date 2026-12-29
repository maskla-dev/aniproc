import type {
  ColorChannel,
  EasingCurve,
  Point2D,
  Statement,
  TargetExpr,
} from "../types.js";
import {
  computePathTransformAroundPivot,
  computeShapeLayout,
  computeStrokePadding,
  evaluateEasing,
  interpolateColor,
  isValidTriangleSides,
  parseColor,
  positionFromCenter,
  resizeTriangleLocalAxis,
  resolveBoxCompass,
  rotatePoint,
  solveAxisScaleForShape,
  solveMonotonicAxisScale,
  solveTwoAxisScaleForShape,
  type RgbaColor,
  type ShapeDimensions,
} from "../geometry/index.js";
import {
  throwRuntimeError,
  type BindingCell,
  type PathNode,
  type RuntimeEnv,
  type ScheduledJobRef,
  type VisualNode,
} from "./env.js";
import {
  applyPointUpdate,
  coerceCellToPoint,
  evalDurationMs,
  evalScalarAsAngleDeg,
  evalScalarAsNumber,
  evalScalarAsString,
  evalTargetAsCanvasPoint,
} from "./evaluator.js";
import {
  getShapeGeometryProp,
  setShapeGeometryProp,
  shapeHasGeometryProp,
  type ResizeSymMode,
  type Scene,
} from "./scene.js";

const DEFAULT_DURATION_MS = 300;
const DEFAULT_CURVE: EasingCurve = "linear";

function cleanZero(n: number): number {
  return Object.is(n, -0) ? 0 : n;
}

export interface ScheduledJob extends ScheduledJobRef {
  readonly id: number;
  readonly durationMs: number;
  readonly curve: EasingCurve;
  readonly channels: Array<ScheduledJobRef[]>;
  elapsedMs: number;
  started: boolean;
  completed: boolean;
  onStart(): void;
  onProgress(easedT: number, isFinal: boolean): void;
}

export class Scheduler {
  private nextJobId = 1;
  private readonly activeJobs: ScheduledJob[] = [];

  public reset(): void {
    this.nextJobId = 1;
    this.activeJobs.length = 0;
  }

  public hasAnyPendingJobs(): boolean {
    return this.activeJobs.length > 0;
  }

  private enqueue(job: ScheduledJob): ScheduledJob {
    this.activeJobs.push(job);
    for (const q of job.channels) {
      q.push(job);
    }
    return job;
  }

  private removeJobFromQueues(job: ScheduledJob): void {
    for (const q of job.channels) {
      const idx = q.indexOf(job);
      if (idx !== -1) {
        q.splice(idx, 1);
      }
    }
    const activeIdx = this.activeJobs.indexOf(job);
    if (activeIdx !== -1) {
      this.activeJobs.splice(activeIdx, 1);
    }
  }

  public startReadyJobs(): boolean {
    let anyStartedOrCompletedZero = false;
    let progress = true;
    while (progress) {
      progress = false;
      // Snapshot list since completing 0ms jobs mutates activeJobs
      for (const job of [...this.activeJobs]) {
        if (job.started || job.completed) continue;
        const isHeadEverywhere = job.channels.every((q) => q[0] === job);
        if (!isHeadEverywhere) continue;

        job.started = true;
        job.onStart();

        if (job.durationMs === 0) {
          job.onProgress(1, true);
          job.completed = true;
          this.removeJobFromQueues(job);
          anyStartedOrCompletedZero = true;
          progress = true;
        } else {
          job.onProgress(0, false);
        }
      }
    }
    return anyStartedOrCompletedZero;
  }

  public getNextCompletionDt(): number {
    let minDt = Infinity;
    for (const job of this.activeJobs) {
      if (job.started && !job.completed) {
        const rem = Math.max(0, job.durationMs - job.elapsedMs);
        if (rem < minDt) {
          minDt = rem;
        }
      }
    }
    return minDt;
  }

  public advance(dtMs: number): void {
    if (dtMs <= 0) return;
    const finished: ScheduledJob[] = [];

    for (const job of this.activeJobs) {
      if (!job.started || job.completed) continue;
      job.elapsedMs += dtMs;
      const isFinal = job.elapsedMs >= job.durationMs - 1e-12;
      const rawT = isFinal ? 1 : Math.min(1, job.elapsedMs / job.durationMs);
      const eased = isFinal ? 1 : evaluateEasing(job.curve, rawT);
      job.onProgress(eased, isFinal);
      if (isFinal) {
        job.completed = true;
        finished.push(job);
      }
    }

    for (const job of finished) {
      this.removeJobFromQueues(job);
    }
  }

  private resolveTargetCell(
    name: string,
    env: RuntimeEnv,
    line: number,
  ): BindingCell {
    const cell = env.lookup(name, line);
    if (cell.isReadOnlyLiteral) {
      throwRuntimeError(
        "E_RUN_READONLY_LITERAL",
        line,
        `Cannot animate '${name}' because it holds a read-only literal value.`,
      );
    }
    return cell;
  }

  private resolveVisualTarget(
    name: string,
    env: RuntimeEnv,
    line: number,
  ): VisualNode {
    const cell = this.resolveTargetCell(name, env, line);
    if (cell.kind !== "shape" && cell.kind !== "group" && cell.kind !== "path") {
      throwRuntimeError(
        "E_RUN_TYPE_CONVERSION",
        line,
        `Cannot perform this animation on '${name}' (type '${cell.kind}').`,
      );
    }
    return cell.value;
  }

  public scheduleMoveDelta(
    stmt: Extract<Statement, { kind: "moveDelta" }>,
    env: RuntimeEnv,
    scene: Scene,
  ): ScheduledJob {
    const durationMs = stmt.duration
      ? evalDurationMs(stmt.duration.amount, stmt.duration.unit, env, stmt.line)
      : DEFAULT_DURATION_MS;
    const curve = stmt.curve ?? DEFAULT_CURVE;
    const targetCell = this.resolveTargetCell(stmt.target.name, env, stmt.line);

    if (
      targetCell.kind !== "shape" &&
      targetCell.kind !== "group" &&
      targetCell.kind !== "path" &&
      targetCell.kind !== "point"
    ) {
      throwRuntimeError(
        "E_RUN_TYPE_CONVERSION",
        stmt.line,
        `Cannot move '${stmt.target.name}' (type '${targetCell.kind}').`,
      );
    }

    // Eagerly compute delta steps at schedule time (per-statement evaluation)
    let totalDx = 0;
    let totalDy = 0;
    for (const step of stmt.steps) {
      const distVal = evalScalarAsNumber(step.distance, env, stmt.line);
      if (!Number.isFinite(distVal)) {
        throwRuntimeError("E_RUN_MATH_DOMAIN", stmt.line, "Move distance must be finite.");
      }
      const isHoriz = step.direction === "left" || step.direction === "right";
      const px = step.isPercent ? (distVal / 100) * (isHoriz ? 640 : 360) : distVal;
      switch (step.direction) {
        case "right":
          totalDx += px;
          break;
        case "left":
          totalDx -= px;
          break;
        case "down":
          totalDy += px;
          break;
        case "up":
          totalDy -= px;
          break;
      }
    }

    const queue =
      targetCell.kind === "point"
        ? targetCell.value.queues.position
        : targetCell.value.queues.position;

    let appliedDx = 0;
    let appliedDy = 0;

    return this.enqueue({
      id: this.nextJobId++,
      durationMs,
      curve,
      channels: [queue],
      elapsedMs: 0,
      started: false,
      completed: false,
      onStart: () => {
        if (targetCell.kind !== "point") {
          if (
            !scene.isNodeEffectivelyVisible(targetCell.value) ||
            targetCell.value.position === null
          ) {
            throwRuntimeError(
              "E_RUN_HIDDEN_TARGET",
              stmt.line,
              `Cannot move '${stmt.target.name}' because it has 'none position' or is an empty group.`,
            );
          }
        }
        appliedDx = 0;
        appliedDy = 0;
      },
      onProgress: (eased, isFinal) => {
        const targetDx = isFinal ? totalDx : totalDx * eased;
        const targetDy = isFinal ? totalDy : totalDy * eased;
        const stepDx = targetDx - appliedDx;
        const stepDy = targetDy - appliedDy;
        appliedDx = targetDx;
        appliedDy = targetDy;
        if (targetCell.kind === "point") {
          applyPointUpdate(targetCell.value, {
            horizontal: targetCell.value.horizontal + stepDx,
            vertical: targetCell.value.vertical + stepDy,
          });
          for (const depPath of targetCell.value.dependentPaths) {
            if (depPath.parentId !== null) {
              scene.syncAncestorGroups(depPath);
            }
          }
        } else {
          scene.translateNode(targetCell.value, stepDx, stepDy);
          if (targetCell.value.parentId !== null) {
            scene.syncAncestorGroups(targetCell.value);
          }
        }
      },
    });
  }

  public scheduleMoveTo(
    stmt: Extract<Statement, { kind: "moveTo" }>,
    env: RuntimeEnv,
    scene: Scene,
  ): ScheduledJob {
    const durationMs = stmt.duration
      ? evalDurationMs(stmt.duration.amount, stmt.duration.unit, env, stmt.line)
      : DEFAULT_DURATION_MS;
    const curve = stmt.curve ?? DEFAULT_CURVE;
    const targetCell = this.resolveTargetCell(stmt.target.name, env, stmt.line);

    if (
      targetCell.kind !== "shape" &&
      targetCell.kind !== "group" &&
      targetCell.kind !== "path" &&
      targetCell.kind !== "point"
    ) {
      throwRuntimeError(
        "E_RUN_TYPE_CONVERSION",
        stmt.line,
        `Cannot move '${stmt.target.name}' (type '${targetCell.kind}').`,
      );
    }

    let offsetDx = 0;
    let offsetDy = 0;
    if (stmt.offset !== undefined) {
      const distVal = evalScalarAsNumber(stmt.offset.distance, env, stmt.line);
      if (!Number.isFinite(distVal)) {
        throwRuntimeError("E_RUN_MATH_DOMAIN", stmt.line, "Offset distance must be finite.");
      }
      const isHoriz =
        stmt.offset.direction === "left" || stmt.offset.direction === "right";
      const px = stmt.offset.isPercent
        ? (distVal / 100) * (isHoriz ? 640 : 360)
        : distVal;
      switch (stmt.offset.direction) {
        case "right":
          offsetDx = px;
          break;
        case "left":
          offsetDx = -px;
          break;
        case "down":
          offsetDy = px;
          break;
        case "up":
          offsetDy = -px;
          break;
      }
    }

    const queue = targetCell.value.queues.position;
    let totalDx = 0;
    let totalDy = 0;
    let appliedDx = 0;
    let appliedDy = 0;

    return this.enqueue({
      id: this.nextJobId++,
      durationMs,
      curve,
      channels: [queue],
      elapsedMs: 0,
      started: false,
      completed: false,
      onStart: () => {
        let curPos: Point2D;
        if (targetCell.kind === "point") {
          curPos = {
            horizontal: targetCell.value.horizontal,
            vertical: targetCell.value.vertical,
          };
        } else {
          if (
            !scene.isNodeEffectivelyVisible(targetCell.value) ||
            targetCell.value.position === null
          ) {
            throwRuntimeError(
              "E_RUN_HIDDEN_TARGET",
              stmt.line,
              `Cannot move '${stmt.target.name}' because it has 'none position' or is an empty group.`,
            );
          }
          curPos = targetCell.value.position;
        }

        const destPt = resolveMoveToDestination(stmt.destination, curPos, env, scene, stmt.line);
        totalDx = destPt.horizontal + offsetDx - curPos.horizontal;
        totalDy = destPt.vertical + offsetDy - curPos.vertical;
        appliedDx = 0;
        appliedDy = 0;
      },
      onProgress: (eased, isFinal) => {
        const targetDx = isFinal ? totalDx : totalDx * eased;
        const targetDy = isFinal ? totalDy : totalDy * eased;
        const stepDx = targetDx - appliedDx;
        const stepDy = targetDy - appliedDy;
        appliedDx = targetDx;
        appliedDy = targetDy;
        if (targetCell.kind === "point") {
          applyPointUpdate(targetCell.value, {
            horizontal: targetCell.value.horizontal + stepDx,
            vertical: targetCell.value.vertical + stepDy,
          });
          for (const depPath of targetCell.value.dependentPaths) {
            if (depPath.parentId !== null) {
              scene.syncAncestorGroups(depPath);
            }
          }
        } else {
          scene.translateNode(targetCell.value, stepDx, stepDy);
          if (targetCell.value.parentId !== null) {
            scene.syncAncestorGroups(targetCell.value);
          }
        }
      },
    });
  }

  public scheduleMoveAlong(
    stmt: Extract<Statement, { kind: "moveAlong" }>,
    env: RuntimeEnv,
    scene: Scene,
  ): ScheduledJob {
    const durationMs = stmt.duration
      ? evalDurationMs(stmt.duration.amount, stmt.duration.unit, env, stmt.line)
      : DEFAULT_DURATION_MS;
    const curve = stmt.curve ?? DEFAULT_CURVE;
    const targetCell = this.resolveTargetCell(stmt.target.name, env, stmt.line);

    if (
      targetCell.kind !== "shape" &&
      targetCell.kind !== "group" &&
      targetCell.kind !== "path" &&
      targetCell.kind !== "point"
    ) {
      throwRuntimeError(
        "E_RUN_TYPE_CONVERSION",
        stmt.line,
        `Cannot move '${stmt.target.name}' (type '${targetCell.kind}').`,
      );
    }

    const pathCell = env.lookup(stmt.pathRef.name, stmt.line);
    if (pathCell.kind !== "path") {
      throwRuntimeError(
        "E_RUN_TYPE_CONVERSION",
        stmt.line,
        `'${stmt.pathRef.name}' is a '${pathCell.kind}', not a 'path'.`,
      );
    }
    const pathNode: PathNode = pathCell.value;

    let offsetDx = 0;
    let offsetDy = 0;
    if (stmt.offset !== undefined) {
      const distVal = evalScalarAsNumber(stmt.offset.distance, env, stmt.line);
      if (!Number.isFinite(distVal)) {
        throwRuntimeError("E_RUN_MATH_DOMAIN", stmt.line, "Offset distance must be finite.");
      }
      const isHoriz =
        stmt.offset.direction === "left" || stmt.offset.direction === "right";
      const px = stmt.offset.isPercent
        ? (distVal / 100) * (isHoriz ? 640 : 360)
        : distVal;
      switch (stmt.offset.direction) {
        case "right":
          offsetDx = px;
          break;
        case "left":
          offsetDx = -px;
          break;
        case "down":
          offsetDy = px;
          break;
        case "up":
          offsetDy = -px;
          break;
      }
    }

    const fromPct = stmt.fromPercent
      ? evalScalarAsNumber(stmt.fromPercent, env, stmt.line)
      : 0;
    const toPct = stmt.toPercent
      ? evalScalarAsNumber(stmt.toPercent, env, stmt.line)
      : 100;
    const reverse = stmt.reverse === true;
    const facing = stmt.facing === true;

    const channels: Array<ScheduledJobRef[]> = [targetCell.value.queues.position];
    if (facing && targetCell.kind !== "point") {
      channels.push(targetCell.value.queues.orientation);
    }

    let startFrac = fromPct / 100;
    let endFrac = toPct / 100;
    if (reverse) {
      const tmp = startFrac;
      startFrac = endFrac;
      endFrac = tmp;
    }

    const applyAtProgress = (eased: number): void => {
      const lut = scene.getOrRebuildPathLut(pathNode);
      const rawFrac = startFrac + (endFrac - startFrac) * eased;
      const frac = Math.min(1, Math.max(0, rawFrac));
      const goingBackward =
        endFrac < startFrac || (reverse && endFrac === startFrac);
      const sample = lut.sampleAtFraction(
        goingBackward ? 1 - frac : frac,
        goingBackward,
      );
      const destX = sample.point.horizontal + offsetDx;
      const destY = sample.point.vertical + offsetDy;

      if (targetCell.kind === "point") {
        applyPointUpdate(targetCell.value, {
          horizontal: destX,
          vertical: destY,
        });
        for (const depPath of targetCell.value.dependentPaths) {
          if (depPath.parentId !== null) {
            scene.syncAncestorGroups(depPath);
          }
        }
      } else {
        const curPos = targetCell.value.position;
        if (curPos !== null) {
          const dx = destX - curPos.horizontal;
          const dy = destY - curPos.vertical;
          scene.translateNode(targetCell.value, dx, dy);
        }
        if (facing && sample.orientationDeg !== null) {
          const deltaDeg = sample.orientationDeg - targetCell.value.orientationDeg;
          if (Math.abs(deltaDeg) > 1e-12) {
            if (targetCell.value.nodeKind === "shape") {
              targetCell.value.orientationDeg = cleanZero(sample.orientationDeg);
            } else {
              const layout = scene.getNodeLayout(targetCell.value);
              const pivot =
                layout.bounds !== null
                  ? resolveBoxCompass(layout.bounds, targetCell.value.anchor)
                  : (targetCell.value.position ?? { horizontal: 0, vertical: 0 });
              scene.rotateNodeAroundPivot(targetCell.value, pivot, deltaDeg, true);
            }
          }
        }
        if (targetCell.value.parentId !== null) {
          scene.syncAncestorGroups(targetCell.value);
        }
      }
    };

    return this.enqueue({
      id: this.nextJobId++,
      durationMs,
      curve,
      channels,
      elapsedMs: 0,
      started: false,
      completed: false,
      onStart: () => {
        if (targetCell.kind !== "point") {
          if (
            !scene.isNodeEffectivelyVisible(targetCell.value) ||
            targetCell.value.position === null
          ) {
            throwRuntimeError(
              "E_RUN_HIDDEN_TARGET",
              stmt.line,
              `Cannot move '${stmt.target.name}' along '${stmt.pathRef.name}' because '${stmt.target.name}' is hidden or empty.`,
            );
          }
        }
        if (pathNode.position === null) {
          throwRuntimeError(
            "E_RUN_HIDDEN_TARGET",
            stmt.line,
            `Cannot move along '${stmt.pathRef.name}' because it has 'none position'.`,
          );
        }
        // Snap immediately to starting fraction at t=0
        applyAtProgress(0);
      },
      onProgress: (eased) => {
        applyAtProgress(eased);
      },
    });
  }

  public scheduleRotate(
    stmt: Extract<Statement, { kind: "rotate" }>,
    env: RuntimeEnv,
    scene: Scene,
  ): ScheduledJob {
    const durationMs = stmt.duration
      ? evalDurationMs(stmt.duration.amount, stmt.duration.unit, env, stmt.line)
      : DEFAULT_DURATION_MS;
    const curve = stmt.curve ?? DEFAULT_CURVE;
    const node = this.resolveVisualTarget(stmt.target.name, env, stmt.line);

    let startOrient = 0;
    let deltaDeg = 0;
    let appliedDeg = 0;
    let fixedPivot: Point2D = { horizontal: 0, vertical: 0 };
    let lastAccum: Point2D = { horizontal: 0, vertical: 0 };

    return this.enqueue({
      id: this.nextJobId++,
      durationMs,
      curve,
      channels: [node.queues.orientation],
      elapsedMs: 0,
      started: false,
      completed: false,
      onStart: () => {
        startOrient = node.orientationDeg;
        appliedDeg = 0;
        const layout = scene.getNodeLayout(node);
        fixedPivot =
          layout.bounds !== null
            ? resolveBoxCompass(layout.bounds, node.anchor)
            : (node.position ? { ...node.position } : { horizontal: 0, vertical: 0 });
        lastAccum = { ...node.translationAccum };
        if (stmt.toTarget !== undefined) {
          const refCell = env.lookup(stmt.toTarget.name, stmt.line);
          if (
            refCell.kind !== "shape" &&
            refCell.kind !== "group" &&
            refCell.kind !== "path"
          ) {
            throwRuntimeError(
              "E_RUN_TYPE_CONVERSION",
              stmt.line,
              `Cannot match orientation from '${stmt.toTarget.name}' (type '${refCell.kind}').`,
            );
          }
          deltaDeg = refCell.value.orientationDeg - startOrient;
        } else {
          const deg = evalScalarAsAngleDeg(stmt.angle!, env, stmt.line);
          if (!Number.isFinite(deg)) {
            throwRuntimeError(
              "E_RUN_MATH_DOMAIN",
              stmt.line,
              "Rotation angle must be finite.",
            );
          }
          deltaDeg = stmt.direction === "right" ? deg : -deg;
        }
      },
      onProgress: (eased, isFinal) => {
        const targetDeg = isFinal ? deltaDeg : deltaDeg * eased;
        const stepDeg = targetDeg - appliedDeg;
        appliedDeg = targetDeg;
        if (stepDeg === 0) return;

        if (node.nodeKind === "shape") {
          node.orientationDeg = cleanZero(node.orientationDeg + stepDeg);
        } else {
          const dxMove = node.translationAccum.horizontal - lastAccum.horizontal;
          const dyMove = node.translationAccum.vertical - lastAccum.vertical;
          if (dxMove !== 0 || dyMove !== 0) {
            fixedPivot = {
              horizontal: fixedPivot.horizontal + dxMove,
              vertical: fixedPivot.vertical + dyMove,
            };
            lastAccum = { ...node.translationAccum };
          }
          scene.rotateNodeAroundPivot(node, fixedPivot, stepDeg, true);
        }
        if (node.nodeKind !== "group" && node.parentId !== null) {
          scene.syncAncestorGroups(node);
        }
      },
    });
  }

  public scheduleResize(
    stmt: Extract<Statement, { kind: "resize" }>,
    env: RuntimeEnv,
    scene: Scene,
  ): ScheduledJob {
    const durationMs = stmt.duration
      ? evalDurationMs(stmt.duration.amount, stmt.duration.unit, env, stmt.line)
      : DEFAULT_DURATION_MS;
    const curve = stmt.curve ?? DEFAULT_CURVE;
    const node = this.resolveVisualTarget(stmt.target.name, env, stmt.line);

    const isSizeResize =
      stmt.property === "size" ||
      stmt.property === "size width" ||
      stmt.property === "size height";

    if (!isSizeResize) {
      return this.scheduleGeometryResize(stmt, node, durationMs, curve, env, scene);
    }

    const isAnchorPivot =
      stmt.pivot === undefined ||
      (stmt.pivot.kind === "compass" && stmt.pivot.indicator === node.anchor);

    const channels: Array<ScheduledJobRef[]> = [node.queues.dimensions];
    if (!isAnchorPivot) {
      channels.push(node.queues.position);
    }

    let targetSx = 1;
    let targetSy = 1;
    let fixedPivot: Point2D = { horizontal: 0, vertical: 0 };
    let lastAccum: Point2D = { horizontal: 0, vertical: 0 };
    let startDims: ShapeDimensions | null = null;
    let startCenter: Point2D | null = null;
    let startPosition: Point2D | null = null;
    let startPathTransform: {
      position: Point2D;
      orientationDeg: number;
      scaleX: number;
      scaleY: number;
    } | null = null;
    let prevGroupSx = 1;
    let prevGroupSy = 1;

    return this.enqueue({
      id: this.nextJobId++,
      durationMs,
      curve,
      channels,
      elapsedMs: 0,
      started: false,
      completed: false,
      onStart: () => {
        const layout = scene.getNodeLayout(node);
        if (!layout.visible || layout.bounds === null || node.position === null) {
          throwRuntimeError(
            "E_RUN_HIDDEN_TARGET",
            stmt.line,
            `Cannot resize '${node.id}' because it is hidden or empty.`,
          );
        }

        lastAccum = { ...node.translationAccum };
        if (stmt.pivot === undefined) {
          fixedPivot = resolveBoxCompass(layout.bounds, node.anchor);
        } else if (stmt.pivot.kind === "compass") {
          fixedPivot = resolveBoxCompass(layout.bounds, stmt.pivot.indicator);
        } else {
          fixedPivot = evalTargetAsCanvasPoint(
            stmt.pivot,
            node.position,
            env,
            scene,
            stmt.line,
          );
        }

        if (stmt.scale !== undefined) {
          const rawS = evalScalarAsNumber(stmt.scale.value, env, stmt.line);
          const s = stmt.scale.isPercent ? rawS / 100 : rawS;
          if (!Number.isFinite(s) || s <= 0) {
            throwRuntimeError(
              "E_RUN_INVALID_SCALE",
              stmt.line,
              `Resize scale factor must be greater than 0 (got ${s}). To hide '${node.id}', use '${node.id} have none position'.`,
            );
          }
          const isSymShape =
            node.nodeKind === "shape" &&
            (node.dims.kind === "square" || node.dims.kind === "circle");
          if (stmt.property === "size" || isSymShape) {
            targetSx = s;
            targetSy = s;
          } else if (stmt.property === "size width") {
            targetSx = s;
            targetSy = 1;
          } else {
            targetSx = 1;
            targetSy = s;
          }
        } else if (stmt.toTarget !== undefined) {
          const refCell = env.lookup(stmt.toTarget.name, stmt.line);
          if (
            refCell.kind !== "shape" &&
            refCell.kind !== "group" &&
            refCell.kind !== "path"
          ) {
            throwRuntimeError(
              "E_RUN_TYPE_CONVERSION",
              stmt.line,
              `Cannot resize '${node.id}' to '${stmt.toTarget.name}' (type '${refCell.kind}').`,
            );
          }
          const refLayout = scene.getNodeLayout(refCell.value);
          if (!refLayout.visible || refLayout.bounds === null) {
            throwRuntimeError(
              "E_RUN_HIDDEN_TARGET",
              stmt.line,
              `Cannot match size of hidden or empty '${refCell.value.id}'.`,
            );
          }
          const solved = solveSizeToTargetScale(
            node,
            stmt.property as "size" | "size width" | "size height",
            refLayout.size.width,
            refLayout.size.height,
            scene,
            stmt.line,
          );
          targetSx = solved.sx;
          targetSy = solved.sy;
        }

        if (node.nodeKind === "shape") {
          startDims = { ...node.dims };
          startCenter = layout.center ? { ...layout.center } : null;
          startPosition = { ...node.position };
          // Validate target triangle if triangle
          if (node.dims.kind === "triangle") {
            const check = applyTriangleScale(node.dims, targetSx, targetSy, stmt.line);
            if (!isValidTriangleSides(check.hypotenuse, check.adjacent, check.opposite)) {
              throwRuntimeError(
                "E_RUN_INVALID_TRIANGLE",
                stmt.line,
                `Triangle '${node.id}' resize would violate triangle inequality.`,
              );
            }
          }
        } else if (node.nodeKind === "path") {
          startPathTransform = {
            position: { ...node.position },
            orientationDeg: node.orientationDeg,
            scaleX: node.scaleX,
            scaleY: node.scaleY,
          };
        } else {
          prevGroupSx = 1;
          prevGroupSy = 1;
        }
      },
      onProgress: (eased, isFinal) => {
        const sx = isFinal ? targetSx : 1 + (targetSx - 1) * eased;
        const sy = isFinal ? targetSy : 1 + (targetSy - 1) * eased;

        if (node.nodeKind === "shape" && startDims !== null && startPosition !== null) {
          node.dims = scaleShapeDims(startDims, sx, sy, stmt.line);
          if (isAnchorPivot) {
            // Position stays pinned at anchor; computeShapeLayout automatically aligns anchor
          } else if (startCenter !== null) {
            const rel: Point2D = {
              horizontal: startCenter.horizontal - fixedPivot.horizontal,
              vertical: startCenter.vertical - fixedPivot.vertical,
            };
            const localRel = rotatePoint(rel, -node.orientationDeg);
            const scaledBack = rotatePoint(
              { horizontal: localRel.horizontal * sx, vertical: localRel.vertical * sy },
              node.orientationDeg,
            );
            const newCenter: Point2D = {
              horizontal: cleanZero(fixedPivot.horizontal + scaledBack.horizontal),
              vertical: cleanZero(fixedPivot.vertical + scaledBack.vertical),
            };
            const temp = computeShapeLayout({
              dims: node.dims,
              position: { horizontal: 0, vertical: 0 },
              anchor: node.anchor,
              orientationDeg: node.orientationDeg,
              borderColor: node.borderColor,
              borderWeight: node.borderWeight,
            });
            node.position = positionFromCenter(newCenter, temp.size, node.anchor);
          }
        } else if (node.nodeKind === "path" && startPathTransform !== null) {
          if (isAnchorPivot) {
            const dxMove = node.translationAccum.horizontal - lastAccum.horizontal;
            const dyMove = node.translationAccum.vertical - lastAccum.vertical;
            if (dxMove !== 0 || dyMove !== 0) {
              fixedPivot = {
                horizontal: fixedPivot.horizontal + dxMove,
                vertical: fixedPivot.vertical + dyMove,
              };
              startPathTransform = {
                ...startPathTransform,
                position: {
                  horizontal: startPathTransform.position.horizontal + dxMove,
                  vertical: startPathTransform.position.vertical + dyMove,
                },
              };
              lastAccum = { ...node.translationAccum };
            }
          }
          const updated = computePathTransformAroundPivot(
            startPathTransform,
            fixedPivot,
            { scaleX: sx, scaleY: sy },
          );
          node.position = updated.position;
          node.scaleX = updated.scaleX;
          node.scaleY = updated.scaleY;
          node.lutDirty = true;
        } else if (node.nodeKind === "group") {
          const relSx = sx / prevGroupSx;
          const relSy = sy / prevGroupSy;
          prevGroupSx = sx;
          prevGroupSy = sy;
          if (isAnchorPivot) {
            const dxMove = node.translationAccum.horizontal - lastAccum.horizontal;
            const dyMove = node.translationAccum.vertical - lastAccum.vertical;
            if (dxMove !== 0 || dyMove !== 0) {
              fixedPivot = {
                horizontal: fixedPivot.horizontal + dxMove,
                vertical: fixedPivot.vertical + dyMove,
              };
              lastAccum = { ...node.translationAccum };
            }
          }
          const symMode: ResizeSymMode =
            stmt.property === "size width"
              ? "width"
              : stmt.property === "size height"
                ? "height"
                : "both";
          scene.scaleNodeAroundPivot(
            node,
            fixedPivot,
            node.orientationDeg,
            relSx,
            relSy,
            symMode,
            stmt.line,
          );
        }
        if (node.nodeKind !== "group" && node.parentId !== null) {
          scene.syncAncestorGroups(node);
        }
      },
    });
  }

  private scheduleGeometryResize(
    stmt: Extract<Statement, { kind: "resize" }>,
    node: VisualNode,
    durationMs: number,
    curve: EasingCurve,
    env: RuntimeEnv,
    scene: Scene,
  ): ScheduledJob {
    if (node.nodeKind !== "shape") {
      throwRuntimeError(
        "E_RUN_MISSING_PROPERTY",
        stmt.line,
        `'${node.id}' is a ${node.nodeKind} and does not have intrinsic geometry property '${stmt.property}'. Use 'size', 'size width', or 'size height' instead.`,
      );
    }
    const prop = stmt.property;
    if (!shapeHasGeometryProp(node.shapeKind, prop)) {
      throwRuntimeError(
        "E_RUN_MISSING_PROPERTY",
        stmt.line,
        `'${node.id}' is a ${node.shapeKind} and has no '${prop}' property.`,
      );
    }

    let startVal = 0;
    let endVal = 0;

    return this.enqueue({
      id: this.nextJobId++,
      durationMs,
      curve,
      channels: [node.queues.dimensions],
      elapsedMs: 0,
      started: false,
      completed: false,
      onStart: () => {
        startVal = getShapeGeometryProp(node.dims, prop)!;
        if (stmt.toTarget !== undefined) {
          const refCell = env.lookup(stmt.toTarget.name, stmt.line);
          if (refCell.kind !== "shape") {
            throwRuntimeError(
              "E_RUN_MISSING_PROPERTY",
              stmt.line,
              `'${stmt.toTarget.name}' does not have '${prop}' property. Use 'size', 'size width', or 'size height' instead.`,
            );
          }
          const refVal = getShapeGeometryProp(refCell.value.dims, prop);
          if (refVal === null) {
            throwRuntimeError(
              "E_RUN_MISSING_PROPERTY",
              stmt.line,
              `'${refCell.value.id}' is a ${refCell.value.shapeKind} and has no '${prop}' property to match. Use 'resize ${node.id} size width to ${refCell.value.id}' (or 'size') instead.`,
            );
          }
          endVal = refVal;
        } else {
          const rawS = evalScalarAsNumber(stmt.scale!.value, env, stmt.line);
          const s = stmt.scale!.isPercent ? rawS / 100 : rawS;
          if (!Number.isFinite(s) || s <= 0) {
            throwRuntimeError(
              "E_RUN_INVALID_SCALE",
              stmt.line,
              `Resize scale factor must be greater than 0 (got ${s}). To hide '${node.id}', use '${node.id} have none position'.`,
            );
          }
          endVal = startVal * s;
        }

        if (node.dims.kind === "triangle") {
          const candidate = setShapeGeometryProp(node.dims, prop, endVal, stmt.line);
          if (
            candidate.kind === "triangle" &&
            !isValidTriangleSides(
              candidate.hypotenuse,
              candidate.adjacent,
              candidate.opposite,
            )
          ) {
            throwRuntimeError(
              "E_RUN_INVALID_TRIANGLE",
              stmt.line,
              `Triangle '${node.id}' sides (${candidate.hypotenuse}, ${candidate.adjacent}, ${candidate.opposite}) cannot form a closed triangle.`,
            );
          }
        }
      },
      onProgress: (eased, isFinal) => {
        const val = isFinal ? endVal : startVal + (endVal - startVal) * eased;
        node.dims = setShapeGeometryProp(node.dims, prop, val, stmt.line);
        if (node.parentId !== null) {
          scene.syncAncestorGroups(node);
        }
      },
    });
  }

  public scheduleRecolor(
    stmt: Extract<Statement, { kind: "recolor" }>,
    env: RuntimeEnv,
    scene?: Scene,
  ): ScheduledJob {
    const durationMs = stmt.duration
      ? evalDurationMs(stmt.duration.amount, stmt.duration.unit, env, stmt.line)
      : DEFAULT_DURATION_MS;
    const curve = stmt.curve ?? DEFAULT_CURVE;
    const node = this.resolveVisualTarget(stmt.target.name, env, stmt.line);

    const channel = stmt.channel;
    const queue = node.queues[channel];

    let targetColorStr = "";
    let toRgba: RgbaColor = { r: 0, g: 0, b: 0, a: 1 };
    let fromRgba: RgbaColor = { r: 0, g: 0, b: 0, a: 1 };

    return this.enqueue({
      id: this.nextJobId++,
      durationMs,
      curve,
      channels: [queue],
      elapsedMs: 0,
      started: false,
      completed: false,
      onStart: () => {
        if (stmt.toTarget !== undefined) {
          const refCell = env.lookup(stmt.toTarget.name, stmt.line);
          if (
            refCell.kind !== "shape" &&
            refCell.kind !== "group" &&
            refCell.kind !== "path"
          ) {
            throwRuntimeError(
              "E_RUN_TYPE_CONVERSION",
              stmt.line,
              `Cannot match ${channel} color from '${stmt.toTarget.name}' (type '${refCell.kind}').`,
            );
          }
          const refColor = getChannelColor(refCell.value, channel);
          if (refColor === null) {
            throwRuntimeError(
              "E_RUN_NONE_PROPERTY",
              stmt.line,
              `Cannot match '${channel}' color from '${refCell.value.id}' because it currently has 'none ${channel}'.`,
            );
          }
          targetColorStr = refColor;
        } else {
          targetColorStr = evalScalarAsString(stmt.color!, env, stmt.line);
          if (parseColor(targetColorStr) === null) {
            throwRuntimeError(
              "E_RUN_INVALID_COLOR",
              stmt.line,
              `Invalid ${channel} color '${targetColorStr}' on '${node.id}'.`,
            );
          }
        }

        toRgba = parseColor(targetColorStr)!;
        const fromStr = getChannelColor(node, channel);
        if (fromStr === null) {
          fromRgba = { r: toRgba.r, g: toRgba.g, b: toRgba.b, a: 0 };
          if (channel === "border" && node.borderWeight === 0) {
            node.borderWeight = 2;
            if (node.nodeKind === "path") node.lutDirty = true;
          }
        } else {
          fromRgba = parseColor(fromStr)!;
        }
      },
      onProgress: (eased, isFinal) => {
        const col = isFinal
          ? targetColorStr
          : interpolateColor(fromRgba, toRgba, eased);
        setChannelColor(node, channel, col);
        if (channel === "border" && scene !== undefined) {
          if (node.nodeKind === "group" && node.position !== null) {
            scene.syncGroupPositionFromMembers(node);
          }
          if (node.parentId !== null) {
            scene.syncAncestorGroups(node);
          }
        }
      },
    });
  }

  public scheduleDrawOrErase(
    stmt: Extract<Statement, { kind: "draw" | "erase" }>,
    env: RuntimeEnv,
    scene?: Scene,
  ): ScheduledJob {
    const durationMs = stmt.duration
      ? evalDurationMs(stmt.duration.amount, stmt.duration.unit, env, stmt.line)
      : DEFAULT_DURATION_MS;
    const curve = stmt.curve ?? DEFAULT_CURVE;
    const node = this.resolveVisualTarget(stmt.target.name, env, stmt.line);

    if (node.nodeKind !== "path") {
      throwRuntimeError(
        "E_RUN_TYPE_CONVERSION",
        stmt.line,
        `'${stmt.kind}' can only be used on a 'path', not '${node.id}' (${node.nodeKind}).`,
      );
    }

    const pathNode: PathNode = node;
    const endReveal = stmt.kind === "draw" ? 100 : 0;
    let startReveal = pathNode.strokeRevealPercent;

    return this.enqueue({
      id: this.nextJobId++,
      durationMs,
      curve,
      channels: [pathNode.queues.strokeReveal],
      elapsedMs: 0,
      started: false,
      completed: false,
      onStart: () => {
        if (stmt.kind === "draw" && pathNode.borderColor === null) {
          pathNode.borderColor = "#1e293b";
          if (pathNode.borderWeight === 0) {
            pathNode.borderWeight = 2;
          }
          pathNode.borderStyle = "solid";
          pathNode.lutDirty = true;
        }
        startReveal = pathNode.strokeRevealPercent;
      },
      onProgress: (eased, isFinal) => {
        pathNode.strokeRevealPercent = isFinal
          ? endReveal
          : cleanZero(startReveal + (endReveal - startReveal) * eased);
        if (scene !== undefined && pathNode.parentId !== null) {
          scene.syncAncestorGroups(pathNode);
        }
      },
    });
  }
}

function resolveMoveToDestination(
  dest: TargetExpr,
  curPos: Point2D,
  env: RuntimeEnv,
  scene: Scene,
  line: number,
): Point2D {
  if (dest.kind === "ident" || dest.kind === "varRef") {
    const cell = env.lookup(dest.name, line);
    if (cell.kind === "group" || cell.kind === "path") {
      if (!scene.isNodeEffectivelyVisible(cell.value) || cell.value.position === null) {
        throwRuntimeError(
          "E_RUN_HIDDEN_TARGET",
          line,
          `Cannot move to hidden or empty '${cell.value.id}'.`,
        );
      }
      return {
        horizontal: cell.value.position.horizontal,
        vertical: cell.value.position.vertical,
      };
    }
    return coerceCellToPoint(cell, scene, line);
  }
  return evalTargetAsCanvasPoint(dest, curPos, env, scene, line);
}

function getChannelColor(node: VisualNode, channel: ColorChannel): string | null {
  switch (channel) {
    case "background":
      if (node.nodeKind === "path" && !node.closed) {
        return null;
      }
      return node.backgroundColor;
    case "border":
      return node.borderColor;
    case "text":
      return node.textColor;
  }
}

function setChannelColor(
  node: VisualNode,
  channel: ColorChannel,
  color: string,
): void {
  switch (channel) {
    case "background":
      node.backgroundColor = color;
      break;
    case "border":
      node.borderColor = color;
      break;
    case "text":
      node.textColor = color;
      break;
  }
}

function applyTriangleScale(
  dims: Extract<ShapeDimensions, { kind: "triangle" }>,
  sx: number,
  sy: number,
  line: number,
): { hypotenuse: number; adjacent: number; opposite: number } {
  let cur = {
    hypotenuse: dims.hypotenuse,
    adjacent: dims.adjacent,
    opposite: dims.opposite,
  };
  if (sx !== 1) {
    const r1 = resizeTriangleLocalAxis(
      cur.hypotenuse,
      cur.adjacent,
      cur.opposite,
      "width",
      sx,
    );
    if (r1 === null) {
      throwRuntimeError(
        "E_RUN_INVALID_TRIANGLE",
        line,
        "Triangle resize resulted in invalid side lengths.",
      );
    }
    cur = r1;
  }
  if (sy !== 1) {
    const r2 = resizeTriangleLocalAxis(
      cur.hypotenuse,
      cur.adjacent,
      cur.opposite,
      "height",
      sy,
    );
    if (r2 === null) {
      throwRuntimeError(
        "E_RUN_INVALID_TRIANGLE",
        line,
        "Triangle resize resulted in invalid side lengths.",
      );
    }
    cur = r2;
  }
  return cur;
}

function scaleShapeDims(
  startDims: ShapeDimensions,
  sx: number,
  sy: number,
  line: number,
): ShapeDimensions {
  switch (startDims.kind) {
    case "square":
      return { kind: "square", length: startDims.length * sx };
    case "circle":
      return { kind: "circle", radius: startDims.radius * sx };
    case "rectangle":
      return {
        kind: "rectangle",
        width: startDims.width * sx,
        height: startDims.height * sy,
      };
    case "oval":
      return {
        kind: "oval",
        major: startDims.major * sx,
        minor: startDims.minor * sy,
      };
    case "triangle":
      return {
        kind: "triangle",
        ...applyTriangleScale(startDims, sx, sy, line),
      };
  }
}

function solveSizeToTargetScale(
  node: VisualNode,
  property: "size" | "size width" | "size height",
  targetWidth: number,
  targetHeight: number,
  scene: Scene,
  line: number,
): { sx: number; sy: number } {
  const sourcePad = computeStrokePadding(node.borderColor, node.borderWeight);

  if (property === "size" || property === "size width") {
    if (targetWidth <= 2 * sourcePad) {
      throwRuntimeError(
        "E_RUN_INVALID_SCALE",
        line,
        `Cannot resize '${node.id}' to width ${targetWidth} because its border padding requires width > ${2 * sourcePad}.`,
      );
    }
  }
  if (property === "size" || property === "size height") {
    if (targetHeight <= 2 * sourcePad) {
      throwRuntimeError(
        "E_RUN_INVALID_SCALE",
        line,
        `Cannot resize '${node.id}' to height ${targetHeight} because its border padding requires height > ${2 * sourcePad}.`,
      );
    }
  }

  if (node.nodeKind === "shape") {
    if (node.dims.kind === "square" || node.dims.kind === "circle") {
      const targetSpan =
        property === "size width"
          ? targetWidth
          : property === "size height"
            ? targetHeight
            : Math.min(targetWidth, targetHeight);
      const s = solveAxisScaleForShape(
        node.dims,
        node.orientationDeg,
        "width",
        targetSpan,
        sourcePad,
      );
      if (s === null) {
        throwRuntimeError(
          "E_RUN_INVALID_SCALE",
          line,
          `Cannot resize '${node.id}' to span ${targetSpan}.`,
        );
      }
      return { sx: s, sy: s };
    }

    if (property === "size width") {
      const sx = solveAxisScaleForShape(
        node.dims,
        node.orientationDeg,
        "width",
        targetWidth,
        sourcePad,
      );
      if (sx === null) {
        throwRuntimeError(
          "E_RUN_INVALID_SCALE",
          line,
          `Cannot resize '${node.id}' width to ${targetWidth}.`,
        );
      }
      return { sx, sy: 1 };
    }

    if (property === "size height") {
      const sy = solveAxisScaleForShape(
        node.dims,
        node.orientationDeg,
        "height",
        targetHeight,
        sourcePad,
      );
      if (sy === null) {
        throwRuntimeError(
          "E_RUN_INVALID_SCALE",
          line,
          `Cannot resize '${node.id}' height to ${targetHeight}.`,
        );
      }
      return { sx: 1, sy };
    }

    const pair = solveTwoAxisScaleForShape(
      node.dims,
      node.orientationDeg,
      targetWidth,
      targetHeight,
      sourcePad,
    );
    if (pair === null) {
      throwRuntimeError(
        "E_RUN_INVALID_SCALE",
        line,
        `Cannot resize '${node.id}' to ${targetWidth} x ${targetHeight}.`,
      );
    }
    return pair;
  }

  // Group or Path
  if (property === "size width") {
    const sx = solveMonotonicAxisScale(
      (s) => scene.measureNodeContentSpanAtScale(node, "width", s),
      targetWidth,
      sourcePad,
    );
    if (sx === null) {
      throwRuntimeError(
        "E_RUN_INVALID_SCALE",
        line,
        `Cannot resize '${node.id}' width to ${targetWidth}.`,
      );
    }
    return { sx, sy: 1 };
  }

  if (property === "size height") {
    const sy = solveMonotonicAxisScale(
      (s) => scene.measureNodeContentSpanAtScale(node, "height", s),
      targetHeight,
      sourcePad,
    );
    if (sy === null) {
      throwRuntimeError(
        "E_RUN_INVALID_SCALE",
        line,
        `Cannot resize '${node.id}' height to ${targetHeight}.`,
      );
    }
    return { sx: 1, sy };
  }

  // Two-axis resize for Path or Group
  const theta = (node.orientationDeg * Math.PI) / 180;
  const sinT = Math.abs(Math.sin(theta));
  const cosT = Math.abs(Math.cos(theta));
  const desiredW = targetWidth - 2 * sourcePad;
  const desiredH = targetHeight - 2 * sourcePad;

  const measureTwoAxis = (cx: number, cy: number): { width: number; height: number } | null => {
    if (node.nodeKind === "group") {
      return scene.measureGroupContentBoxAtTwoAxisScale(node, cx, cy, "both");
    }
    if (node.nodeKind === "path") {
      if (node.position === null) return null;
      const savedX = node.scaleX;
      const savedY = node.scaleY;
      node.scaleX = savedX * cx;
      node.scaleY = savedY * cy;
      const w = scene.measureNodeContentSpanAtScale(node, "width", 1);
      const h = scene.measureNodeContentSpanAtScale(node, "height", 1);
      node.scaleX = savedX;
      node.scaleY = savedY;
      if (w === null || h === null) return null;
      return { width: w, height: h };
    }
    return null;
  };

  if (sinT <= 1e-9) {
    const sx = solveMonotonicAxisScale(
      (cx) => measureTwoAxis(cx, 1)?.width ?? null,
      targetWidth,
      sourcePad,
    );
    if (sx === null) {
      throwRuntimeError(
        "E_RUN_INVALID_SCALE",
        line,
        `Cannot resize '${node.id}' to ${targetWidth} x ${targetHeight}.`,
      );
    }
    const sy = solveMonotonicAxisScale(
      (cy) => measureTwoAxis(sx, cy)?.height ?? null,
      targetHeight,
      sourcePad,
    );
    if (sy === null) {
      throwRuntimeError(
        "E_RUN_INVALID_SCALE",
        line,
        `Cannot resize '${node.id}' to ${targetWidth} x ${targetHeight}.`,
      );
    }
    const check = measureTwoAxis(sx, sy);
    if (
      check !== null &&
      Math.abs(check.width - desiredW) <= 1e-6 &&
      Math.abs(check.height - desiredH) <= 1e-6
    ) {
      return { sx, sy };
    }
    throwRuntimeError(
      "E_RUN_INVALID_SCALE",
      line,
      `Cannot resize '${node.id}' to ${targetWidth} x ${targetHeight}.`,
    );
  }

  if (cosT <= 1e-9) {
    const solvedX = solveMonotonicAxisScale(
      (cx) => measureTwoAxis(cx, 1)?.height ?? null,
      targetHeight,
      sourcePad,
    );
    if (solvedX === null) {
      throwRuntimeError(
        "E_RUN_INVALID_SCALE",
        line,
        `Cannot resize '${node.id}' to ${targetWidth} x ${targetHeight}.`,
      );
    }
    const solvedY = solveMonotonicAxisScale(
      (cy) => measureTwoAxis(solvedX, cy)?.width ?? null,
      targetWidth,
      sourcePad,
    );
    if (solvedY === null) {
      throwRuntimeError(
        "E_RUN_INVALID_SCALE",
        line,
        `Cannot resize '${node.id}' to ${targetWidth} x ${targetHeight}.`,
      );
    }
    const check = measureTwoAxis(solvedX, solvedY);
    if (
      check !== null &&
      Math.abs(check.width - desiredW) <= 1e-6 &&
      Math.abs(check.height - desiredH) <= 1e-6
    ) {
      return { sx: solvedX, sy: solvedY };
    }
    throwRuntimeError(
      "E_RUN_INVALID_SCALE",
      line,
      `Cannot resize '${node.id}' to ${targetWidth} x ${targetHeight}.`,
    );
  }

  // Coordinate descent for rotated group or path
  let sx = 1;
  let sy = 1;
  for (let iter = 0; iter < 40; iter++) {
    const nextSx = solveMonotonicAxisScale(
      (cx) => measureTwoAxis(cx, sy)?.width ?? null,
      targetWidth,
      sourcePad,
    );
    if (nextSx === null) break;
    sx = nextSx;

    const nextSy = solveMonotonicAxisScale(
      (cy) => measureTwoAxis(sx, cy)?.height ?? null,
      targetHeight,
      sourcePad,
    );
    if (nextSy === null) break;
    sy = nextSy;

    const check = measureTwoAxis(sx, sy);
    if (
      check !== null &&
      Math.abs(check.width - desiredW) <= 1e-6 &&
      Math.abs(check.height - desiredH) <= 1e-6
    ) {
      return { sx, sy };
    }
  }

  throwRuntimeError(
    "E_RUN_INVALID_SCALE",
    line,
    `Cannot resize '${node.id}' to ${targetWidth} x ${targetHeight}.`,
  );
}
