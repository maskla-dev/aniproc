export const CANVAS_WIDTH = 640;
export const CANVAS_HEIGHT = 360;

export function isValidTriangleSides(
  hypotenuse: number,
  adjacent: number,
  opposite: number,
): boolean {
  return (
    Number.isFinite(hypotenuse) &&
    Number.isFinite(adjacent) &&
    Number.isFinite(opposite) &&
    hypotenuse > 0 &&
    adjacent > 0 &&
    opposite > 0 &&
    hypotenuse < adjacent + opposite &&
    adjacent < hypotenuse + opposite &&
    opposite < hypotenuse + adjacent
  );
}
