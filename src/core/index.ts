/**
 * Public surface of the biomechanics analysis engine.
 *
 * Pure TypeScript with no React Native dependencies, so it can be imported by
 * the mobile app and exercised directly under Node for testing.
 */
export * from './types.ts';
export { analyze, type AnalyzeOptions } from './pipeline/analyzer.ts';
export { summariseReport, summariseJoint, type JointSummary, type MetricSummary } from './report.ts';
export { Landmark33, LANDMARK_COUNT, MIN_VISIBILITY } from './model/landmarks.ts';
export { JOINT_DEFINITIONS } from './model/joints.ts';
export { SEGMENT_DEFINITIONS } from './model/segments.ts';
export { DEFAULT_CUTOFF_HZ } from './pipeline/kinematics.ts';
