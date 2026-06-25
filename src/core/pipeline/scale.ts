import type { PoseFrame, Subject } from '../types.ts';
import { Landmark33, MIN_VISIBILITY } from '../model/landmarks.ts';
import { dist2 } from '../math/vector.ts';

/** A landmark pair whose length is a known fraction of standing height. */
interface ScaleRef {
  a: Landmark33;
  b: Landmark33;
  /** Expected metric length = fraction * subject height. */
  fractionOfStature: number;
}

// Winter (2009) segment-length proportions, used to recover a metric scale from
// many segments at once (robust to any single mis-detected joint).
const SCALE_REFS: ScaleRef[] = [
  { a: Landmark33.LeftHip, b: Landmark33.LeftKnee, fractionOfStature: 0.245 },
  { a: Landmark33.RightHip, b: Landmark33.RightKnee, fractionOfStature: 0.245 },
  { a: Landmark33.LeftKnee, b: Landmark33.LeftAnkle, fractionOfStature: 0.246 },
  { a: Landmark33.RightKnee, b: Landmark33.RightAnkle, fractionOfStature: 0.246 },
  { a: Landmark33.LeftShoulder, b: Landmark33.LeftHip, fractionOfStature: 0.288 },
  { a: Landmark33.RightShoulder, b: Landmark33.RightHip, fractionOfStature: 0.288 },
  { a: Landmark33.LeftShoulder, b: Landmark33.LeftElbow, fractionOfStature: 0.186 },
  { a: Landmark33.RightShoulder, b: Landmark33.RightElbow, fractionOfStature: 0.186 },
  { a: Landmark33.LeftElbow, b: Landmark33.LeftWrist, fractionOfStature: 0.146 },
  { a: Landmark33.RightElbow, b: Landmark33.RightWrist, fractionOfStature: 0.146 },
];

const median = (xs: number[]): number => {
  if (xs.length === 0) return 0;
  const s = xs.slice().sort((p, q) => p - q);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

/**
 * Estimate metres-per-normalised-unit from the subject's height.
 *
 * For every reference segment in every frame we compute the ratio of expected
 * metric length to observed normalised length, then take the median across all
 * observations. The median is insensitive to outliers from occluded joints.
 * Returns 0 when nothing reliable was measured (caller falls back to normalised).
 */
export function estimateMetricScale(frames: PoseFrame[], subject: Subject): number {
  const ratios: number[] = [];
  for (const frame of frames) {
    for (const ref of SCALE_REFS) {
      const a = frame.landmarks[ref.a];
      const b = frame.landmarks[ref.b];
      if (!a || !b) continue;
      if (a.visibility < MIN_VISIBILITY || b.visibility < MIN_VISIBILITY) continue;
      const norm = dist2(a, b);
      if (norm < 1e-6) continue;
      ratios.push((ref.fractionOfStature * subject.heightM) / norm);
    }
  }
  return median(ratios);
}
