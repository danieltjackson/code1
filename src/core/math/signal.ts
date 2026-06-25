/**
 * Signal-processing helpers: low-pass filtering and numerical differentiation.
 *
 * Markerless pose estimates are noisy; differentiating raw coordinates amplifies
 * that noise badly. Standard biomechanics practice (Winter, *Biomechanics and
 * Motor Control of Human Movement*) is to low-pass filter trajectories with a
 * zero-lag Butterworth filter before computing velocities and accelerations.
 */

/** Mean sampling rate (Hz) inferred from timestamps. Returns 0 for <2 samples. */
export function inferSampleRate(time: number[]): number {
  if (time.length < 2) return 0;
  const span = time[time.length - 1] - time[0];
  if (span <= 0) return 0;
  return (time.length - 1) / span;
}

interface Biquad {
  b0: number; b1: number; b2: number; a1: number; a2: number;
}

/** Second-order Butterworth low-pass biquad coefficients (Q = 1/sqrt2). */
function butterworthLowpass(fc: number, fs: number): Biquad {
  const w0 = (2 * Math.PI * fc) / fs;
  const cos = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * Math.SQRT1_2);
  const a0 = 1 + alpha;
  return {
    b0: ((1 - cos) / 2) / a0,
    b1: (1 - cos) / a0,
    b2: ((1 - cos) / 2) / a0,
    a1: (-2 * cos) / a0,
    a2: (1 - alpha) / a0,
  };
}

function applyBiquad(x: number[], c: Biquad): number[] {
  const y = new Array<number>(x.length);
  // Seed the delay line with the first sample (step-response initial conditions)
  // so a constant or slowly varying input passes through without a startup
  // transient — the digital analogue of scipy's lfilter_zi initialisation.
  const x0 = x.length > 0 ? x[0] : 0;
  let x1 = x0, x2 = x0, y1 = x0, y2 = x0;
  for (let i = 0; i < x.length; i++) {
    const xi = x[i];
    const yi = c.b0 * xi + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
    x2 = x1; x1 = xi; y2 = y1; y1 = yi;
    y[i] = yi;
  }
  return y;
}

const reversed = (x: number[]): number[] => x.slice().reverse();

/**
 * Zero-lag (zero phase) Butterworth low-pass filter via forward-backward passes.
 * Applying the 2nd-order biquad in both directions yields a 4th-order zero-phase
 * response with no time shift — essential so kinematic events aren't displaced.
 *
 * Reflection padding at both ends reduces edge transients. Falls back to the raw
 * signal when there are too few samples or the cutoff is invalid.
 */
export function butterworthFiltFilt(x: number[], fc: number, fs: number): number[] {
  if (x.length < 4 || fs <= 0 || fc <= 0 || fc >= fs / 2) return x.slice();
  const c = butterworthLowpass(fc, fs);
  const pad = Math.min(x.length - 1, Math.max(6, Math.round(fs / fc)));

  // Reflect around the endpoints: 2*x0 - x[k] keeps the slope continuous.
  const head: number[] = [];
  const tail: number[] = [];
  for (let k = pad; k >= 1; k--) head.push(2 * x[0] - x[k]);
  for (let k = 1; k <= pad; k++) tail.push(2 * x[x.length - 1] - x[x.length - 1 - k]);
  const padded = [...head, ...x, ...tail];

  const forward = applyBiquad(padded, c);
  const backward = reversed(applyBiquad(reversed(forward), c));
  return backward.slice(pad, pad + x.length);
}

/**
 * First derivative via central differences, robust to non-uniform timestamps.
 * Endpoints use one-sided differences. Output length matches the input.
 */
export function derivative(values: number[], time: number[]): number[] {
  const n = values.length;
  const d = new Array<number>(n).fill(0);
  if (n < 2) return d;
  for (let i = 0; i < n; i++) {
    if (i === 0) {
      const dt = time[1] - time[0];
      d[i] = dt !== 0 ? (values[1] - values[0]) / dt : 0;
    } else if (i === n - 1) {
      const dt = time[n - 1] - time[n - 2];
      d[i] = dt !== 0 ? (values[n - 1] - values[n - 2]) / dt : 0;
    } else {
      const dt = time[i + 1] - time[i - 1];
      d[i] = dt !== 0 ? (values[i + 1] - values[i - 1]) / dt : 0;
    }
  }
  return d;
}

/**
 * Unwrap a sequence of angles (degrees) so steps larger than 180 degrees between
 * consecutive samples are removed — prevents spurious spikes when an angle wraps
 * past +/-180. Used for absolute segment angles prior to differentiation.
 */
export function unwrapDeg(angles: number[]): number[] {
  if (angles.length === 0) return [];
  const out = [angles[0]];
  let offset = 0;
  for (let i = 1; i < angles.length; i++) {
    let diff = angles[i] - angles[i - 1];
    while (diff > 180) { offset -= 360; diff -= 360; }
    while (diff < -180) { offset += 360; diff += 360; }
    out.push(angles[i] + offset);
  }
  return out;
}
