import type { PoseFrame, Subject, MetricSeries, GlobalReport } from '../types.ts';
import type { JointDefinition } from '../model/joints.ts';
import { Landmark33 } from '../model/landmarks.ts';
import { SEGMENT_DEFINITIONS } from '../model/segments.ts';
import { segmentParams } from '../model/anthropometry.ts';
import { jointAngleDeg, type Vec2 } from '../math/vector.ts';
import { butterworthFiltFilt, derivative } from '../math/signal.ts';
import { makeSeries, gapFill, isReliable } from './series.ts';

/** Filtered metric world-frame trajectory for one landmark (Y up, metres). */
export interface Track {
  x: number[];
  y: number[];
  /** Number of frames in which this landmark was originally reliable. */
  validCount: number;
}

/** Default kinematic low-pass cutoff (Hz). 6 Hz suits most human movement. */
export const DEFAULT_CUTOFF_HZ = 6;

/**
 * Convert raw pose frames into filtered metric world-frame tracks per landmark.
 * Image Y (down-positive) is flipped to world Y (up-positive); coordinates are
 * scaled to metres, gaps from low-visibility frames are filled, and each
 * coordinate is zero-lag low-pass filtered.
 */
export function buildTracks(
  frames: PoseFrame[],
  metricScale: number,
  fs: number,
  cutoffHz: number = DEFAULT_CUTOFF_HZ,
): Track[] {
  const n = frames.length;
  const scale = metricScale > 0 ? metricScale : 1;
  const landmarkCount = frames[0]?.landmarks.length ?? 0;
  const tracks: Track[] = [];

  for (let li = 0; li < landmarkCount; li++) {
    const rawX = new Array<number>(n);
    const rawY = new Array<number>(n);
    const reliable = new Array<boolean>(n);
    for (let f = 0; f < n; f++) {
      const lm = frames[f].landmarks[li];
      rawX[f] = (lm?.x ?? 0) * scale;
      rawY[f] = -(lm?.y ?? 0) * scale; // flip to Y-up world frame
      reliable[f] = isReliable(lm);
    }
    const fx = gapFill(rawX, reliable);
    const fy = gapFill(rawY, reliable);
    tracks.push({
      x: butterworthFiltFilt(fx.filled, cutoffHz, fs),
      y: butterworthFiltFilt(fy.filled, cutoffHz, fs),
      validCount: fx.validCount,
    });
  }
  return tracks;
}

const at = (t: Track, i: number): Vec2 => ({ x: t.x[i], y: t.y[i] });

/** Kinematic series (angle/velocity/acceleration) plus reliability for a joint. */
export interface JointKinematics {
  angle: MetricSeries;
  angularVelocity: MetricSeries;
  angularAcceleration: MetricSeries;
  validCount: number;
}

/** Compute angle, angular velocity and angular acceleration for one joint. */
export function computeJointKinematics(
  def: JointDefinition,
  tracks: Track[],
  time: number[],
): JointKinematics {
  const n = time.length;
  const angle = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    const interior = jointAngleDeg(at(tracks[def.proximal], i), at(tracks[def.vertex], i), at(tracks[def.distal], i));
    angle[i] = def.reportFlexion ? 180 - interior : interior;
  }
  const angVel = derivative(angle, time);
  const angAcc = derivative(angVel, time);
  const validCount = Math.min(
    tracks[def.proximal].validCount,
    tracks[def.vertex].validCount,
    tracks[def.distal].validCount,
  );
  return {
    angle: makeSeries(`${def.label} angle`, 'deg', time, angle),
    angularVelocity: makeSeries(`${def.label} angular velocity`, 'deg/s', time, angVel),
    angularAcceleration: makeSeries(`${def.label} angular acceleration`, 'deg/s²', time, angAcc),
    validCount,
  };
}

const mid = (a: Vec2, b: Vec2): Vec2 => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/**
 * Whole-body centre of mass per frame, as a mass-weighted sum of segment CoMs.
 * Includes the limb segments plus a trunk (mid-shoulder to mid-hip) and a head
 * approximated at the nose. Normalised by the total mass fraction actually used,
 * so the estimate degrades gracefully if a segment is unavailable.
 */
export function computeCoM(tracks: Track[], time: number[], subject: Subject): GlobalReport {
  const n = time.length;
  const comX = new Array<number>(n);
  const comY = new Array<number>(n);

  for (let i = 0; i < n; i++) {
    let sx = 0, sy = 0, sw = 0;

    for (const seg of SEGMENT_DEFINITIONS) {
      const p = at(tracks[seg.proximal], i);
      const d = at(tracks[seg.distal], i);
      const params = segmentParams(seg.kind, subject.gender);
      const cx = p.x + params.comFromProximal * (d.x - p.x);
      const cy = p.y + params.comFromProximal * (d.y - p.y);
      sx += params.massFraction * cx;
      sy += params.massFraction * cy;
      sw += params.massFraction;
    }

    // Trunk: mid-shoulder (proximal) to mid-hip (distal).
    const shoulder = mid(at(tracks[Landmark33.LeftShoulder], i), at(tracks[Landmark33.RightShoulder], i));
    const hip = mid(at(tracks[Landmark33.LeftHip], i), at(tracks[Landmark33.RightHip], i));
    const trunk = segmentParams('trunk', subject.gender);
    sx += trunk.massFraction * (shoulder.x + trunk.comFromProximal * (hip.x - shoulder.x));
    sy += trunk.massFraction * (shoulder.y + trunk.comFromProximal * (hip.y - shoulder.y));
    sw += trunk.massFraction;

    // Head approximated at the nose.
    const nose = at(tracks[Landmark33.Nose], i);
    const head = segmentParams('head', subject.gender);
    sx += head.massFraction * nose.x;
    sy += head.massFraction * nose.y;
    sw += head.massFraction;

    comX[i] = sw > 0 ? sx / sw : 0;
    comY[i] = sw > 0 ? sy / sw : 0;
  }

  const vx = derivative(comX, time);
  const vy = derivative(comY, time);
  const speed = vx.map((v, i) => Math.hypot(v, vy[i]));
  const ax = derivative(vx, time);
  const ay = derivative(vy, time);
  const accel = ax.map((a, i) => Math.hypot(a, ay[i]));

  return {
    comHeight: makeSeries('Centre-of-mass height', 'm', time, comY),
    comSpeed: makeSeries('Centre-of-mass speed', 'm/s', time, speed),
    comAcceleration: makeSeries('Centre-of-mass acceleration', 'm/s²', time, accel),
  };
}
