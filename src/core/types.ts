/**
 * Core type definitions for the biomechanics analysis engine.
 *
 * The engine is intentionally framework-agnostic (no React Native imports) so it
 * can be unit-tested in plain Node and reused on any platform.
 */

/** A single 3D landmark as produced by a pose estimator (e.g. BlazePose). */
export interface Landmark {
  /** Horizontal position. Normalised [0,1] from the estimator, or metres after scaling. */
  x: number;
  /** Vertical position. Normalised [0,1] from the estimator, or metres after scaling.
   *  NOTE: image coordinates grow downward; the engine flips to a +Y-up world frame. */
  y: number;
  /** Depth, relative to the hips. Same units as x/y. May be 0 for pure 2D estimators. */
  z: number;
  /** Estimator confidence in [0,1]. Landmarks below a threshold are treated as missing. */
  visibility: number;
}

/** One estimated pose at a point in time. Index order follows {@link Landmark33}. */
export interface PoseFrame {
  /** Seconds from the start of the analysed clip. */
  timestamp: number;
  /** 33 landmarks (BlazePose ordering). A single still image is a clip with one frame. */
  landmarks: Landmark[];
}

export type Gender = 'male' | 'female' | 'unspecified';

/** Details about the person in the clip, used to scale and to estimate kinetics. */
export interface Subject {
  /** Body mass in kilograms. Required for kinetics. */
  massKg: number;
  /** Standing height in metres. Used to convert normalised pose units to metres. */
  heightM: number;
  /** Age in years. Informational; can refine anthropometric tables in future. */
  ageYears?: number;
  gender: Gender;
  /** Optional measured segment lengths (metres) to override height-based estimates. */
  measuredSegmentLengthsM?: Partial<Record<SegmentId, number>>;
  /** Free-form notes, e.g. the activity being performed ("sprint", "squat"). */
  notes?: string;
}

/** Identifiers for the rigid body segments modelled by the engine. */
export type SegmentId =
  | 'head'
  | 'trunk'
  | 'upperArmLeft'
  | 'upperArmRight'
  | 'forearmLeft'
  | 'forearmRight'
  | 'handLeft'
  | 'handRight'
  | 'thighLeft'
  | 'thighRight'
  | 'shankLeft'
  | 'shankRight'
  | 'footLeft'
  | 'footRight';

/** Identifiers for the anatomical joints the engine reports. */
export type JointId =
  | 'elbowLeft'
  | 'elbowRight'
  | 'shoulderLeft'
  | 'shoulderRight'
  | 'hipLeft'
  | 'hipRight'
  | 'kneeLeft'
  | 'kneeRight'
  | 'ankleLeft'
  | 'ankleRight'
  | 'trunkFlexion'
  | 'neck';

/** Descriptive statistics computed over a single metric's time series. */
export interface SeriesStats {
  min: number;
  max: number;
  mean: number;
  /** Population standard deviation. */
  std: number;
  /** max - min. For an angle this is the range of motion. */
  range: number;
  /** Value of the final sample minus the first sample (net excursion). */
  netChange: number;
  /** Largest absolute first derivative (peak rate of change) over the series. */
  peakAbsRate: number;
  /** Timestamp (s) at which the maximum value occurs. */
  timeOfMax: number;
  /** Timestamp (s) at which the minimum value occurs. */
  timeOfMin: number;
}

/** A named, time-stamped scalar series plus its descriptive statistics. */
export interface MetricSeries {
  /** Human-readable metric name, e.g. "Knee (L) flexion angle". */
  label: string;
  /** Physical unit, e.g. "deg", "deg/s", "N·m", "m/s". */
  unit: string;
  /** Sample timestamps in seconds (shared length with {@link values}). */
  time: number[];
  /** Sample values. */
  values: number[];
  stats: SeriesStats;
}

/** All kinematic + kinetic metrics grouped under one joint. */
export interface JointReport {
  joint: JointId;
  label: string;
  /** Angle (deg), angular velocity (deg/s), angular acceleration (deg/s^2). */
  angle: MetricSeries;
  angularVelocity: MetricSeries;
  angularAcceleration: MetricSeries;
  /** Estimated net joint moment (N·m). Present only when kinetics could be computed. */
  moment?: MetricSeries;
  /** Estimated net joint reaction force magnitude (N). */
  reactionForce?: MetricSeries;
  /** Estimated joint power (W) = moment x angular velocity. */
  power?: MetricSeries;
}

/** Whole-body / global metrics not tied to a single joint. */
export interface GlobalReport {
  /** Whole-body centre-of-mass speed (m/s). */
  comSpeed: MetricSeries;
  /** Whole-body centre-of-mass vertical position (m). */
  comHeight: MetricSeries;
  /** Whole-body centre-of-mass acceleration magnitude (m/s^2). */
  comAcceleration: MetricSeries;
}

/** Quality / provenance information so consumers can judge reliability. */
export interface AnalysisQuality {
  frameCount: number;
  /** Mean sampling rate in Hz derived from frame timestamps. */
  sampleRateHz: number;
  /** Mean landmark visibility across all frames in [0,1]. */
  meanVisibility: number;
  /** Metres-per-normalised-unit scale factor derived from subject height. */
  metricScale: number;
  /** True when kinetics were computed (requires subject mass and enough frames). */
  kineticsComputed: boolean;
  /** Non-fatal notes, e.g. "low visibility on right ankle". */
  warnings: string[];
}

/** Complete result returned by {@link analyze}. */
export interface AnalysisReport {
  subject: Subject;
  quality: AnalysisQuality;
  joints: JointReport[];
  global: GlobalReport;
  generatedAt: string;
}

/** How much detail the UI should surface. */
export type Granularity = 'summary' | 'detailed';
