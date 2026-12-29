import type {
  BoundingBox2D,
  Point2D,
  PropertyAssignment,
  ResolvedPathSegment,
  SceneNodeSnapshot,
  ShapeGeometrySnapshot,
  ShapeKind,
  WrappingBox,
} from "../types.js";
import {
  buildPathArcLengthLut,
  centerFromPosition,
  computePathBounds,
  computePathTransformAroundPivot,
  computeShapeLayout,
  computeStrokePadding,
  isValidTriangleSides,
  parseColor,
  positionFromCenter,
  resizeTriangleLocalAxis,
  resolveBoxCompass,
  rotatePoint,
  rotatePointAround,
  transformPathSegments,
  unionBounds,
  type PathArcLengthLut,
  type ShapeDimensions,
} from "../geometry/index.js";
import {
  createEmptyQueues,
  throwRuntimeError,
  type GroupNode,
  type PathEndpointRef,
  type PathNode,
  type PathStepRuntime,
  type ShapeNode,
  type VisualNode,
} from "./env.js";

function cleanZero(n: number): number {
  return Object.is(n, -0) ? 0 : n;
}

export function defaultShapeDims(kind: ShapeKind): ShapeDimensions {
  switch (kind) {
    case "square":
      return { kind: "square", length: 80 };
    case "rectangle":
      return { kind: "rectangle", width: 120, height: 80 };
    case "circle":
      return { kind: "circle", radius: 40 };
    case "triangle":
      return { kind: "triangle", hypotenuse: 80, adjacent: 80, opposite: 80 };
    case "oval":
      return { kind: "oval", major: 60, minor: 40 };
  }
}

export function shapeHasGeometryProp(
  kind: ShapeKind,
  prop: string,
): boolean {
  switch (kind) {
    case "square":
      return prop === "length";
    case "rectangle":
      return prop === "width" || prop === "height";
    case "circle":
      return prop === "radius";
    case "triangle":
      return prop === "hypotenuse" || prop === "adjacent" || prop === "opposite";
    case "oval":
      return prop === "major" || prop === "minor";
  }
}

export function getShapeGeometryProp(
  dims: ShapeDimensions,
  prop: string,
): number | null {
  switch (dims.kind) {
    case "square":
      return prop === "length" ? dims.length : null;
    case "rectangle":
      return prop === "width" ? dims.width : prop === "height" ? dims.height : null;
    case "circle":
      return prop === "radius" ? dims.radius : null;
    case "triangle":
      return prop === "hypotenuse"
        ? dims.hypotenuse
        : prop === "adjacent"
          ? dims.adjacent
          : prop === "opposite"
            ? dims.opposite
            : null;
    case "oval":
      return prop === "major" ? dims.major : prop === "minor" ? dims.minor : null;
  }
}

export function setShapeGeometryProp(
  dims: ShapeDimensions,
  prop: string,
  value: number,
  line: number,
): ShapeDimensions {
  if (!Number.isFinite(value) || value <= 0) {
    throwRuntimeError(
      "E_RUN_INVALID_SCALE",
      line,
      `Shape '${prop}' must be a positive number greater than 0 (got ${value}).`,
    );
  }
  switch (dims.kind) {
    case "square":
      if (prop === "length") return { kind: "square", length: value };
      break;
    case "rectangle":
      if (prop === "width") return { kind: "rectangle", width: value, height: dims.height };
      if (prop === "height") return { kind: "rectangle", width: dims.width, height: value };
      break;
    case "circle":
      if (prop === "radius") return { kind: "circle", radius: value };
      break;
    case "triangle":
      if (prop === "hypotenuse") {
        return { ...dims, hypotenuse: value };
      }
      if (prop === "adjacent") {
        return { ...dims, adjacent: value };
      }
      if (prop === "opposite") {
        return { ...dims, opposite: value };
      }
      break;
    case "oval":
      if (prop === "major") return { kind: "oval", major: value, minor: dims.minor };
      if (prop === "minor") return { kind: "oval", major: dims.major, minor: value };
      break;
  }
  throwRuntimeError(
    "E_RUN_MISSING_PROPERTY",
    line,
    `Shape of kind '${dims.kind}' does not have property '${prop}'.`,
  );
}

export type ResizeSymMode = "both" | "width" | "height";

export interface NodeLayout {
  visible: boolean;
  bounds: BoundingBox2D | null;
  size: WrappingBox;
  center: Point2D | null;
  geometry?: ShapeGeometrySnapshot;
  localPathSegments?: ResolvedPathSegment[];
  pathArcLength?: number;
}

export interface PropertyEvalBridge {
  evalScalarAsString(expr: Extract<PropertyAssignment, { kind: "borderColor" }>["value"], line: number): string;
  evalScalarAsNumber(expr: Extract<PropertyAssignment, { kind: "borderWeight" }>["value"], line: number): number;
  evalScalarAsAngleDeg(expr: Extract<PropertyAssignment, { kind: "orientation" }>["value"], line: number): number;
  evalTargetAsCanvasPoint(
    target: Extract<PropertyAssignment, { kind: "positionAt" }>["target"],
    currentPos: Point2D | null,
    line: number,
  ): Point2D;
  lookupVisualNode(name: string, line: number): VisualNode;
}

export class Scene {
  private readonly nodes = new Map<string, VisualNode>();
  private readonly topLevelOrder: string[] = [];
  private readonly pathLuts = new Map<string, PathArcLengthLut>();

  public reset(): void {
    this.nodes.clear();
    this.topLevelOrder.length = 0;
    this.pathLuts.clear();
  }

  public createShape(id: string, shapeKind: ShapeKind): ShapeNode {
    const node: ShapeNode = {
      id,
      nodeKind: "shape",
      shapeKind,
      dims: defaultShapeDims(shapeKind),
      position: { horizontal: 320, vertical: 180 },
      anchor: "center",
      orientationDeg: 0,
      backgroundColor: "#38bdf8",
      borderColor: "#1e293b",
      borderWeight: 2,
      borderStyle: "solid",
      text: null,
      textColor: "#ffffff",
      textWeight: 16,
      textFormat: "normal",
      parentId: null,
      translationAccum: { horizontal: 0, vertical: 0 },
      queues: createEmptyQueues(),
    };
    this.nodes.set(id, node);
    this.topLevelOrder.push(id);
    return node;
  }

