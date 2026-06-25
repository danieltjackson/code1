import type { AnalysisReport, JointReport, MetricSeries, Granularity } from './types.ts';

/** A single metric reduced to display-ready summary numbers. */
export interface MetricSummary {
  label: string;
  unit: string;
  min: number;
  max: number;
  mean: number;
  range: number;
  peakRate: number;
  /** Unit of the peak rate, e.g. "deg/s" for an angle measured in "deg". */
  peakRateUnit: string;
}

/** A joint flattened into rows for a results table. */
export interface JointSummary {
  joint: string;
  label: string;
  metrics: MetricSummary[];
}

const RATE_UNIT: Record<string, string> = {
  deg: 'deg/s',
  'deg/s': 'deg/s²',
  m: 'm/s',
  'm/s': 'm/s²',
  'N·m': 'N·m/s',
  N: 'N/s',
  W: 'W/s',
};

const round = (x: number, dp = 2): number => {
  const f = Math.pow(10, dp);
  return Math.round(x * f) / f;
};

function summariseMetric(s: MetricSeries): MetricSummary {
  return {
    label: s.label,
    unit: s.unit,
    min: round(s.stats.min),
    max: round(s.stats.max),
    mean: round(s.stats.mean),
    range: round(s.stats.range),
    peakRate: round(s.stats.peakAbsRate),
    peakRateUnit: RATE_UNIT[s.unit] ?? `${s.unit}/s`,
  };
}

/**
 * Choose which metrics to show for a joint at a given granularity.
 *
 * - `summary`  : angle + angular velocity (+ moment when present) — the headline
 *   numbers most users want, in a tidy compact form.
 * - `detailed` : every available metric, including angular acceleration, joint
 *   reaction force and power.
 */
export function summariseJoint(joint: JointReport, granularity: Granularity): JointSummary {
  const metrics: MetricSummary[] = [summariseMetric(joint.angle), summariseMetric(joint.angularVelocity)];
  if (granularity === 'detailed') {
    metrics.push(summariseMetric(joint.angularAcceleration));
  }
  if (joint.moment) metrics.push(summariseMetric(joint.moment));
  if (granularity === 'detailed') {
    if (joint.reactionForce) metrics.push(summariseMetric(joint.reactionForce));
    if (joint.power) metrics.push(summariseMetric(joint.power));
  }
  return { joint: joint.joint, label: joint.label, metrics };
}

/** Flatten a full report into table-ready joint + global summaries. */
export function summariseReport(report: AnalysisReport, granularity: Granularity): {
  joints: JointSummary[];
  global: MetricSummary[];
} {
  return {
    joints: report.joints.map((j) => summariseJoint(j, granularity)),
    global: [
      summariseMetric(report.global.comSpeed),
      summariseMetric(report.global.comHeight),
      ...(granularity === 'detailed' ? [summariseMetric(report.global.comAcceleration)] : []),
    ],
  };
}
