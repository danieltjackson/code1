import type {
  PoseFrame, Subject, AnalysisReport, JointReport, JointId, AnalysisQuality,
} from '../types.ts';
import { JOINT_DEFINITIONS } from '../model/joints.ts';
import { MIN_VISIBILITY } from '../model/landmarks.ts';
import { inferSampleRate } from '../math/signal.ts';
import { estimateMetricScale } from './scale.ts';
import { buildTracks, computeJointKinematics, computeCoM, type JointKinematics, DEFAULT_CUTOFF_HZ } from './kinematics.ts';
import { computeKinetics } from './kinetics.ts';

export interface AnalyzeOptions {
  /** Low-pass cutoff for kinematics, Hz. Default 6 Hz. */
  cutoffHz?: number;
  /** Minimum frames required before kinetics are attempted. Default 5. */
  minFramesForKinetics?: number;
}

/** Mean visibility across every landmark of every frame. */
function meanVisibility(frames: PoseFrame[]): number {
  let sum = 0, count = 0;
  for (const f of frames) {
    for (const lm of f.landmarks) { sum += lm.visibility; count++; }
  }
  return count ? sum / count : 0;
}

/**
 * Run the full biomechanics pipeline on a clip of pose frames.
 *
 * Pipeline: estimate metric scale -> build filtered metric tracks -> per-joint
 * kinematics (angle, angular velocity, angular acceleration) -> whole-body CoM
 * -> inverse-dynamics kinetics (when enough frames and a mass are available) ->
 * assemble a report with quality metadata and warnings.
 *
 * Works for a single still image (one frame): kinematic angles are reported and
 * velocity/acceleration/kinetics are zero or omitted.
 */
export function analyze(
  frames: PoseFrame[],
  subject: Subject,
  options: AnalyzeOptions = {},
): AnalysisReport {
  if (frames.length === 0) {
    throw new Error('analyze() requires at least one pose frame.');
  }
  const sorted = frames.slice().sort((a, b) => a.timestamp - b.timestamp);
  const time = sorted.map((f) => f.timestamp);
  const fs = inferSampleRate(time);
  const cutoffHz = options.cutoffHz ?? DEFAULT_CUTOFF_HZ;
  const minFramesForKinetics = options.minFramesForKinetics ?? 5;
  const warnings: string[] = [];

  const metricScale = estimateMetricScale(sorted, subject);
  if (metricScale <= 0) {
    warnings.push('Could not establish a metric scale from height; spatial outputs are in normalised units.');
  }

  const tracks = buildTracks(sorted, metricScale, fs, cutoffHz);

  // Per-joint kinematics.
  const jointKin = new Map<JointId, JointKinematics>();
  const joints: JointReport[] = [];
  for (const def of JOINT_DEFINITIONS) {
    const kin = computeJointKinematics(def, tracks, time);
    jointKin.set(def.id, kin);
    if (kin.validCount < Math.max(1, Math.ceil(frames.length * 0.5))) {
      warnings.push(`${def.label}: low landmark visibility (${kin.validCount}/${frames.length} frames reliable).`);
    }
    joints.push({
      joint: def.id,
      label: def.label,
      angle: kin.angle,
      angularVelocity: kin.angularVelocity,
      angularAcceleration: kin.angularAcceleration,
    });
  }

  // Whole-body centre of mass.
  const global = computeCoM(tracks, time, subject);

  // Kinetics (inverse dynamics) when feasible.
  let kineticsComputed = false;
  if (subject.massKg > 0 && metricScale > 0 && frames.length >= minFramesForKinetics && fs > 0) {
    const kinetics = computeKinetics(tracks, time, subject, jointKin);
    for (const jr of joints) {
      const k = kinetics.get(jr.joint);
      if (k) {
        jr.moment = k.moment;
        jr.reactionForce = k.reactionForce;
        jr.power = k.power;
      }
    }
    kineticsComputed = kinetics.size > 0;
  } else if (subject.massKg <= 0) {
    warnings.push('No body mass provided; kinetics (forces, moments, power) were not computed.');
  } else if (frames.length < minFramesForKinetics) {
    warnings.push(`Too few frames (${frames.length}) for kinetics; need at least ${minFramesForKinetics}.`);
  }

  const quality: AnalysisQuality = {
    frameCount: frames.length,
    sampleRateHz: fs,
    meanVisibility: meanVisibility(sorted),
    metricScale,
    kineticsComputed,
    warnings,
  };
  if (quality.meanVisibility < MIN_VISIBILITY) {
    warnings.push('Overall landmark confidence is low; results may be unreliable.');
  }

  return {
    subject,
    quality,
    joints,
    global,
    generatedAt: new Date().toISOString(),
  };
}