  public createGroup(id: string, members: VisualNode[], line: number): GroupNode {
    // Check duplicate members in same group or single-parent violations
    const seen = new Set<string>();
    for (const m of members) {
      if (m.parentId !== null) {
        throwRuntimeError(
          "E_RUN_GROUP_MEMBERSHIP",
          line,
          `'${m.id}' already belongs to group '${m.parentId}' and cannot belong to multiple groups.`,
        );
      }
      if (seen.has(m.id)) {
        throwRuntimeError(
          "E_RUN_GROUP_MEMBERSHIP",
          line,
          `'${m.id}' cannot be added to group '${id}' more than once.`,
        );
      }
      seen.add(m.id);
    }

    const memberIds: string[] = [];
    for (const m of members) {
      this.removeFromTopLevel(m.id);
      m.parentId = id;
      memberIds.push(m.id);
    }

    const group: GroupNode = {
      id,
      nodeKind: "group",
      memberIds,
      position: null,
      anchor: "center",
      orientationDeg: 0,
      backgroundColor: null,
      borderColor: null,
      borderWeight: 0,
      borderStyle: "solid",
      text: null,
      textColor: "#ffffff",
      textWeight: 16,
      textFormat: "normal",
      parentId: null,
      translationAccum: { horizontal: 0, vertical: 0 },
      queues: createEmptyQueues(),
    };

    this.nodes.set(id, group);
    this.topLevelOrder.push(id);

    // Initialize position from combined visible members' wrapping-box anchor so members don't jump
    const initialBounds = this.computeGroupMemberBounds(group, 0);
    if (initialBounds !== null) {
      group.position = resolveBoxCompass(initialBounds, group.anchor);
    } else {
      group.position = { horizontal: 320, vertical: 180 };
    }

    return group;
  }

  public createPath(id: string): PathNode {
    const pathNode: PathNode = {
      id,
      nodeKind: "path",
      position: { horizontal: 0, vertical: 0 },
      anchor: "center",
      orientationDeg: 0,
      backgroundColor: null,
      borderColor: "#1e293b",
      borderWeight: 2,
      borderStyle: "solid",
      text: null,
      textColor: "#ffffff",
      textWeight: 16,
      textFormat: "normal",
      parentId: null,
      translationAccum: { horizontal: 0, vertical: 0 },
      queues: createEmptyQueues(),
      closed: false,
      strokeRevealPercent: 100,
      scaleX: 1,
      scaleY: 1,
      steps: [],
      lutDirty: true,
      cachedWorldArcLength: 0,
    };
    this.nodes.set(id, pathNode);
    this.topLevelOrder.push(id);
    return pathNode;
  }

  public setPathSteps(
    pathNode: PathNode,
    steps: PathStepRuntime[],
    closed: boolean,
  ): void {
    pathNode.steps = steps;
    pathNode.closed = closed;
    pathNode.lutDirty = true;
    for (const step of steps) {
      if (step.kind === "start" || step.kind === "line") {
        if (step.target.kind === "livePoint") {
          step.target.point.dependentPaths.add(pathNode);
        }
      } else if (step.kind === "curve") {
        if (step.target.kind === "livePoint") {
          step.target.point.dependentPaths.add(pathNode);
        }
        if (step.c1.kind === "livePoint") {
          step.c1.point.dependentPaths.add(pathNode);
        }
        if (step.c2?.kind === "livePoint") {
          step.c2.point.dependentPaths.add(pathNode);
        }
      }
    }
  }

  public removeNodeOnRollback(node: VisualNode): void {
    this.removeFromTopLevel(node.id);
    this.nodes.delete(node.id);
    this.pathLuts.delete(node.id);
    if (node.nodeKind === "group") {
      for (const mId of node.memberIds) {
        const m = this.nodes.get(mId);
        if (m !== undefined) {
          m.parentId = null;
          if (!this.topLevelOrder.includes(m.id)) {
            this.topLevelOrder.push(m.id);
          }
        }
      }
      node.memberIds.length = 0;
    } else if (node.nodeKind === "path") {
      for (const step of node.steps) {
        if (step.kind === "start" || step.kind === "line") {
          if (step.target.kind === "livePoint") {
            step.target.point.dependentPaths.delete(node);
          }
        } else if (step.kind === "curve") {
          if (step.target.kind === "livePoint") {
            step.target.point.dependentPaths.delete(node);
          }
          if (step.c1.kind === "livePoint") {
            step.c1.point.dependentPaths.delete(node);
          }
          if (step.c2?.kind === "livePoint") {
            step.c2.point.dependentPaths.delete(node);
          }
        }
      }
    }
  }

  public getNode(id: string): VisualNode | undefined {
    return this.nodes.get(id);
  }

  public addMemberToGroup(
    member: VisualNode,
    group: GroupNode,
    line: number,
  ): void {
    if (member.id === group.id || this.isDescendant(group.id, member.id)) {
      throwRuntimeError(
        "E_RUN_GROUP_MEMBERSHIP",
        line,
        `Adding '${member.id}' to '${group.id}' would create a group cycle.`,
      );
    }
    if (member.parentId !== null) {
      throwRuntimeError(
        "E_RUN_GROUP_MEMBERSHIP",
        line,
        `'${member.id}' already belongs to group '${member.parentId}' and cannot belong to multiple groups.`,
      );
    }
    this.removeFromTopLevel(member.id);
    member.parentId = group.id;
    group.memberIds.push(member.id);

    if (group.position !== null) {
      this.syncGroupPositionFromMembers(group);
    }
    if (group.parentId !== null) {
      this.syncAncestorGroups(group);
    }
  }

  public removeMemberFromGroup(
    member: VisualNode,
    group: GroupNode,
    line: number,
  ): void {
    const idx = group.memberIds.indexOf(member.id);
    if (idx === -1) {
      throwRuntimeError(
        "E_RUN_MISSING_REMOVE",
        line,
        `Cannot remove '${member.id}' from '${group.id}' because it is not a member of '${group.id}'.`,
      );
    }
    group.memberIds.splice(idx, 1);
    member.parentId = null;

    // Insert detached member into topLevelOrder right after the group
    const grpIdx = this.topLevelOrder.indexOf(group.id);
    if (grpIdx === -1) {
      this.topLevelOrder.push(member.id);
    } else {
      this.topLevelOrder.splice(grpIdx + 1, 0, member.id);
    }

    if (group.position !== null) {
      const pad = computeStrokePadding(group.borderColor, group.borderWeight);
      const remainingBounds = this.computeGroupMemberBounds(group, pad);
      if (remainingBounds !== null) {
        group.position = resolveBoxCompass(remainingBounds, group.anchor);
      }
      // When empty, retain last position per Ch 7 §7.2.2
    }
    if (group.parentId !== null) {
      this.syncAncestorGroups(group);
    }
  }

