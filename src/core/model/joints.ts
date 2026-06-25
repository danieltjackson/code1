import type { JointId } from '../types.ts';
import { Landmark33 } from './landmarks.ts';

/**
 * Definition of an anatomical joint as a triple of landmarks (proximal, vertex,
 * distal). The reported joint angle is the interior angle at the vertex.
 */
export interface JointDefinition {
  id: JointId;
  label: string;
  proximal: Landmark33;
  vertex: Landmark33;
  distal: Landmark33;
  /** When true, the engine reports flexion (180 - interior) instead of the raw
   *  interior angle, so an anatomically neutral joint reads ~0 degrees. */
  reportFlexion: boolean;
}

export const JOINT_DEFINITIONS: JointDefinition[] = [
  { id: 'elbowLeft', label: 'Elbow (L)', proximal: Landmark33.LeftShoulder, vertex: Landmark33.LeftElbow, distal: Landmark33.LeftWrist, reportFlexion: true },
  { id: 'elbowRight', label: 'Elbow (R)', proximal: Landmark33.RightShoulder, vertex: Landmark33.RightElbow, distal: Landmark33.RightWrist, reportFlexion: true },
  { id: 'shoulderLeft', label: 'Shoulder (L)', proximal: Landmark33.LeftHip, vertex: Landmark33.LeftShoulder, distal: Landmark33.LeftElbow, reportFlexion: false },
  { id: 'shoulderRight', label: 'Shoulder (R)', proximal: Landmark33.RightHip, vertex: Landmark33.RightShoulder, distal: Landmark33.RightElbow, reportFlexion: false },
  { id: 'hipLeft', label: 'Hip (L)', proximal: Landmark33.LeftShoulder, vertex: Landmark33.LeftHip, distal: Landmark33.LeftKnee, reportFlexion: false },
  { id: 'hipRight', label: 'Hip (R)', proximal: Landmark33.RightShoulder, vertex: Landmark33.RightHip, distal: Landmark33.RightKnee, reportFlexion: false },
  { id: 'kneeLeft', label: 'Knee (L)', proximal: Landmark33.LeftHip, vertex: Landmark33.LeftKnee, distal: Landmark33.LeftAnkle, reportFlexion: true },
  { id: 'kneeRight', label: 'Knee (R)', proximal: Landmark33.RightHip, vertex: Landmark33.RightKnee, distal: Landmark33.RightAnkle, reportFlexion: true },
  { id: 'ankleLeft', label: 'Ankle (L)', proximal: Landmark33.LeftKnee, vertex: Landmark33.LeftAnkle, distal: Landmark33.LeftFootIndex, reportFlexion: true },
  { id: 'ankleRight', label: 'Ankle (R)', proximal: Landmark33.RightKnee, vertex: Landmark33.RightAnkle, distal: Landmark33.RightFootIndex, reportFlexion: true },
];
