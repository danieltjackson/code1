import type { Subject, MetricSeries, JointId } from '../types.ts';
import type { SegmentId } from '../types.ts';
import { ID_CHAINS, SEGMENT_DEFINITIONS } from '../model/segments.ts';
import { segmentParams } from '../model/anthropometry.ts';
import { cross2, segmentAngleDeg, type Vec2 } from '../math/vector.ts';
import { derivative, unwrapDeg } from '../math/signal.ts';
import { makeSeries } from './series.ts';
import type { Track, JointKinematics } from './kinematics.ts';

const GRAVITY = 9.81; // m/s^2, acts along -Y in the world frame.
const DEG2RAD = Math.PI / 180;

/** Joint at the proximal end of each segment, used to label kinetic outputs. */
const SEGMENT_PROXIMAL_JOINT: Partial<Record<SegmentId, JointId>> = {
  footLeft: 'ankleLeft', footRight: 'ankleRight',
  shankLeft: 'kneeLeft', shankRight: 'kneeRight',
  thighLeft: 'hipLeft', thighRight: 'hipRight',
  forearmLeft: 'elbowLeft', forearmRight: 'elbowRight',
  upperArmLeft: 'shoulderLeft', upperArmRight: 'shoulderRight',
  // hand -> wrist is intentionally omitted (wrist kinetics are not reported).
};

const segDefById = new Map(SEGMENT_DEFINITIONS.map((s) => [s.id, s]));

/** Kinetic outputs for a single joint. */
export interface JointKinetics {
  moment: MetricSeries;
  reactionForce: MetricSeries;
  power: MetricSeries;
}

const mean = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/**
 * Estimate net joint moments, reaction forces and powers via 2D Newton-Euler
 * inverse dynamics over open kinematic chains.
 *
 * Each chain is solved from its free distal end (foot/hand during swing, where
 * the external load is ~0) toward the proximal joints. This avoids needing a
 * force plate, but means stance-phase kinetics (when the distal end is loaded by
 * the ground) are not valid — a deliberate limitation of markerless 2D analysis,
 * surfaced to the user as estimates.
 *
 * @param tracks filtered metric world-frame landmark trajectories
 * @param time   sample timestamps (s)
 * @param subject subject mass/gender drive segment inertia
 * @param jointKin per-joint kinematics, used for joint power (M·ω)
 */
export function computeKinetics(
  tracks: Track[],
  time: number[],
  subject: Subject,
  jointKin: Map<JointId, JointKinematics>,
): Map<JointId, JointKinetics> {
  const n = time.length;
  const out = new Map<JointId, JointKinetics>();
  const g: Vec2 = { x: 0, y: -GRAVITY };

  for (const chain of ID_CHAINS) {
    // Force/moment transmitted onto the current segment at its DISTAL end.
    // The most-distal segment starts with a free end: zero force and moment.
    let distalForce: Vec2[] = Array.from({ length: n }, () => ({ x: 0, y: 0 }));
    let distalMoment: number[] = new Array<number>(n).fill(0);

    for (const segId of chain) {
      const def = segDefById.get(segId);
      if (!def) continue;
      const params = segmentParams(def.kind, subject.gender);
      const m = params.massFraction * subject.massKg;

      const pTrack = tracks[def.proximal];
      const dTrack = tracks[def.distal];

      // Per-frame geometry.
      const px = pTrack.x, py = pTrack.y, dx = dTrack.x, dy = dTrack.y;
      const lengths = new Array<number>(n);
      const rcx = new Array<number>(n);
      const rcy = new Array<number>(n);
      const thetaDeg = new Array<number>(n);
      for (let i = 0; i < n; i++) {
        const p: Vec2 = { x: px[i], y: py[i] };
        const d: Vec2 = { x: dx[i], y: dy[i] };
        lengths[i] = Math.hypot(d.x - p.x, d.y - p.y);
        rcx[i] = p.x + params.comFromProximal * (d.x - p.x);
        rcy[i] = p.y + params.comFromProximal * (d.y - p.y);
        thetaDeg[i] = segmentAngleDeg(p, d);
      }

      const L = mean(lengths);
      const I = m * Math.pow(params.gyrationRatio * L, 2);

      // CoM linear acceleration.
      const acx = derivative(derivative(rcx, time), time);
      const acy = derivative(derivative(rcy, time), time);
      // Segment angular acceleration (rad/s^2).
      const thetaRad = unwrapDeg(thetaDeg).map((d2) => d2 * DEG2RAD);
      const alpha = derivative(derivative(thetaRad, time), time);

      const moment = new Array<number>(n);
      const reaction = new Array<number>(n);
      const nextDistalForce: Vec2[] = new Array(n);
      const nextDistalMoment = new Array<number>(n);

      for (let i = 0; i < n; i++) {
        const ac: Vec2 = { x: acx[i], y: acy[i] };
        const Fd = distalForce[i];
        const Md = distalMoment[i];

        // Newton: m*ac = m*g + Fp + Fd  =>  Fp = m*ac - m*g - Fd
        const Fp: Vec2 = { x: m * ac.x - m * g.x - Fd.x, y: m * ac.y - m * g.y - Fd.y };

        // Euler about CoM: I*alpha = Mp + Md + (rp x Fp) + (rd x Fd)
        const rp: Vec2 = { x: px[i] - rcx[i], y: py[i] - rcy[i] };
        const rd: Vec2 = { x: dx[i] - rcx[i], y: dy[i] - rcy[i] };
        const Mp = I * alpha[i] - Md - cross2(rp, Fp) - cross2(rd, Fd);

        moment[i] = Mp;
        reaction[i] = Math.hypot(Fp.x, Fp.y);
        // Reaction onto the next (proximal) segment at the shared joint.
        nextDistalForce[i] = { x: -Fp.x, y: -Fp.y };
        nextDistalMoment[i] = -Mp;
      }

      const jointId = SEGMENT_PROXIMAL_JOINT[segId];
      if (jointId) {
        const kin = jointKin.get(jointId);
        const power = new Array<number>(n).fill(0);
        if (kin) {
          for (let i = 0; i < n; i++) {
            power[i] = moment[i] * kin.angularVelocity.values[i] * DEG2RAD; // M(N·m) · ω(rad/s)
          }
        }
        out.set(jointId, {
          moment: makeSeries(`${labelFor(jointId)} net moment`, 'N·m', time, moment),
          reactionForce: makeSeries(`${labelFor(jointId)} reaction force`, 'N', time, reaction),
          power: makeSeries(`${labelFor(jointId)} power`, 'W', time, power),
        });
      }

      distalForce = nextDistalForce;
      distalMoment = nextDistalMoment;
    }
  }
  return out;
}

function labelFor(j: JointId): string {
  return j
    .replace('Left', ' (L)')
    .replace('Right', ' (R)')
    .replace(/^./, (c) => c.toUpperCase());
}
