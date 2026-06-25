import type { SeriesStats } from '../types.ts';

/** Arithmetic mean of a non-empty array (returns 0 for empty input). */
export function mean(xs: number[]): number {
  if (xs.length === 0) return 0;
  let s = 0;
  for (const x of xs) s += x;
  return s / xs.length;
}

/** Population standard deviation. */
export function std(xs: number[]): number {
  if (xs.length === 0) return 0;
  const m = mean(xs);
  let s = 0;
  for (const x of xs) s += (x - m) * (x - m);
  return Math.sqrt(s / xs.length);
}

/**
 * Compute the full descriptive-statistics bundle for a time series.
 *
 * @param time   sample timestamps (s), same length as values
 * @param values sample values
 * @param rate   optional precomputed first-derivative series (e.g. velocity).
 *               When supplied, `peakAbsRate` is the max |rate|; otherwise the
 *               derivative is estimated from finite differences of `values`.
 */
export function computeStats(time: number[], values: number[], rate?: number[]): SeriesStats {
  if (values.length === 0) {
    return {
      min: 0, max: 0, mean: 0, std: 0, range: 0,
      netChange: 0, peakAbsRate: 0, timeOfMax: 0, timeOfMin: 0,
    };
  }
  let min = values[0];
  let max = values[0];
  let timeOfMax = time[0] ?? 0;
  let timeOfMin = time[0] ?? 0;
  for (let i = 0; i < values.length; i++) {
    if (values[i] > max) { max = values[i]; timeOfMax = time[i]; }
    if (values[i] < min) { min = values[i]; timeOfMin = time[i]; }
  }

  let peakAbsRate = 0;
  if (rate) {
    for (const r of rate) peakAbsRate = Math.max(peakAbsRate, Math.abs(r));
  } else {
    for (let i = 1; i < values.length; i++) {
      const dt = time[i] - time[i - 1];
      if (dt > 1e-9) {
        peakAbsRate = Math.max(peakAbsRate, Math.abs((values[i] - values[i - 1]) / dt));
      }
    }
  }

  return {
    min,
    max,
    mean: mean(values),
    std: std(values),
    range: max - min,
    netChange: values[values.length - 1] - values[0],
    peakAbsRate,
    timeOfMax,
    timeOfMin,
  };
}
