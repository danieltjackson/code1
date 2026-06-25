# BioMotion — markerless biomechanics for Android & iPhone

BioMotion is a cross-platform mobile app (one Expo / React Native codebase for
both Android and iOS) that turns an ordinary phone video or photo into a
biomechanical report. You capture or import a clip, trim it to the movement of
interest, enter the subject's anthropometry, and the app estimates body pose and
computes **kinematics** (motion) and **kinetics** (forces, moments, power) per
joint and for the whole body — with min / mean / max / range / peak-rate
summaries and a one-tap switch to fully granular data.

> ⚠️ **Estimates, not lab measurements.** Markerless 2D analysis from a single
> camera cannot match a marker-based motion-capture lab with force plates. Joint
> kinetics in particular are model-based estimates. See *Limitations* below.

---

## Features

- **Capture in-app** — record video or take a photo with the built-in camera
  (`expo-camera`), front or back.
- **Import** — pull an existing video or image from the library
  (`expo-image-picker`).
- **Trim** — scrub a video and drag two handles to isolate the exact movement
  window analysed.
- **Subject details** — mass, height, age, gender and an activity note. Height
  scales the pose into metres; mass + gender select body-segment inertial
  parameters.
- **Pose estimation** — 33 body landmarks per frame (BlazePose topology).
- **Biomechanical output**
  - *Kinematics*: joint angles, angular velocity, angular acceleration; range of
    motion; peak rates; whole-body centre-of-mass height, speed and acceleration.
  - *Kinetics*: estimated net joint moments, joint reaction forces and joint
    power via 2D inverse dynamics.
  - Per-joint **and** global, each metric reduced to **min, mean, max, range,
    peak rate**.
- **Granularity toggle** — *Summary* (headline metrics) ↔ *Detailed* (every
  metric, including angular acceleration, reaction force and power).
- **Quality panel** — frame count, sample rate, landmark confidence, whether
  kinetics were computed, plus plain-language warnings.

---

## Architecture

```
app/                         Expo Router screens (the UI flow)
  index.tsx                  Home — record or import
  camera.tsx                 In-app camera (photo / video)
  trim.tsx                   Video trim with a dual-handle range selector
  subject.tsx                Subject anthropometry form
  analyze.tsx                Runs pose estimation + the engine, with progress
  results.tsx                Tidy report; summary/detailed; expandable joints

src/core/                    ◀ Pure-TypeScript biomechanics engine (no RN deps)
  types.ts                   Shared data contracts
  math/                      vectors, statistics, signal processing
  model/                     landmark topology, joint & segment definitions,
                             de Leva / Winter anthropometry tables
  pipeline/                  scale → kinematics → kinetics → analyzer
  report.ts                  Flatten a report to display-ready summaries
  index.ts                   Public engine API

src/services/                Pose estimation, app state store
src/components/              Reusable UI (cards, buttons, stat table)
core-tests/                  Runnable engine tests (analytic validation)
```

The **engine is deliberately framework-agnostic** — it imports nothing from
React Native — so it runs under plain Node for testing and could be reused in a
web or server context unchanged.

### Analysis pipeline

1. **Scale** (`pipeline/scale.ts`) — recover metres-per-normalised-unit by
   matching many segment lengths to expected proportions of the subject's
   height, taking the median (robust to a single mis-detected joint).
2. **Filter** (`math/signal.ts`) — each landmark coordinate is gap-filled over
   low-confidence frames and passed through a **zero-lag (zero-phase) Butterworth
   low-pass** filter (forward–backward 2nd-order biquad). Differentiating raw
   pose coordinates amplifies noise badly; filtering first is standard practice
   (Winter).
3. **Kinematics** (`pipeline/kinematics.ts`) — joint angles from landmark
   triples; angular velocity/acceleration via central differences; whole-body
   centre of mass as a mass-weighted sum of segment CoMs.
4. **Kinetics** (`pipeline/kinetics.ts`) — planar **Newton–Euler inverse
   dynamics** over open chains (foot→shank→thigh, hand→forearm→upper-arm),
   solved from the free distal end. Yields net joint moment, reaction force and
   power = moment × joint angular velocity.
5. **Report** (`pipeline/analyzer.ts`, `report.ts`) — per-series descriptive
   statistics, grouped by joint and globally, with quality metadata.

### Scientific basis

- **Body-segment inertial parameters**: de Leva, P. (1996). *Adjustments to
  Zatsiorsky–Seluyanov's segment inertia parameters.* J. Biomech. 29(9):1223–1230
  (sex-specific sets), with the gender-neutral set from Winter, D.A. (2009),
  *Biomechanics and Motor Control of Human Movement* (4th ed.), Table 4.1.
- **Filtering & numerical differentiation**: Winter (2009), Ch. 3.
- **Inverse dynamics**: standard 2D Newton–Euler recursive formulation.

---

## Running the app

Requires Node 18+ and the Expo tooling.

```bash
npm install
npx expo start          # then press a (Android) / i (iOS), or scan the QR code
```

- The in-app camera and import need a **development build or a real device**
  (camera APIs are unavailable in the web target).
- First launch will prompt for camera, microphone and library permissions
  (declared in `app.json`).

### Pose estimation

The repo ships a **mock pose estimator** (`src/services/poseEstimation.ts`) that
synthesises an anatomically plausible squat so the entire pipeline and UI work
out of the box without the native ML stack. To run real on-device estimation,
implement the `PoseEstimator` interface with TensorFlow.js BlazePose:

```bash
npm install @tensorflow/tfjs @tensorflow/tfjs-react-native @tensorflow-models/pose-detection
```

Decode frames within the trim window, run `detector.estimatePoses()` per frame,
and map the 33 keypoints into the engine's `Landmark` shape. The integration
points are documented in the interface's doc-comment. Live camera analysis can
instead use a `react-native-vision-camera` frame processor.

---

## Testing

The biomechanics engine is validated against analytic cases (joint angles,
filtering, differentiation, metric scaling, a static inverse-dynamics moment, and
full-pipeline ROM/velocity):

```bash
npm test          # node --experimental-strip-types core-tests/run.ts  → 18 passing
npx tsc -p tsconfig.core.json   # strict typecheck of the engine
npm run typecheck               # full app typecheck (after npm install)
```

---

## Limitations

- **2D, single camera.** Out-of-plane motion is not captured; movements should be
  filmed roughly perpendicular to the camera. Depth (`z`) from BlazePose is
  approximate.
- **Kinetics are estimates.** Inverse dynamics here assumes the distal segment is
  free (valid in swing); without a force plate, **stance-phase** joint loads are
  not recoverable. Treat moments/forces/power as relative indicators, not
  clinical measurements.
- **Scaling** assumes the subject is fully in frame and proportions match
  population averages.
- **Not a medical device.** For research, coaching and educational use only.
