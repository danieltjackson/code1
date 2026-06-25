/**
 * BlazePose / MediaPipe Pose 33-landmark topology.
 *
 * The on-device pose estimators (MediaPipe Pose, TensorFlow.js BlazePose) emit
 * landmarks in exactly this order, so the engine indexes directly into the array.
 * See https://developers.google.com/mediapipe/solutions/vision/pose_landmarker
 */
export const Landmark33 = {
  Nose: 0,
  LeftEyeInner: 1,
  LeftEye: 2,
  LeftEyeOuter: 3,
  RightEyeInner: 4,
  RightEye: 5,
  RightEyeOuter: 6,
  LeftEar: 7,
  RightEar: 8,
  MouthLeft: 9,
  MouthRight: 10,
  LeftShoulder: 11,
  RightShoulder: 12,
  LeftElbow: 13,
  RightElbow: 14,
  LeftWrist: 15,
  RightWrist: 16,
  LeftPinky: 17,
  RightPinky: 18,
  LeftIndex: 19,
  RightIndex: 20,
  LeftThumb: 21,
  RightThumb: 22,
  LeftHip: 23,
  RightHip: 24,
  LeftKnee: 25,
  RightKnee: 26,
  LeftAnkle: 27,
  RightAnkle: 28,
  LeftHeel: 29,
  RightHeel: 30,
  LeftFootIndex: 31,
  RightFootIndex: 32,
} as const;

/** Numeric index of a BlazePose landmark (companion type to the const above). */
export type Landmark33 = (typeof Landmark33)[keyof typeof Landmark33];

export const LANDMARK_COUNT = 33;

/** Confidence below this is treated as an unreliable/missing landmark. */
export const MIN_VISIBILITY = 0.3;
