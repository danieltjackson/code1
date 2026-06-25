import type { Landmark, PoseFrame } from '../core/types.ts';
import { Landmark33, LANDMARK_COUNT } from '../core/model/landmarks.ts';
import type { MediaItem, TrimWindow } from './store.ts';

/**
 * Abstraction over a pose estimator. The engine only needs a sequence of
 * {@link PoseFrame}s, so the concrete estimator can be swapped freely.
 *
 * On-device production implementation (outline):
 *   - Add `@tensorflow/tfjs`, `@tensorflow/tfjs-react-native` and
 *     `@tensorflow-models/pose-detection` (BlazePose).
 *   - For a video, decode frames with `expo-video-thumbnails` (or a native frame
 *     grabber) at the desired sample rate within the trim window.
 *   - For each decoded frame, run `detector.estimatePoses(imageTensor)` and map
 *     the 33 BlazePose keypoints into {@link Landmark} (x,y normalised, z, score).
 *   - Live camera capture can instead use a `react-native-vision-camera` frame
 *     processor for real-time landmarks.
 * The mock below produces anatomically plausible motion so the full pipeline and
 * UI are exercisable without the native ML stack installed.
 */
export interface PoseEstimator {
  /** Estimate pose frames for a clip, sampling within the (optional) trim window. */
  estimateClip(
    media: MediaItem,
    window: TrimWindow | undefined,
    opts?: { targetFps?: number; onProgress?: (fraction: number) => void },
  ): Promise<PoseFrame[]>;
}

const lm = (x: number, y: number, visibility = 0.95, z = 0): Landmark => ({ x, y, z, visibility });

/**
 * Build a full 33-landmark pose for a "squat-like" motion parameterised by a
 * single phase in [0,1] driving hip/knee flexion plus a counter-swinging arm.
 * Coordinates are normalised image space (Y down), matching real estimators.
 */
function buildPose(phase: number): Landmark[] {
  const out: Landmark[] = new Array(LANDMARK_COUNT);
  for (let i = 0; i < LANDMARK_COUNT; i++) out[i] = lm(0.5, 0.5, 0.9);

  // Squat depth oscillates; hip drops and knees/hips flex together.
  const depth = 0.5 - 0.5 * Math.cos(2 * Math.PI * phase); // 0..1..0
  const kneeFlex = (10 + 80 * depth) * (Math.PI / 180);
  const hipDrop = 0.12 * depth;
  const armSwing = 0.06 * Math.sin(2 * Math.PI * phase);

  const thigh = 0.18;
  const shank = 0.2;

  // Head & shoulders descend with the squat.
  out[Landmark33.Nose] = lm(0.5, 0.18 + hipDrop);
  out[Landmark33.LeftEye] = lm(0.49, 0.17 + hipDrop);
  out[Landmark33.RightEye] = lm(0.51, 0.17 + hipDrop);
  out[Landmark33.LeftEar] = lm(0.48, 0.18 + hipDrop);
  out[Landmark33.RightEar] = lm(0.52, 0.18 + hipDrop);

  out[Landmark33.LeftShoulder] = lm(0.45, 0.25 + hipDrop);
  out[Landmark33.RightShoulder] = lm(0.55, 0.25 + hipDrop);

  const hipY = 0.5 + hipDrop;
  out[Landmark33.LeftHip] = lm(0.46, hipY);
  out[Landmark33.RightHip] = lm(0.54, hipY);

  // Arms swing forward/back to add upper-body kinematics.
  out[Landmark33.LeftElbow] = lm(0.43 + armSwing, 0.38 + hipDrop);
  out[Landmark33.RightElbow] = lm(0.57 - armSwing, 0.38 + hipDrop);
  out[Landmark33.LeftWrist] = lm(0.42 + 1.6 * armSwing, 0.5 + hipDrop);
  out[Landmark33.RightWrist] = lm(0.58 - 1.6 * armSwing, 0.5 + hipDrop);
  out[Landmark33.LeftIndex] = lm(0.41 + 1.6 * armSwing, 0.54 + hipDrop);
  out[Landmark33.RightIndex] = lm(0.59 - 1.6 * armSwing, 0.54 + hipDrop);

  // Knees: hip flexes forward, knee tracks over the foot.
  const lKnee = { x: 0.46 - 0.04 * depth, y: hipY + thigh * Math.cos(kneeFlex * 0.5) };
  const rKnee = { x: 0.54 + 0.04 * depth, y: hipY + thigh * Math.cos(kneeFlex * 0.5) };
  out[Landmark33.LeftKnee] = lm(lKnee.x, lKnee.y);
  out[Landmark33.RightKnee] = lm(rKnee.x, rKnee.y);

  // Ankles fixed on the ground; shank angles to meet them.
  const lAnkle = { x: 0.46, y: hipY + thigh + shank - hipDrop };
  const rAnkle = { x: 0.54, y: hipY + thigh + shank - hipDrop };
  out[Landmark33.LeftAnkle] = lm(lAnkle.x, lAnkle.y);
  out[Landmark33.RightAnkle] = lm(rAnkle.x, rAnkle.y);

  out[Landmark33.LeftHeel] = lm(lAnkle.x - 0.03, lAnkle.y + 0.01);
  out[Landmark33.RightHeel] = lm(rAnkle.x - 0.03, rAnkle.y + 0.01);
  out[Landmark33.LeftFootIndex] = lm(lAnkle.x + 0.06, lAnkle.y + 0.01);
  out[Landmark33.RightFootIndex] = lm(rAnkle.x + 0.06, rAnkle.y + 0.01);

  return out;
}

/** Demo estimator producing synthetic but plausible motion for the full pipeline. */
export class MockPoseEstimator implements PoseEstimator {
  async estimateClip(
    media: MediaItem,
    window: TrimWindow | undefined,
    opts: { targetFps?: number; onProgress?: (fraction: number) => void } = {},
  ): Promise<PoseFrame[]> {
    const fps = opts.targetFps ?? 30;

    if (media.type === 'image') {
      opts.onProgress?.(1);
      return [{ timestamp: 0, landmarks: buildPose(0.5) }];
    }

    const startMs = window?.startMs ?? 0;
    const endMs = window?.endMs ?? media.durationMs ?? 2000;
    const durationS = Math.max(0.2, (endMs - startMs) / 1000);
    const frameCount = Math.min(120, Math.max(8, Math.round(durationS * fps)));

    const frames: PoseFrame[] = [];
    for (let i = 0; i < frameCount; i++) {
      const t = i / fps;
      const phase = i / (frameCount - 1);
      frames.push({ timestamp: t, landmarks: buildPose(phase) });
      if (i % 8 === 0) opts.onProgress?.(i / frameCount);
      // Yield to the event loop so the progress UI can paint.
      if (i % 8 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    opts.onProgress?.(1);
    return frames;
  }
}

/**
 * Factory for the active pose estimator. Swap the returned instance for a
 * TensorFlow.js / BlazePose implementation in production (see interface docs).
 */
export function createPoseEstimator(): PoseEstimator {
  return new MockPoseEstimator();
}
