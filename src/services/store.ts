import { useSyncExternalStore } from 'react';
import type { Subject, AnalysisReport, Granularity } from '../core/types.ts';

/** The media the user captured or imported for analysis. */
export interface MediaItem {
  uri: string;
  type: 'image' | 'video';
  /** Video duration in milliseconds (undefined for images). */
  durationMs?: number;
  width?: number;
  height?: number;
}

/** The selected analysis window within a video (the "trim"), in milliseconds. */
export interface TrimWindow {
  startMs: number;
  endMs: number;
}

export interface AppState {
  media?: MediaItem;
  trim?: TrimWindow;
  subject?: Subject;
  report?: AnalysisReport;
  granularity: Granularity;
}

const initial: AppState = { granularity: 'summary' };

// Minimal external store so any screen can read/update shared flow state without
// a third-party state library. Subscribers are notified on every commit.
let state: AppState = initial;
const listeners = new Set<() => void>();

function emit(): void {
  for (const l of listeners) l();
}

export const appStore = {
  getState: (): AppState => state,
  setState(patch: Partial<AppState>): void {
    state = { ...state, ...patch };
    emit();
  },
  reset(): void {
    state = { ...initial };
    emit();
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

/** React hook returning the whole app state, re-rendering on changes. */
export function useAppState(): AppState {
  return useSyncExternalStore(appStore.subscribe, appStore.getState, appStore.getState);
}
