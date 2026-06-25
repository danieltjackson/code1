/**
 * Engine test suite. Run with:
 *   node --experimental-strip-types core-tests/run.ts
 * (wired to `npm test`).
 *
 * Each case checks engine output against an analytic expectation so the
 * biomechanics maths is verified, not just exercised.
 */
import { test, assert, assertClose, summary } from './harness.ts';
import { makeStandingPose, makeKneeFlexionClip } from './fixtures.ts';

import { jointAngleDeg, segmentAngleDeg } from '../src/core/math/vector.ts';
import { computeStats, mean, std } from '../src/core/math/statistics.ts';
import { derivative, butterworthFiltFilt, unwrapDeg, inferSampleRate } from '../src/core/math/signal.ts';
import { estimateMetricScale } from '../src/core/pipeline/scale.ts';
import { computeKinetics } from '../src/core/pipeline/kinetics.ts';
import type { Track } from '../src/core/pipeline/kinematics.ts';
import { LANDMARK_COUNT, Landmark33 } from '../src/core/model/landmarks.ts';
import { analyze } from '../src/core/pipeline/analyzer.ts';
import { summariseReport } from '../src/core/report.ts';
import type { JointId } from '../src/core/types.ts';

console.log('\nBiomechanics engine tests\n');

// ---------------------------------------------------------------- geometry
test('jointAngleDeg: right angle is 90°', () => {
  assertClose(jointAngleDeg({ x: 1, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 1 }), 90, 1e-9);
});
test('jointAngleDeg: straight limb is 180°', () => {
  assertClose(jointAngleDeg({ x: 1, y: 0 }, { x: 0, y: 0 }, { x: -1, y: 0 }), 180, 1e-9);
});
test('jointAngleDeg: folded limb is 0°', () => {
  assertClose(jointAngleDeg({ x: 1, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 }), 0, 1e-9);
});
test('segmentAngleDeg: axis orientations', () => {
  assertClose(segmentAngleDeg({ x: 0, y: 0 }, { x: 1, y: 0 }), 0, 1e-9);
  assertClose(segmentAngleDeg({ x: 0, y: 0 }, { x: 0, y: 1 }), 90, 1e-9);
  assertClose(segmentAngleDeg({ x: 0, y: 0 }, { x: -1, y: 0 }), 180, 1e-9);
});

// -------------------------------------------------------------- statistics
test('mean / std on 1..5', () => {
  const xs = [1, 2, 3, 4, 5];
  assertClose(mean(xs), 3, 1e-12);
  assertClose(std(xs), Math.sqrt(2), 1e-12);
});
test('computeStats reports min/max/range/peakRate/times', () => {
  const time = [0, 1, 2, 3, 4];
  const s = computeStats(time, [1, 2, 3, 4, 5]);
  assertClose(s.min, 1, 1e-12);
  assertClose(s.max, 5, 1e-12);
  assertClose(s.range, 4, 1e-12);
  assertClose(s.netChange, 4, 1e-12);
  assertClose(s.peakAbsRate, 1, 1e-12, 'unit slope per unit time');
  assert(s.timeOfMax === 4 && s.timeOfMin === 0, 'time of extrema');
});

// ----------------------------------------------------------- differentiation
test('derivative is exact for a linear signal', () => {
  const time = Array.from({ length: 11 }, (_, i) => i * 0.1);
  const v = time.map((t) => 2 * t + 1);
  for (const d of derivative(v, time)) assertClose(d, 2, 1e-9);
});
test('unwrapDeg removes ±180° wraps', () => {
  const u = unwrapDeg([170, -170, -150]);
  assertClose(u[1], 190, 1e-9);
  assertClose(u[2], 210, 1e-9);
});
test('inferSampleRate from timestamps', () => {
  assertClose(inferSampleRate([0, 0.1, 0.2, 0.3]), 10, 1e-9);
});

// -------------------------------------------------------------- filtering
test('Butterworth filtfilt leaves a constant unchanged', () => {
  const x = new Array(40).fill(5);
  const y = butterworthFiltFilt(x, 6, 30);
  for (const v of y) assertClose(v, 5, 1e-6);
});
test('Butterworth filtfilt is zero-lag on a slow ramp', () => {
  const fs = 60;
  const x = Array.from({ length: 120 }, (_, i) => i / fs); // 0..~2s ramp
  const y = butterworthFiltFilt(x, 6, fs);
  // Interior samples should match the input (no phase shift, slope preserved).
  for (let i = 20; i < 100; i++) assertClose(y[i], x[i], 1e-2, `sample ${i}`);
});
test('Butterworth attenuates high-frequency noise', () => {
  const fs = 100;
  const x = Array.from({ length: 200 }, (_, i) => (i % 2 === 0 ? 1 : -1)); // Nyquist-ish noise
  const y = butterworthFiltFilt(x, 5, fs);
  const power = mean(y.map((v) => v * v));
  assert(power < 0.2, `expected strong attenuation, residual power ${power}`);
});

