import type { MetricSeries } from '../types.ts';
import { computeStats } from '../math/statistics.ts';
import { MIN_VISIBILITY } from '../model/landmarks.ts';
import type { Landmark } from '../types.ts';

/** Build a {@link MetricSeries} with its statistics in one call. */
export function makeSeries(
  label: string,
  unit: string,
  time: number[],
  values: number[],
  rate?: number[],
): MetricSeries {
  return { label, unit, time, values, stats: computeStats(time, values, rate) };
}

/**
 * Fill gaps in a per-frame scalar series where the corresponding landmark
 * visibility is unreliable. Missing interior samples are linearly interpolated;
 * leading/trailing gaps hold the nearest valid value. Returns the filled series
 * plus the count of frames that were actually reliable.
 */
export function gapFill(values: number[], reliable: boolean[]): { filled: number[]; validCount: number } {
  const n = values.length;
  const filled = values.slice();
  const validIdx: number[] = [];
  for (let i = 0; i < n; i++) if (reliable[i]) validIdx.push(i);

  if (validIdx.length === 0) return { filled, validCount: 0 };

  // Leading/trailing hold.
  for (let i = 0; i < validIdx[0]; i++) filled[i] = values[validIdx[0]];
  for (let i = validIdx[validIdx.length - 1] + 1; i < n; i++) filled[i] = values[validIdx[validIdx.length - 1]];

  // Interior linear interpolation between consecutive valid samples.
  for (let k = 0; k < validIdx.length - 1; k++) {
    const a = validIdx[k];
    const b = validIdx[k + 1];
    if (b - a > 1) {
      for (let i = a + 1; i < b; i++) {
        const t = (i - a) / (b - a);
        filled[i] = values[a] + t * (values[b] - values[a]);
      }
    }
  }
  return { filled, validCount: validIdx.length };
}

/** True when a landmark is present and confidently estimated. */
export const isReliable = (lm: Landmark | undefined): boolean =>
  !!lm && lm.visibility >= MIN_VISIBILITY;
