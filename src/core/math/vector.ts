/** Minimal 2D/3D vector helpers used throughout the engine. */

export interface Vec2 {
  x: number;
  y: number;
}
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export const sub2 = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, y: a.y - b.y });
export const add2 = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x + b.x, y: a.y + b.y });
export const scale2 = (a: Vec2, s: number): Vec2 => ({ x: a.x * s, y: a.y * s });
export const dot2 = (a: Vec2, b: Vec2): number => a.x * b.x + a.y * b.y;
export const cross2 = (a: Vec2, b: Vec2): number => a.x * b.y - a.y * b.x;
export const mag2 = (a: Vec2): number => Math.hypot(a.x, a.y);
export const dist2 = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Interior angle at vertex `b` formed by points a-b-c, in degrees [0,180].
 * Uses atan2 of the cross/dot for numerical robustness near 0 and 180 degrees.
 */
export function jointAngleDeg(a: Vec2, b: Vec2, c: Vec2): number {
  const u = sub2(a, b);
  const v = sub2(c, b);
  const ang = Math.atan2(Math.abs(cross2(u, v)), dot2(u, v));
  return (ang * 180) / Math.PI;
}

/**
 * Absolute orientation of the segment from `from` to `to`, in degrees, measured
 * counter-clockwise from the +X axis in (-180,180]. Used for segment angles in
 * inverse dynamics where the sign of rotation matters.
 */
export function segmentAngleDeg(from: Vec2, to: Vec2): number {
  const d = sub2(to, from);
  return (Math.atan2(d.y, d.x) * 180) / Math.PI;
}

/** Convert image-frame landmark coords (Y grows down) to a world frame (Y up). */
export const toWorld2 = (x: number, y: number): Vec2 => ({ x, y: -y });