  private isDescendant(candidateId: string, ancestorId: string): boolean {
    const node = this.nodes.get(ancestorId);
    if (node === undefined || node.nodeKind !== "group") {
      return false;
    }
    for (const childId of node.memberIds) {
      if (childId === candidateId || this.isDescendant(candidateId, childId)) {
        return true;
      }
    }
    return false;
  }

  private removeFromTopLevel(id: string): void {
    const idx = this.topLevelOrder.indexOf(id);
    if (idx !== -1) {
      this.topLevelOrder.splice(idx, 1);
    }
  }

  private getSiblingList(node: VisualNode): string[] {
    if (node.parentId === null) {
      return this.topLevelOrder;
    }
    const parent = this.nodes.get(node.parentId);
    if (parent !== undefined && parent.nodeKind === "group") {
      return parent.memberIds;
    }
    return this.topLevelOrder;
  }

  public reorderLayer(
    node: VisualNode,
    placement: "front" | "back",
    refNode: VisualNode | undefined,
    line: number,
  ): void {
    if (refNode !== undefined && node.parentId !== refNode.parentId) {
      throwRuntimeError(
        "E_RUN_GROUP_MEMBERSHIP",
        line,
        `Cannot reorder '${node.id}' relative to '${refNode.id}' across group boundaries.`,
      );
    }
    const list = this.getSiblingList(node);
    const idx = list.indexOf(node.id);
    if (idx === -1) return;

    if (refNode === undefined) {
      list.splice(idx, 1);
      if (placement === "back") {
        list.unshift(node.id);
      } else {
        list.push(node.id);
      }
      return;
    }

    if (refNode.id === node.id) {
      return;
    }
    list.splice(idx, 1);
    const refIdx = list.indexOf(refNode.id);
    if (refIdx === -1) {
      list.push(node.id);
      return;
    }
    if (placement === "back") {
      list.splice(refIdx, 0, node.id);
    } else {
      list.splice(refIdx + 1, 0, node.id);
    }
  }

  public checkLayerOrder(
    node: VisualNode,
    placement: "front" | "back",
    refNode: VisualNode | undefined,
    line: number,
  ): boolean {
    if (refNode !== undefined && node.parentId !== refNode.parentId) {
      throwRuntimeError(
        "E_RUN_GROUP_MEMBERSHIP",
        line,
        `Cannot compare layer order of '${node.id}' and '${refNode.id}' across group boundaries.`,
      );
    }
    const list = this.getSiblingList(node);
    const idx = list.indexOf(node.id);
    if (idx === -1) return false;
    if (refNode === undefined) {
      return placement === "back" ? idx === 0 : idx === list.length - 1;
    }
    const refIdx = list.indexOf(refNode.id);
    if (refIdx === -1) return false;
    return placement === "back" ? idx < refIdx : idx > refIdx;
  }

  public applyProperties(
    node: VisualNode,
    properties: readonly PropertyAssignment[],
    bridge: PropertyEvalBridge,
    line: number,
  ): void {
    const rollbackState = this.captureNodeRollbackSnapshot(node);
    try {
      this.applyPropertiesUnchecked(node, properties, bridge, line);
    } catch (err) {
      this.restoreNodeRollbackSnapshot(node, rollbackState);
      if (node.parentId !== null) {
        this.syncAncestorGroups(node);
      }
      throw err;
    }
  }

  private captureNodeRollbackSnapshot(node: VisualNode): {
    siblingList: string[];
    siblingOrder: string[];
    position: Point2D | null;
    anchor: string;
    orientationDeg: number;
    backgroundColor: string | null;
    borderColor: string | null;
    borderWeight: number;
    borderStyle: VisualNode["borderStyle"];
    text: string | null;
    textColor: string | null;
    textWeight: number;
    textFormat: VisualNode["textFormat"];
    dims?: ShapeDimensions;
    strokeRevealPercent?: number;
    lutDirty?: boolean;
    memberTransforms?: Map<string, { position: Point2D | null; orientationDeg: number; lutDirty?: boolean }>;
  } {
    const siblingList = this.getSiblingList(node);
    const snap: ReturnType<Scene["captureNodeRollbackSnapshot"]> = {
      siblingList,
      siblingOrder: [...siblingList],
      position: node.position ? { ...node.position } : null,
      anchor: node.anchor,
      orientationDeg: node.orientationDeg,
      backgroundColor: node.backgroundColor,
      borderColor: node.borderColor,
      borderWeight: node.borderWeight,
      borderStyle: node.borderStyle,
      text: node.text,
      textColor: node.textColor,
      textWeight: node.textWeight,
      textFormat: node.textFormat,
    };
    if (node.nodeKind === "shape") {
      snap.dims = { ...node.dims };
    } else if (node.nodeKind === "path") {
      snap.strokeRevealPercent = node.strokeRevealPercent;
      snap.lutDirty = node.lutDirty;
    } else {
      const map = new Map<
        string,
        { position: Point2D | null; orientationDeg: number; lutDirty?: boolean }
      >();
      const collect = (grp: GroupNode): void => {
        for (const mId of grp.memberIds) {
          const m = this.nodes.get(mId);
          if (m === undefined) continue;
          map.set(m.id, {
            position: m.position ? { ...m.position } : null,
            orientationDeg: m.orientationDeg,
            ...(m.nodeKind === "path" ? { lutDirty: m.lutDirty } : {}),
          });
          if (m.nodeKind === "group") {
            collect(m);
          }
        }
      };
      collect(node);
      snap.memberTransforms = map;
    }
    return snap;
  }

  private restoreNodeRollbackSnapshot(
    node: VisualNode,
    snap: ReturnType<Scene["captureNodeRollbackSnapshot"]>,
  ): void {
    snap.siblingList.splice(0, snap.siblingList.length, ...snap.siblingOrder);
    node.position = snap.position ? { ...snap.position } : null;
    node.anchor = snap.anchor;
    node.orientationDeg = snap.orientationDeg;
    node.backgroundColor = snap.backgroundColor;
    node.borderColor = snap.borderColor;
    node.borderWeight = snap.borderWeight;
    node.borderStyle = snap.borderStyle;
    node.text = snap.text;
    node.textColor = snap.textColor;
    node.textWeight = snap.textWeight;
    node.textFormat = snap.textFormat;
    if (node.nodeKind === "shape" && snap.dims !== undefined) {
      node.dims = { ...snap.dims };
    } else if (node.nodeKind === "path" && snap.strokeRevealPercent !== undefined) {
      node.strokeRevealPercent = snap.strokeRevealPercent;
      node.lutDirty = snap.lutDirty ?? true;
    } else if (node.nodeKind === "group" && snap.memberTransforms !== undefined) {
      for (const [mId, mSnap] of snap.memberTransforms.entries()) {
        const m = this.nodes.get(mId);
        if (m === undefined) continue;
        m.position = mSnap.position ? { ...mSnap.position } : null;
        m.orientationDeg = mSnap.orientationDeg;
        if (m.nodeKind === "path" && mSnap.lutDirty !== undefined) {
          m.lutDirty = mSnap.lutDirty;
        }
      }
    }
  }