// --------------------------------------------------------------- scaling
test('estimateMetricScale recovers metres-per-unit from height', () => {
  const frames = [{ timestamp: 0, landmarks: makeStandingPose(0) }];
  const scale = estimateMetricScale(frames, { massKg: 70, heightM: 1.8, gender: 'male' });
  // Thigh is 0.20 normalised units = 0.245*1.8 = 0.441 m -> ~2.205 m/unit.
  assertClose(scale, 2.2, 0.2, 'metric scale');
});

// ----------------------------------------------- inverse dynamics (static)
test('inverse dynamics: static ankle moment equals gravitational moment', () => {
  const n = 11;
  const time = Array.from({ length: n }, (_, i) => i * 0.1);
  const zero = (): Track => ({ x: new Array(n).fill(0), y: new Array(n).fill(0), validCount: n });
  const tracks: Track[] = Array.from({ length: LANDMARK_COUNT }, zero);
  // Left foot held horizontal: ankle at (0,1), toe at (0.2,1).
  tracks[Landmark33.LeftAnkle] = { x: new Array(n).fill(0), y: new Array(n).fill(1), validCount: n };
  tracks[Landmark33.LeftFootIndex] = { x: new Array(n).fill(0.2), y: new Array(n).fill(1), validCount: n };

  const subject = { massKg: 70, heightM: 1.8, gender: 'unspecified' as const };
  const k = computeKinetics(tracks, time, subject, new Map());
  const ankle = k.get('ankleLeft');
  assert(!!ankle, 'ankle kinetics present');
  // foot mass fraction (neutral) 0.0145 -> m = 1.015 kg; CoM at 0.5*L; L = 0.2 m.
  const expected = 0.0145 * 70 * 9.81 * 0.5 * 0.2;
  for (const m of ankle!.moment.values) assertClose(m, expected, 1e-3, 'ankle moment');
});

// ----------------------------------------------------- full pipeline
test('analyze: knee flexion ROM and peak velocity', () => {
  const fps = 30;
  const clip = makeKneeFlexionClip(0, 60, 31, fps); // 0->60° over 1 s
  const report = analyze(clip, { massKg: 70, heightM: 1.8, gender: 'male' });

  const knee = report.joints.find((j) => j.joint === ('kneeLeft' satisfies JointId));
  assert(!!knee, 'knee report present');
  assertClose(knee!.angle.stats.range, 60, 5, 'knee ROM');
  assertClose(knee!.angle.stats.min, 0, 5, 'knee min angle');
  // 60° over 1 s -> mean ~60°/s; peak at least that order.
  assert(knee!.angle.stats.peakAbsRate > 40, `peak knee velocity ${knee!.angle.stats.peakAbsRate}`);
  assert(report.quality.frameCount === 31, 'frame count');
  assert(report.quality.kineticsComputed, 'kinetics computed for a metric clip');
  assert(!!knee!.moment, 'knee moment present');
});

test('analyze: single still image yields static angles and no kinetics', () => {
  const report = analyze([{ timestamp: 0, landmarks: makeStandingPose(30) }], { massKg: 70, heightM: 1.8, gender: 'female' });
  const knee = report.joints.find((j) => j.joint === 'kneeLeft')!;
  assertClose(knee.angle.stats.mean, 30, 2, 'static knee angle');
  assertClose(knee.angularVelocity.stats.max, 0, 1e-9, 'no velocity from one frame');
  assert(!report.quality.kineticsComputed, 'no kinetics from a single frame');
});

test('summariseReport produces summary vs detailed granularity', () => {
  const clip = makeKneeFlexionClip(10, 70, 31, 30);
  const report = analyze(clip, { massKg: 80, heightM: 1.75, gender: 'male' });
  const compact = summariseReport(report, 'summary');
  const detailed = summariseReport(report, 'detailed');
  assert(compact.joints.length === detailed.joints.length, 'same joints');
  const kneeCompact = compact.joints.find((j) => j.joint === 'kneeLeft')!;
  const kneeDetailed = detailed.joints.find((j) => j.joint === 'kneeLeft')!;
  assert(kneeDetailed.metrics.length > kneeCompact.metrics.length, 'detailed exposes more metrics');
});

test('analyze: rejects empty input', () => {
  let threw = false;
  try { analyze([], { massKg: 70, heightM: 1.8, gender: 'male' }); } catch { threw = true; }
  assert(threw, 'empty clip should throw');
});

summary();
