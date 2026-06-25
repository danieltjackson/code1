import type { Landmark, PoseFrame } from '../src/core/types.ts';
import { Landmark33, LANDMARK_COUNT } from '../src/core/model/landmarks.ts';

const lm = (x: number, y: number, visibility = 1, z = 0): Landmark => ({ x, y, z, visibility });

/**
 * Build a full 33-landmark standing pose (normalised image coords, Y down) with
 * the left & right knees flexed by `kneeFlexDeg`. The shank is rotated about the
 * knee so the reported flexion angle equals `kneeFlexDeg` analytically.
 */
export function makeStandingPose(kneeFlexDeg: number): Landmark[] {
  const out: Landmark[] = new Array(LANDMARK_COUNT);
  for (let i = 0; i < LANDMARK_COUNT; i++) out[i] = lm(0.5, 0.5);

  const phi = (kneeFlexDeg * Math.PI) / 180;
  const thigh = 0.2;
  const shank = 0.2;

  // Head / face (only the nose is used downstream).
  out[Landmark33.Nose] = lm(0.5, 0.18);
  out[Landmark33.LeftEye] = lm(0.49, 0.17);
  out[Landmark33.RightEye] = lm(0.51, 0.17);
  out[Landmark33.LeftEar] = lm(0.48, 0.18);
  out[Landmark33.RightEar] = lm(0.52, 0.18);

  // Shoulders & hips.
  out[Landmark33.LeftShoulder] = lm(0.45, 0.25);
  out[Landmark33.RightShoulder] = lm(0.55, 0.25);
  out[Landmark33.LeftHip] = lm(0.46, 0.5);
  out[Landmark33.RightHip] = lm(0.54, 0.5);

  // Arms (slightly bent, hanging).
  out[Landmark33.LeftElbow] = lm(0.43, 0.38);
  out[Landmark33.RightElbow] = lm(0.57, 0.38);
  out[Landmark33.LeftWrist] = lm(0.42, 0.5);
  out[Landmark33.RightWrist] = lm(0.58, 0.5);
  out[Landmark33.LeftIndex] = lm(0.41, 0.54);
  out[Landmark33.RightIndex] = lm(0.59, 0.54);

  // Knees directly below hips (thigh vertical).
  const lKnee = { x: 0.46, y: 0.5 + thigh };
  const rKnee = { x: 0.54, y: 0.5 + thigh };
  out[Landmark33.LeftKnee] = lm(lKnee.x, lKnee.y);
  out[Landmark33.RightKnee] = lm(rKnee.x, rKnee.y);

  // Ankles: rotate the extended shank vector (0, +shank) about the knee by phi.
  const ax = -shank * Math.sin(phi);
  const ay = shank * Math.cos(phi);
  const lAnkle = { x: lKnee.x + ax, y: lKnee.y + ay };
  const rAnkle = { x: rKnee.x + ax, y: rKnee.y + ay };
  out[Landmark33.LeftAnkle] = lm(lAnkle.x, lAnkle.y);
  out[Landmark33.RightAnkle] = lm(rAnkle.x, rAnkle.y);

  // Feet pointing forward (+x) from the ankles.
  out[Landmark33.LeftHeel] = lm(lAnkle.x - 0.03, lAnkle.y);
  out[Landmark33.RightHeel] = lm(rAnkle.x - 0.03, rAnkle.y);
  out[Landmark33.LeftFootIndex] = lm(lAnkle.x + 0.05, lAnkle.y);
  out[Landmark33.RightFootIndex] = lm(rAnkle.x + 0.05, rAnkle.y);

  return out;
}

/** A clip of `n` frames sweeping knee flexion linearly from `from` to `to` deg. */
export function makeKneeFlexionClip(from: number, to: number, n: number, fps: number): PoseFrame[] {
  const frames: PoseFrame[] = [];
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0;
    const flex = from + t * (to - from);
    frames.push({ timestamp: i / fps, landmarks: makeStandingPose(flex) });
  }
  return frames;
}