  private applyPropertiesUnchecked(
    node: VisualNode,
    properties: readonly PropertyAssignment[],
    bridge: PropertyEvalBridge,
    line: number,
  ): void {
    const hadExplicitBorderWeight = properties.some((p) => p.kind === "borderWeight");
    let newAnchor: string | undefined;
    let newPosition: Point2D | null | undefined;
    let newPositionWasExplicit = false;

    for (const prop of properties) {
      switch (prop.kind) {
        case "none":
          switch (prop.target) {
            case "border":
              node.borderColor = null;
              node.borderWeight = 0;
              if (node.nodeKind === "path") node.lutDirty = true;
              break;
            case "background":
              node.backgroundColor = null;
              break;
            case "text":
              node.text = null;
              node.textColor = null;
              node.textWeight = 16;
              node.textFormat = "normal";
              break;
            case "position":
              newPosition = null;
              newPositionWasExplicit = true;
              break;
            case "anchor":
              newAnchor = "center";
              break;
            case "draw":
              if (node.nodeKind !== "path") {
                throwRuntimeError(
                  "E_RUN_MISSING_PROPERTY",
                  line,
                  `'none draw' is only supported on paths, not '${node.id}'.`,
                );
              }
              node.strokeRevealPercent = 0;
              break;
          }
          break;

        case "borderColor": {
          const str = bridge.evalScalarAsString(prop.value, line);
          if (parseColor(str) === null) {
            throwRuntimeError(
              "E_RUN_INVALID_COLOR",
              line,
              `Invalid border color '${str}' on '${node.id}'.`,
            );
          }
          const wasNone = node.borderColor === null && node.borderWeight === 0;
          node.borderColor = str;
          if (wasNone && !hadExplicitBorderWeight) {
            node.borderWeight = 2;
          }
          if (node.nodeKind === "path") node.lutDirty = true;
          break;
        }

        case "borderWeight": {
          const w = bridge.evalScalarAsNumber(prop.value, line);
          if (!Number.isFinite(w) || w < 0) {
            throwRuntimeError(
              "E_RUN_INVALID_SCALE",
              line,
              `Border weight on '${node.id}' must be >= 0 (got ${w}).`,
            );
          }
          node.borderWeight = w;
          if (node.nodeKind === "path") node.lutDirty = true;
          break;
        }

        case "borderStyle":
          node.borderStyle = prop.value;
          break;

        case "textColor": {
          const str = bridge.evalScalarAsString(prop.value, line);
          if (parseColor(str) === null) {
            throwRuntimeError(
              "E_RUN_INVALID_COLOR",
              line,
              `Invalid text color '${str}' on '${node.id}'.`,
            );
          }
          node.textColor = str;
          break;
        }

        case "textWeight": {
          const w = bridge.evalScalarAsNumber(prop.value, line);
          if (!Number.isFinite(w) || w <= 0) {
            throwRuntimeError(
              "E_RUN_INVALID_SCALE",
              line,
              `Text weight on '${node.id}' must be greater than 0 (got ${w}).`,
            );
          }
          node.textWeight = w;
          break;
        }

        case "textFormat":
          node.textFormat = prop.value;
          break;

        case "backgroundColor": {
          const str = bridge.evalScalarAsString(prop.value, line);
          if (parseColor(str) === null) {
            throwRuntimeError(
              "E_RUN_INVALID_COLOR",
              line,
              `Invalid background color '${str}' on '${node.id}'.`,
            );
          }
          node.backgroundColor = str;
          break;
        }

        case "anchor":
          newAnchor = prop.compass.indicator;
          break;

        case "positionAt": {
          const curForTarget =
            node.position ??
            (node.nodeKind === "path"
              ? { horizontal: 0, vertical: 0 }
              : { horizontal: 320, vertical: 180 });
          newPosition = bridge.evalTargetAsCanvasPoint(prop.target, curForTarget, line);
          newPositionWasExplicit = true;
          break;
        }

        case "orientation": {
          const deg = bridge.evalScalarAsAngleDeg(prop.value, line);
          if (!Number.isFinite(deg)) {
            throwRuntimeError(
              "E_RUN_MATH_DOMAIN",
              line,
              `Orientation on '${node.id}' must be a finite number.`,
            );
          }
          if (node.nodeKind === "group") {
            const delta = deg - node.orientationDeg;
            const layout = this.getNodeLayout(node);
            const pivot =
              node.position ??
              (layout.bounds !== null
                ? resolveBoxCompass(layout.bounds, node.anchor)
                : { horizontal: 0, vertical: 0 });
            if (delta !== 0) {
              this.rotateNodeAroundPivot(node, pivot, delta);
            }
          } else {
            node.orientationDeg = cleanZero(deg);
            if (node.nodeKind === "path") node.lutDirty = true;
          }
          break;
        }

        case "geometry": {
          if (node.nodeKind !== "shape") {
            throwRuntimeError(
              "E_RUN_MISSING_PROPERTY",
              line,
              `'${node.id}' is a ${node.nodeKind} and does not have intrinsic geometry property '${prop.prop}'.`,
            );
          }
          const val = bridge.evalScalarAsNumber(prop.value, line);
          node.dims = setShapeGeometryProp(node.dims, prop.prop, val, line);
          break;
        }

        case "layer": {
          const ref = prop.reference
            ? bridge.lookupVisualNode(prop.reference.name, line)
            : undefined;
          this.reorderLayer(node, prop.placement, ref, line);
          break;
        }
      }
    }

    // Validate triangle SSS invariant after applying all geometry properties
    if (node.nodeKind === "shape" && node.dims.kind === "triangle") {
      const { hypotenuse, adjacent, opposite } = node.dims;
      if (!isValidTriangleSides(hypotenuse, adjacent, opposite)) {
        throwRuntimeError(
          "E_RUN_INVALID_TRIANGLE",
          line,
          `Triangle '${node.id}' sides (${hypotenuse}, ${adjacent}, ${opposite}) cannot form a closed triangle because every side must be shorter than the other two added together.`,
        );
      }
    }

    if (newAnchor !== undefined) {
      node.anchor = newAnchor;
    }

    if (newPositionWasExplicit) {
      if (node.nodeKind === "group") {
        if (newPosition === null) {
          node.position = null;
        } else if (newPosition !== undefined) {
          const pad = computeStrokePadding(node.borderColor, node.borderWeight);
          const curBounds = this.computeGroupMemberBounds(node, pad);
          const currentAnchorPos =
            curBounds !== null
              ? resolveBoxCompass(curBounds, node.anchor)
              : (node.position ?? newPosition);
          const dx = newPosition.horizontal - currentAnchorPos.horizontal;
          const dy = newPosition.vertical - currentAnchorPos.vertical;
          if (dx !== 0 || dy !== 0) {
            for (const memberId of node.memberIds) {
              const member = this.nodes.get(memberId);
              if (member !== undefined) {
                this.translateNode(member, dx, dy);
              }
            }
          }
          node.position = {
            horizontal: cleanZero(newPosition.horizontal),
            vertical: cleanZero(newPosition.vertical),
          };
        }
      } else {
        node.position =
          newPosition === null
            ? null
            : newPosition !== undefined
              ? {
                  horizontal: cleanZero(newPosition.horizontal),
                  vertical: cleanZero(newPosition.vertical),
                }
              : node.position;
        if (node.nodeKind === "path") {
          node.lutDirty = true;
        }
      }
    }

    if (node.nodeKind === "group" && !newPositionWasExplicit && node.position !== null) {
      this.syncGroupPositionFromMembers(node);
    }

    if (node.parentId !== null) {
      this.syncAncestorGroups(node);
    }
  }

