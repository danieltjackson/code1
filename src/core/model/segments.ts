import type { SegmentId } from '../types.ts';
import { Landmark33 } from './landmarks.ts';

/** A rigid body segment defined by its proximal and distal landmark endpoints. */
export interface SegmentDefinition {
  id: SegmentId;
  label: string;
  /** Anthropometric "type" used to look up inertial parameters (left/right share). */
  kind: SegmentKind;
  proximal: Landmark33;
  distal: Landmark33;
  /** Distal joint id for inverse-dynamics chains (the free end of an open chain). */
}

export type SegmentKind =
  | 'head' | 'trunk' | 'upperArm' | 'forearm' | 'hand'
  | 'thigh' | 'shank' | 'foot';

export const SEGMENT_DEFINITIONS: SegmentDefinition[] = [
  { id: 'thighLeft', label: 'Thigh (L)', kind: 'thigh', proximal: Landmark33.LeftHip, distal: Landmark33.LeftKnee },
  { id: 'thighRight', label: 'Thigh (R)', kind: 'thigh', proximal: Landmark33.RightHip, distal: Landmark33.RightKnee },
  { id: 'shankLeft', label: 'Shank (L)', kind: 'shank', proximal: Landmark33.LeftKnee, distal: Landmark33.LeftAnkle },
  { id: 'shankRight', label: 'Shank (R)', kind: 'shank', proximal: Landmark33.RightKnee, distal: Landmark33.RightAnkle },
  { id: 'footLeft', label: 'Foot (L)', kind: 'foot', proximal: Landmark33.LeftAnkle, distal: Landmark33.LeftFootIndex },
  { id: 'footRight', label: 'Foot (R)', kind: 'foot', proximal: Landmark33.RightAnkle, distal: Landmark33.RightFootIndex },
  { id: 'upperArmLeft', label: 'Upper arm (L)', kind: 'upperArm', proximal: Landmark33.LeftShoulder, distal: Landmark33.LeftElbow },
  { id: 'upperArmRight', label: 'Upper arm (R)', kind: 'upperArm', proximal: Landmark33.RightShoulder, distal: Landmark33.RightElbow },
  { id: 'forearmLeft', label: 'Forearm (L)', kind: 'forearm', proximal: Landmark33.LeftElbow, distal: Landmark33.LeftWrist },
  { id: 'forearmRight', label: 'Forearm (R)', kind: 'forearm', proximal: Landmark33.RightElbow, distal: Landmark33.RightWrist },
  { id: 'handLeft', label: 'Hand (L)', kind: 'hand', proximal: Landmark33.LeftWrist, distal: Landmark33.LeftIndex },
  { id: 'handRight', label: 'Hand (R)', kind: 'hand', proximal: Landmark33.RightWrist, distal: Landmark33.RightIndex },
];

/**
 * Open kinematic chains used for inverse dynamics, ordered distal -> proximal.
 * Each chain starts at a free distal segment (foot/hand) where the external load
 * is ~zero (during swing), so net joint kinetics can be estimated without a force
 * plate. The joint between consecutive segments is the proximal joint of the
 * distal segment.
 */
export const ID_CHAINS: SegmentId[][] = [
  ['footLeft', 'shankLeft', 'thighLeft'],
  ['footRight', 'shankRight', 'thighRight'],
  ['handLeft', 'forearmLeft', 'upperArmLeft'],
  ['handRight', 'forearmRight', 'upperArmRight'],
];
