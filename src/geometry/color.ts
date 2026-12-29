export interface RgbaColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

const HEX_3_RE = /^#([0-9a-fA-F]{3})$/;
const HEX_6_RE = /^#([0-9a-fA-F]{6})$/;
const HEX_8_RE = /^#([0-9a-fA-F]{8})$/;
const RGB_RE = /^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i;
const RGBA_RE =
  /^rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+(?:\.\d+)?|\.\d+)\s*\)$/i;

function isValidByteInt(raw: string | undefined): number | null {
  if (raw === undefined) return null;
  const val = Number.parseInt(raw, 10);
  if (!Number.isInteger(val) || val < 0 || val > 255) {
    return null;
  }
  return val;
}

/**
 * Strictly validates `#RGB`, `#RRGGBB`, `#RRGGBBAA`, `rgb(r, g, b)`, and `rgba(r, g, b, a)`.
 * Returns `null` for any malformed or out-of-range color string.
 */
export function parseColor(input: string): RgbaColor | null {
  const trimmed = input.trim();

  const m3 = HEX_3_RE.exec(trimmed);
  if (m3 !== null && m3[1] !== undefined) {
    const hex = m3[1];
    const r = Number.parseInt(hex.charAt(0) + hex.charAt(0), 16);
    const g = Number.parseInt(hex.charAt(1) + hex.charAt(1), 16);
    const b = Number.parseInt(hex.charAt(2) + hex.charAt(2), 16);
    return { r, g, b, a: 1 };
  }

  const m6 = HEX_6_RE.exec(trimmed);
  if (m6 !== null && m6[1] !== undefined) {
    const hex = m6[1];
    const r = Number.parseInt(hex.slice(0, 2), 16);
    const g = Number.parseInt(hex.slice(2, 4), 16);
    const b = Number.parseInt(hex.slice(4, 6), 16);
    return { r, g, b, a: 1 };
  }

  const m8 = HEX_8_RE.exec(trimmed);
  if (m8 !== null && m8[1] !== undefined) {
    const hex = m8[1];
    const r = Number.parseInt(hex.slice(0, 2), 16);
    const g = Number.parseInt(hex.slice(2, 4), 16);
    const b = Number.parseInt(hex.slice(4, 6), 16);
    const a = Number.parseInt(hex.slice(6, 8), 16) / 255;
    return { r, g, b, a };
  }

  const mRgb = RGB_RE.exec(trimmed);
  if (mRgb !== null) {
    const r = isValidByteInt(mRgb[1]);
    const g = isValidByteInt(mRgb[2]);
    const b = isValidByteInt(mRgb[3]);
    if (r === null || g === null || b === null) {
      return null;
    }
    return { r, g, b, a: 1 };
  }

  const mRgba = RGBA_RE.exec(trimmed);
  if (mRgba !== null) {
    const r = isValidByteInt(mRgba[1]);
    const g = isValidByteInt(mRgba[2]);
    const b = isValidByteInt(mRgba[3]);
    const aRaw = mRgba[4];
    if (r === null || g === null || b === null || aRaw === undefined) {
      return null;
    }
    const a = Number.parseFloat(aRaw);
    if (!Number.isFinite(a) || a < 0 || a > 1) {
      return null;
    }
    return { r, g, b, a };
  }

  return null;
}

/**
 * Linearly interpolates two `RgbaColor` values at `t ∈ [0, 1]` and formats `"rgba(r, g, b, a)"`.
 */
export function interpolateColor(
  from: RgbaColor,
  to: RgbaColor,
  t: number,
): string {
  const u = !Number.isFinite(t)
    ? t === Infinity
      ? 1
      : 0
    : Math.min(1, Math.max(0, t));

  const r = Math.min(255, Math.max(0, Math.round(from.r + (to.r - from.r) * u)));
  const g = Math.min(255, Math.max(0, Math.round(from.g + (to.g - from.g) * u)));
  const b = Math.min(255, Math.max(0, Math.round(from.b + (to.b - from.b) * u)));
  const rawA = Math.min(1, Math.max(0, from.a + (to.a - from.a) * u));
  const a = Number(rawA.toFixed(6));
  const cleanA = Object.is(a, -0) ? 0 : a;

  return `rgba(${r}, ${g}, ${b}, ${cleanA})`;
}