  public isNodeEffectivelyVisible(node: VisualNode): boolean {
    if (node.position === null) {
      return false;
    }
    let parentId = node.parentId;
    while (parentId !== null) {
      const parent = this.nodes.get(parentId);
      if (parent === undefined || parent.position === null) {
        return false;
      }
      parentId = parent.parentId;
    }
    if (node.nodeKind === "group") {
      for (const mId of node.memberIds) {
        const m = this.nodes.get(mId);
        if (m !== undefined && this.isNodeEffectivelyVisible(m)) {
          return true;
        }
      }
      return false;
    }
    return true;
  }

  private hasNonNullPositionMembers(group: GroupNode): boolean {
    for (const mId of group.memberIds) {
      const m = this.nodes.get(mId);
      if (m === undefined || m.position === null) continue;
      if (m.nodeKind === "group") {
        if (this.hasNonNullPositionMembers(m)) return true;
      } else {
        return true;
      }
    }
    return false;
  }

  private computeGroupMemberBounds(
    group: GroupNode,
    pad: number,
  ): BoundingBox2D | null {
    const memberBoxes: Array<BoundingBox2D | null> = [];
    for (const mId of group.memberIds) {
      const m = this.nodes.get(mId);
      if (m === undefined || m.position === null) continue;
      if (m.nodeKind === "group") {
        if (!this.hasNonNullPositionMembers(m)) continue;
        const mPad = computeStrokePadding(m.borderColor, m.borderWeight);
        memberBoxes.push(this.computeGroupMemberBounds(m, mPad));
      } else if (m.nodeKind === "shape") {
        const layout = computeShapeLayout({
          dims: m.dims,
          position: m.position,
          anchor: m.anchor,
          orientationDeg: m.orientationDeg,
          borderColor: m.borderColor,
          borderWeight: m.borderWeight,
        });
        memberBoxes.push(layout.bounds);
      } else {
        const segs = this.resolveLocalPathSegments(m);
        const pb = computePathBounds({
          segments: segs,
          transform: {
            position: m.position,
            orientationDeg: m.orientationDeg,
            scaleX: m.scaleX,
            scaleY: m.scaleY,
          },
          borderColor: m.borderColor,
          borderWeight: m.borderWeight,
          strokeRevealPercent: m.strokeRevealPercent,
        });
        memberBoxes.push(pb.bounds);
      }
    }
    return unionBounds(memberBoxes, pad);
  }

  public syncGroupPositionFromMembers(group: GroupNode): void {
    if (group.position === null) return;
    const pad = computeStrokePadding(group.borderColor, group.borderWeight);
    const bounds = this.computeGroupMemberBounds(group, pad);
    if (bounds !== null) {
      group.position = resolveBoxCompass(bounds, group.anchor);
    }
  }

  public syncAncestorGroups(node: VisualNode): void {
    const visited = new Set<string>([node.id]);
    let parentId = node.parentId;
    while (parentId !== null) {
      if (visited.has(parentId)) {
        break;
      }
      visited.add(parentId);
      const parent = this.nodes.get(parentId);
      if (parent === undefined || parent.nodeKind !== "group") {
        break;
      }
      this.syncGroupPositionFromMembers(parent);
      parentId = parent.parentId;
    }
  }

  public resolveLocalPathSegments(pathNode: PathNode): ResolvedPathSegment[] {
    const resolvePt = (ref: PathEndpointRef): Point2D => {
      if (ref.kind === "static") {
        return { horizontal: ref.point.horizontal, vertical: ref.point.vertical };
      }
      return { horizontal: ref.point.horizontal, vertical: ref.point.vertical };
    };

    const segments: ResolvedPathSegment[] = [];
    let startPt: Point2D = { horizontal: 0, vertical: 0 };
    let currentPt: Point2D = { horizontal: 0, vertical: 0 };

    for (const step of pathNode.steps) {
      switch (step.kind) {
        case "start":
          startPt = resolvePt(step.target);
          currentPt = startPt;
          break;
        case "line": {
          const toPt = resolvePt(step.target);
          segments.push({ kind: "line", from: currentPt, to: toPt });
          currentPt = toPt;
          break;
        }
        case "curve": {
          const toPt = resolvePt(step.target);
          const c1 = resolvePt(step.c1);
          if (step.c2 !== undefined) {
            const c2 = resolvePt(step.c2);
            segments.push({
              kind: "cubic",
              from: currentPt,
              control1: c1,
              control2: c2,
              to: toPt,
            });
          } else {
            segments.push({
              kind: "quad",
              from: currentPt,
              control: c1,
              to: toPt,
            });
          }
          currentPt = toPt;
          break;
        }
        case "close":
          segments.push({ kind: "line", from: currentPt, to: startPt });
          currentPt = startPt;
          break;
      }
    }

    return segments;
  }

