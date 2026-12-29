export {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  parseCompassIndicator,
  compassToFactors,
  resolveCanvasCompass,
  resolveBoxCompass,
  rotatePoint,
  rotatePointAround,
} from "./compass.js";
export type { CompassFactors } from "./compass.js";

export {
  isValidTriangleSides,
  computeStrokePadding,
  computeLocalTriangleVertices,
  computeLocalShapeBounds,
  positionFromCenter,
  centerFromPosition,
  computeShapeLayout,
  resizeTriangleLocalAxis,
  solveUniformScaleFactor,
  solveMonotonicAxisScale,
  solveAxisScaleForShape,
  solveTwoAxisScaleForShape,
  unionBounds,
} from "./shapes.js";
export type {
  ShapeDimensions,
  ShapeLayoutResult,
  LocalShapeBoundsResult,
} from "./shapes.js";

export {
  BEZIER_LUT_SUBDIVISIONS,
  transformPathPoint,
  transformPathSegment,
  transformPathSegments,
  evaluateSegmentPoint,
  evaluateSegmentDerivative,
  evaluateSegmentBounds,
  computePathBounds,
  buildPathArcLengthLut,
  computePathTransformAroundPivot,
} from "./bezier.js";
export type {
  PathTransform,
  PathSample,
  PathArcLengthLut,
} from "./bezier.js";

export { parseColor, interpolateColor } from "./color.js";
export type { RgbaColor } from "./color.js";

export { evaluateEasing } from "./easing.js";