  public getOrRebuildPathLut(pathNode: PathNode): PathArcLengthLut {
    const existing = this.pathLuts.get(pathNode.id);
    if (existing !== undefined && !pathNode.lutDirty) {
      return existing;
    }
    const localSegments = this.resolveLocalPathSegments(pathNode);
    const worldPos = pathNode.position ?? { horizontal: 0, vertical: 0 };
    const worldSegments = transformPathSegments(localSegments, {
      position: worldPos,
      orientationDeg: pathNode.orientationDeg,
      scaleX: pathNode.scaleX,
      scaleY: pathNode.scaleY,
    });
    const lut = buildPathArcLengthLut(worldSegments);
    pathNode.cachedWorldArcLength = lut.arcLength;
    pathNode.lutDirty = false;
    this.pathLuts.set(pathNode.id, lut);
    return lut;
  }

  public getNodeLayout(node: VisualNode): NodeLayout {
    const visible = this.isNodeEffectivelyVisible(node);

    if (node.nodeKind === "shape") {
      const effectivePos = visible ? node.position : null;
      const layout = computeShapeLayout({
        dims: node.dims,
        position: effectivePos,
        anchor: node.anchor,
        orientationDeg: node.orientationDeg,
        borderColor: node.borderColor,
        borderWeight: node.borderWeight,
      });
      return {
        visible,
        bounds: layout.bounds,
        size: layout.size,
        center: layout.center,
        geometry: layout.geometry,
      };
    }

    if (node.nodeKind === "path") {
      const localSegments = this.resolveLocalPathSegments(node);
      const lut = this.getOrRebuildPathLut(node);
      if (!visible || node.position === null) {
        return {
          visible: false,
          bounds: null,
          size: { width: 0, height: 0 },
          center: null,
          localPathSegments: localSegments,
          pathArcLength: lut.arcLength,
        };
      }
      const pb = computePathBounds({
        segments: localSegments,
        transform: {
          position: node.position,
          orientationDeg: node.orientationDeg,
          scaleX: node.scaleX,
          scaleY: node.scaleY,
        },
        borderColor: node.borderColor,
        borderWeight: node.borderWeight,
        strokeRevealPercent: node.strokeRevealPercent,
      });
      const center =
        pb.bounds !== null
          ? {
              horizontal: cleanZero((pb.bounds.minX + pb.bounds.maxX) / 2),
              vertical: cleanZero((pb.bounds.minY + pb.bounds.maxY) / 2),
            }
          : null;
      return {
        visible: true,
        bounds: pb.bounds,
        size: pb.size,
        center,
        localPathSegments: localSegments,
        pathArcLength: lut.arcLength,
      };
    }

    // GroupNode
    if (!visible) {
      return {
        visible: false,
        bounds: null,
        size: { width: 0, height: 0 },
        center: null,
      };
    }
    const pad = computeStrokePadding(node.borderColor, node.borderWeight);
    const bounds = this.computeGroupMemberBounds(node, pad);
    if (bounds === null) {
      return {
        visible: false,
        bounds: null,
        size: { width: 0, height: 0 },
        center: null,
      };
    }
    return {
      visible: true,
      bounds,
      size: {
        width: cleanZero(bounds.maxX - bounds.minX),
        height: cleanZero(bounds.maxY - bounds.minY),
      },
      center: {
        horizontal: cleanZero((bounds.minX + bounds.maxX) / 2),
        vertical: cleanZero((bounds.minY + bounds.maxY) / 2),
      },
    };
  }

  public translateNode(node: VisualNode, dx: number, dy: number): void {
    if (node.position === null) {
      return;
    }
    node.position = {
      horizontal: cleanZero(node.position.horizontal + dx),
      vertical: cleanZero(node.position.vertical + dy),
    };
    node.translationAccum = {
      horizontal: cleanZero(node.translationAccum.horizontal + dx),
      vertical: cleanZero(node.translationAccum.vertical + dy),
    };
    if (node.nodeKind === "group") {
      for (const mId of node.memberIds) {
        const m = this.nodes.get(mId);
        if (m !== undefined) {
          this.translateNode(m, dx, dy);
        }
      }
    } else if (node.nodeKind === "path") {
      node.lutDirty = true;
    }
  }

  public rotateNodeAroundPivot(
    node: VisualNode,
    pivot: Point2D,
    deltaDeg: number,
    isDirectSelfRotate = false,
  ): void {
    if (node.nodeKind === "shape") {
      if (node.position === null) {
        return;
      }
      if (isDirectSelfRotate) {
        node.orientationDeg = cleanZero(node.orientationDeg + deltaDeg);
        return;
      }
      const oldLayout = computeShapeLayout({
        dims: node.dims,
        position: node.position,
        anchor: node.anchor,
        orientationDeg: node.orientationDeg,
        borderColor: node.borderColor,
        borderWeight: node.borderWeight,
      });
      if (oldLayout.center === null) return;
      const newCenter = rotatePointAround(oldLayout.center, pivot, deltaDeg);
      const newOrient = cleanZero(node.orientationDeg + deltaDeg);
      const tempLayout = computeShapeLayout({
        dims: node.dims,
        position: { horizontal: 0, vertical: 0 },
        anchor: node.anchor,
        orientationDeg: newOrient,
        borderColor: node.borderColor,
        borderWeight: node.borderWeight,
      });
      node.orientationDeg = newOrient;
      node.position = positionFromCenter(newCenter, tempLayout.size, node.anchor);
      return;
    }

    if (node.nodeKind === "path") {
      if (node.position === null) {
        return;
      }
      const updated = computePathTransformAroundPivot(
        {
          position: node.position,
          orientationDeg: node.orientationDeg,
          scaleX: node.scaleX,
          scaleY: node.scaleY,
        },
        pivot,
        { deltaDeg },
      );
      node.position = updated.position;
      node.orientationDeg = updated.orientationDeg;
      node.lutDirty = true;
      return;
    }

    // GroupNode
    node.orientationDeg = cleanZero(node.orientationDeg + deltaDeg);
    if (node.position === null) {
      return;
    }
    for (const mId of node.memberIds) {
      const m = this.nodes.get(mId);
      if (m !== undefined) {
        this.rotateNodeAroundPivot(m, pivot, deltaDeg, false);
      }
    }
    this.syncGroupPositionFromMembers(node);
    if (node.parentId !== null) {
      this.syncAncestorGroups(node);
    }
  }

  public scaleNodeAroundPivot(
    node: VisualNode,
    pivot: Point2D,
    groupOrientDeg: number,
    sx: number,
    sy: number,
    symMode: ResizeSymMode,
    line: number,
  ): void {
    if (node.position === null) {
      return;
    }

    if (node.nodeKind === "shape") {
      const oldLayout = computeShapeLayout({
        dims: node.dims,
        position: node.position,
        anchor: node.anchor,
        orientationDeg: node.orientationDeg,
        borderColor: node.borderColor,
        borderWeight: node.borderWeight,
      });
      if (oldLayout.center === null) return;

      const rel = {
        horizontal: oldLayout.center.horizontal - pivot.horizontal,
        vertical: oldLayout.center.vertical - pivot.vertical,
      };
      const localRel = rotatePoint(rel, -groupOrientDeg);
      const scaledLocal = {
        horizontal: localRel.horizontal * sx,
        vertical: localRel.vertical * sy,
      };
      const rotatedBack = rotatePoint(scaledLocal, groupOrientDeg);
      const newCenter: Point2D = {
        horizontal: cleanZero(pivot.horizontal + rotatedBack.horizontal),
        vertical: cleanZero(pivot.vertical + rotatedBack.vertical),
      };

      const effS = symMode === "height" ? sy : sx;
      switch (node.dims.kind) {
        case "square":
          node.dims = { kind: "square", length: node.dims.length * effS };
          break;
        case "circle":
          node.dims = { kind: "circle", radius: node.dims.radius * effS };
          break;
        case "rectangle":
          node.dims = {
            kind: "rectangle",
            width: node.dims.width * sx,
            height: node.dims.height * sy,
          };
          break;
        case "oval":
          node.dims = {
            kind: "oval",
            major: node.dims.major * sx,
            minor: node.dims.minor * sy,
          };
          break;
        case "triangle": {
          let cur = {
            hypotenuse: node.dims.hypotenuse,
            adjacent: node.dims.adjacent,
            opposite: node.dims.opposite,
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
                `Triangle '${node.id}' resize resulted in invalid side lengths.`,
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
                `Triangle '${node.id}' resize resulted in invalid side lengths.`,
              );
            }
            cur = r2;
          }
          node.dims = { kind: "triangle", ...cur };
          break;
        }
      }

      const newTempLayout = computeShapeLayout({
        dims: node.dims,
        position: { horizontal: 0, vertical: 0 },
        anchor: node.anchor,
        orientationDeg: node.orientationDeg,
        borderColor: node.borderColor,
        borderWeight: node.borderWeight,
      });
      node.position = positionFromCenter(newCenter, newTempLayout.size, node.anchor);
      return;
    }

    if (node.nodeKind === "path") {
      // Scale path position around pivot in groupOrientDeg frame, and scale local axes
      const rel = {
        horizontal: node.position.horizontal - pivot.horizontal,
        vertical: node.position.vertical - pivot.vertical,
      };
      const localRel = rotatePoint(rel, -groupOrientDeg);
      const scaledLocal = {
        horizontal: localRel.horizontal * sx,
        vertical: localRel.vertical * sy,
      };
      const rotatedBack = rotatePoint(scaledLocal, groupOrientDeg);
      node.position = {
        horizontal: cleanZero(pivot.horizontal + rotatedBack.horizontal),
        vertical: cleanZero(pivot.vertical + rotatedBack.vertical),
      };
      node.scaleX *= sx;
      node.scaleY *= sy;
      node.lutDirty = true;
      return;
    }

    // GroupNode
    for (const mId of node.memberIds) {
      const m = this.nodes.get(mId);
      if (m !== undefined) {
        this.scaleNodeAroundPivot(
          m,
          pivot,
          groupOrientDeg,
          sx,
          sy,
          symMode,
          line,
        );
      }
    }
    this.syncGroupPositionFromMembers(node);
    if (node.parentId !== null) {
      this.syncAncestorGroups(node);
    }
  }

  public measureNodeContentSpanAtScale(
    node: VisualNode,
    axis: "width" | "height",
    scale: number,
  ): number | null {
    if (node.nodeKind === "path") {
      if (node.position === null) return null;
      const segs = this.resolveLocalPathSegments(node);
      const pb = computePathBounds({
        segments: segs,
        transform: {
          position: node.position,
          orientationDeg: node.orientationDeg,
          scaleX: axis === "width" ? node.scaleX * scale : node.scaleX,
          scaleY: axis === "height" ? node.scaleY * scale : node.scaleY,
        },
        borderColor: null,
        borderWeight: 0,
        strokeRevealPercent: node.strokeRevealPercent,
      });
      return axis === "width" ? pb.size.width : pb.size.height;
    }

    if (node.nodeKind === "group") {
      const layout = this.getNodeLayout(node);
      if (!layout.visible || layout.bounds === null) return null;
      const pivot = { horizontal: 0, vertical: 0 };
      const sx = axis === "width" ? scale : 1;
      const sy = axis === "height" ? scale : 1;
      const symMode: ResizeSymMode = axis === "width" ? "width" : "height";
      const boxes: Array<BoundingBox2D | null> = [];
      for (const mId of node.memberIds) {
        const m = this.nodes.get(mId);
        if (m !== undefined) {
          boxes.push(
            this.measureScaledMemberBounds(
              m,
              pivot,
              node.orientationDeg,
              sx,
              sy,
              symMode,
            ),
          );
        }
      }
      const combined = unionBounds(boxes, 0);
      if (combined === null) return null;
      return axis === "width"
        ? combined.maxX - combined.minX
        : combined.maxY - combined.minY;
    }

    return null;
  }

  public measureGroupContentBoxAtTwoAxisScale(
    group: GroupNode,
    sx: number,
    sy: number,
    symMode: ResizeSymMode = "both",
  ): { width: number; height: number } | null {
    const pivot = { horizontal: 0, vertical: 0 };
    const boxes: Array<BoundingBox2D | null> = [];
    for (const mId of group.memberIds) {
      const m = this.nodes.get(mId);
      if (m !== undefined) {
        boxes.push(
          this.measureScaledMemberBounds(
            m,
            pivot,
            group.orientationDeg,
            sx,
            sy,
            symMode,
          ),
        );
      }
    }
    const combined = unionBounds(boxes, 0);
    if (combined === null) return null;
    return {
      width: combined.maxX - combined.minX,
      height: combined.maxY - combined.minY,
    };
  }

  private measureScaledMemberBounds(
    node: VisualNode,
    pivot: Point2D,
    groupOrientDeg: number,
    sx: number,
    sy: number,
    symMode: ResizeSymMode,
  ): BoundingBox2D | null {
    if (node.position === null) return null;

    if (node.nodeKind === "shape") {
      const layout = computeShapeLayout({
        dims: node.dims,
        position: node.position,
        anchor: node.anchor,
        orientationDeg: node.orientationDeg,
        borderColor: node.borderColor,
        borderWeight: node.borderWeight,
      });
      if (layout.center === null) return null;
      const rel = {
        horizontal: layout.center.horizontal - pivot.horizontal,
        vertical: layout.center.vertical - pivot.vertical,
      };
      const localRel = rotatePoint(rel, -groupOrientDeg);
      const scaledCenterRel = rotatePoint(
        { horizontal: localRel.horizontal * sx, vertical: localRel.vertical * sy },
        groupOrientDeg,
      );
      const newCenter: Point2D = {
        horizontal: pivot.horizontal + scaledCenterRel.horizontal,
        vertical: pivot.vertical + scaledCenterRel.vertical,
      };

      const symScale = symMode === "height" ? sy : sx;
      let scaledDims: ShapeDimensions;
      switch (node.dims.kind) {
        case "square":
          scaledDims = { kind: "square", length: node.dims.length * symScale };
          break;
        case "circle":
          scaledDims = { kind: "circle", radius: node.dims.radius * symScale };
          break;
        case "rectangle":
          scaledDims = {
            kind: "rectangle",
            width: node.dims.width * sx,
            height: node.dims.height * sy,
          };
          break;
        case "oval":
          scaledDims = {
            kind: "oval",
            major: node.dims.major * sx,
            minor: node.dims.minor * sy,
          };
          break;
        case "triangle": {
          let cur = {
            hypotenuse: node.dims.hypotenuse,
            adjacent: node.dims.adjacent,
            opposite: node.dims.opposite,
          };
          if (sx !== 1) {
            const r1 = resizeTriangleLocalAxis(
              cur.hypotenuse,
              cur.adjacent,
              cur.opposite,
              "width",
              sx,
            );
            if (!r1) return null;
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
            if (!r2) return null;
            cur = r2;
          }
          scaledDims = { kind: "triangle", ...cur };
          break;
        }
      }

      const temp = computeShapeLayout({
        dims: scaledDims,
        position: { horizontal: 0, vertical: 0 },
        anchor: "center",
        orientationDeg: node.orientationDeg,
        borderColor: node.borderColor,
        borderWeight: node.borderWeight,
      });
      const finalLayout = computeShapeLayout({
        dims: scaledDims,
        position: positionFromCenter(newCenter, temp.size, "center"),
        anchor: "center",
        orientationDeg: node.orientationDeg,
        borderColor: node.borderColor,
        borderWeight: node.borderWeight,
      });
      return finalLayout.bounds;
    }

    if (node.nodeKind === "path") {
      const rel = {
        horizontal: node.position.horizontal - pivot.horizontal,
        vertical: node.position.vertical - pivot.vertical,
      };
      const localRel = rotatePoint(rel, -groupOrientDeg);
      const scaledRel = rotatePoint(
        { horizontal: localRel.horizontal * sx, vertical: localRel.vertical * sy },
        groupOrientDeg,
      );
      const segs = this.resolveLocalPathSegments(node);
      return computePathBounds({
        segments: segs,
        transform: {
          position: {
            horizontal: pivot.horizontal + scaledRel.horizontal,
            vertical: pivot.vertical + scaledRel.vertical,
          },
          orientationDeg: node.orientationDeg,
          scaleX: node.scaleX * sx,
          scaleY: node.scaleY * sy,
        },
        borderColor: node.borderColor,
        borderWeight: node.borderWeight,
        strokeRevealPercent: node.strokeRevealPercent,
      }).bounds;
    }

    const boxes: Array<BoundingBox2D | null> = [];
    for (const mId of node.memberIds) {
      const m = this.nodes.get(mId);
      if (m !== undefined) {
        boxes.push(
          this.measureScaledMemberBounds(
            m,
            pivot,
            groupOrientDeg,
            sx,
            sy,
            symMode,
          ),
        );
      }
    }
    const pad = computeStrokePadding(node.borderColor, node.borderWeight);
    return unionBounds(boxes, pad);
  }

  public buildNodeSnapshots(): SceneNodeSnapshot[] {
    const snapshots: SceneNodeSnapshot[] = [];
    let zIndex = 0;

    const visit = (id: string): void => {
      const node = this.nodes.get(id);
      if (node === undefined) return;
      const layout = this.getNodeLayout(node);
      const curZ = zIndex++;

      const base: SceneNodeSnapshot = {
        id: node.id,
        kind: node.nodeKind === "shape" ? node.shapeKind : node.nodeKind,
        visible: layout.visible,
        position:
          node.position !== null
            ? { horizontal: node.position.horizontal, vertical: node.position.vertical }
            : null,
        orientationDeg: node.orientationDeg,
        size: layout.size,
        anchor: node.anchor,
        zIndex: curZ,
        parentId: node.parentId,
        backgroundColor:
          node.nodeKind === "path" && !node.closed ? null : node.backgroundColor,
        borderColor: node.borderColor,
        borderWeight: node.borderWeight,
        borderStyle: node.borderStyle,
        text: node.text,
        textColor: node.textColor,
        textWeight: node.textWeight,
        textFormat: node.textFormat,
        bounds: layout.bounds,
      };

      if (node.nodeKind === "shape" && layout.geometry !== undefined) {
        base.geometry = layout.geometry;
      } else if (node.nodeKind === "group") {
        base.members = [...node.memberIds];
      } else if (node.nodeKind === "path") {
        base.pathData = {
          closed: node.closed,
          strokeRevealPercent: node.strokeRevealPercent,
          arcLength: layout.pathArcLength ?? 0,
          scaleX: node.scaleX,
          scaleY: node.scaleY,
          segments: layout.localPathSegments ?? [],
        };
      }

      snapshots.push(base);

      if (node.nodeKind === "group") {
        for (const mId of node.memberIds) {
          visit(mId);
        }
      }
    };

    for (const id of this.topLevelOrder) {
      visit(id);
    }

    return snapshots;
  }
}

export function copyShapeCenter(
  node: ShapeNode,
): Point2D | null {
  if (node.position === null) return null;
  const layout = computeShapeLayout({
    dims: node.dims,
    position: node.position,
    anchor: node.anchor,
    orientationDeg: node.orientationDeg,
    borderColor: node.borderColor,
    borderWeight: node.borderWeight,
  });
  return layout.center;
}

export { centerFromPosition, positionFromCenter };
