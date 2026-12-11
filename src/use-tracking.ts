import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { create } from 'zustand';
import { local } from './local';
import { hasDeviceSteps, keepTrackingAwake, watchLocation, watchSteps } from './device-tracking';
import { dayKey } from './model';
import { keepFix, usableFix, type LocationFix, type OutdoorMode } from './tracking-math';
import { uuid } from './uuid';

type Draft = {
  id: string; mode: OutdoorMode; day: string; started: number | null; milliseconds: number;
  metres: number; steps: number; stepSensor: boolean;
};
type Tracking = {
  scope: string | null;
  enabled: boolean; sensorReady: boolean; steps: Record<string, number>; stepError: string;
  draft: Draft | null; anchor: LocationFix | null; signal: 'idle' | 'searching' | 'ready'; lastFixAt: number | null; gpsError: string;
};
const empty: Tracking = { scope: null, enabled: false, sensorReady: false, steps: {}, stepError: '', draft: null, anchor: null, signal: 'idle', lastFixAt: null, gpsError: '' };
export const useTracking = create<Tracking>(() => empty);
const get = useTracking.getState;
const set = useTracking.setState;
const key = (scope: string) => 'mobile-tracking-' + scope;
let trackingWrites = Promise.resolve();
export async function clearTrackingCache(scope: string) {
  if (get().scope === scope) set({...empty});
  await trackingWrites;
  await local.remove(key(scope));
}
const failure = (error: unknown) => error instanceof Error ? error.message : String(error);

export function pauseOutdoor() {
  const draft = get().draft;
  if (draft?.started != null) set({ draft: { ...draft, milliseconds: draft.milliseconds + Math.max(0,Date.now() - draft.started), started: null }, anchor: null, signal: 'idle', lastFixAt:null });
}
export function startOutdoor(mode?: OutdoorMode) {
  const { draft, sensorReady } = get();
  if (draft?.started != null) return;
  if (!draft && !mode) return;
  set({ draft: { ...(draft ?? { id:uuid(), mode: mode!, day: dayKey(), milliseconds: 0, metres: 0, steps: 0, stepSensor: false }),
    started: Date.now(), stepSensor: !!draft?.stepSensor || (mode ?? draft?.mode) !== 'Cycling' && sensorReady },
  anchor: null, signal: 'searching', lastFixAt:null, gpsError: '' });
}
export function clearOutdoor() { set({ draft: null, anchor: null, signal: 'idle', lastFixAt:null, gpsError: '' }); }
export function setStepTracking(enabled: boolean) { set({ enabled, sensorReady: false, stepError: '' }); }
export function outdoorSeconds(draft: Draft, now = Date.now()) {
  return Math.max(0, Math.floor((draft.milliseconds + (draft.started == null ? 0 : now - draft.started)) / 1000));
}

export function useDeviceTracking(scope: string | null) {
  const [foreground, setForeground] = useState(true);
  const enabled = useTracking((state) => state.enabled);
  const loaded = useTracking((state) => state.scope);
  const started = useTracking((state) => state.draft?.started);
  const active = foreground && !!scope && scope === loaded;

  useEffect(() => {
    let alive = true;
    set({ ...empty });
    if (scope) void trackingWrites.then(() => local.get(key(scope))).then((stored) => {
      if (!alive) return;
      const saved: Partial<Tracking> = stored ? JSON.parse(stored) : {};
      set({ scope, enabled: !!saved.enabled, steps: saved.steps ?? {}, draft: saved.draft ? { ...saved.draft, id:saved.draft.id ?? uuid(), started: null } : null });
    }).catch(() => {
      if (alive) set({ scope, stepError: 'This device could not restore tracking data.' });
    });
    return () => { alive = false; };
  }, [scope]);

  useEffect(() => {
    let saved: ReturnType<typeof setTimeout> | undefined;
    let pending = false;
    const write = () => {
      clearTimeout(saved);
      saved = undefined;
      if (!scope || get().scope !== scope) return;
      const { enabled, steps, draft } = get();
      const paused = draft ? { ...draft, milliseconds: draft.milliseconds + (draft.started === null ? 0 : Math.max(0,Date.now()-draft.started)), started: null } : null;
      pending = false;
      trackingWrites = trackingWrites.then(() => local.set(key(scope), JSON.stringify({ enabled, steps, draft: paused })))
        .catch(() => { if (get().scope === scope) set({ stepError: 'This device could not save tracking data.' }); });
    };
    const cancel = useTracking.subscribe((state, before) => {
      if (state.scope !== scope || !scope) return;
      if (state.steps === before.steps && state.enabled === before.enabled && state.draft === before.draft) return;
      pending = true;
      if (!state.draft?.started || state.draft.started !== before.draft?.started) write();
      else saved ??= setTimeout(write, 1200);
    });
    return () => { cancel(); clearTimeout(saved); if (pending) write(); };
  }, [scope]);

  useEffect(() => {
    const update = (visible: boolean) => { if (!visible) pauseOutdoor(); setForeground(visible); };
    if (Platform.OS === 'web') {
      const onVisibility = () => update(document.visibilityState === 'visible');
      document.addEventListener('visibilitychange', onVisibility);
      return () => document.removeEventListener('visibilitychange', onVisibility);
    }
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' || state === 'background') update(state === 'active');
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!active || !enabled || !hasDeviceSteps) return;
    let alive = true;
    let stop: (() => void) | undefined;
    let counted = 0;
    const onError = (stepError: string) => { if (alive) set({ sensorReady: false, stepError }); };
    void watchSteps((count) => {
      if (!alive || get().scope !== scope || !Number.isFinite(count)) return;
      const delta = Math.max(0, count - counted);
      counted = count;
      if (!delta) return;
      const state = get(), day = dayKey();
      set({ steps: { ...state.steps, [day]: (state.steps[day] ?? 0) + delta },
        draft: state.draft?.started != null && state.draft.mode !== 'Cycling'
          ? { ...state.draft, steps: state.draft.steps + delta, stepSensor: true } : state.draft });
    }).then((dispose) => {
      if (!alive) dispose();
      else { stop = dispose; set({ sensorReady: true, stepError: '' }); }
    }).catch((error) => onError(failure(error)));
    return () => { alive = false; stop?.(); if (get().scope === scope) set({ sensorReady: false }); };
  }, [active, enabled, scope]);

  useEffect(() => {
    if (!active || started == null) return;
    let alive = true;
    let stop: (() => void) | undefined;
    const sleep = keepTrackingAwake();
    const onError = (gpsError: string, recoverable = false) => {
      if (!alive || get().draft?.started !== started) return;
      if (recoverable) { set({ gpsError, signal: 'searching' }); return; }
      pauseOutdoor();
      set({ gpsError });
    };
    void watchLocation((fix) => {
      const state = get(), current = state.draft;
      if (!alive || state.scope !== scope || current?.started !== started || !usableFix(fix) ||
          fix.timestamp < started - 5000 || fix.timestamp <= (state.lastFixAt ?? 0)) return;
      const next = keepFix({ anchor: state.anchor, metres: current.metres }, fix, current.mode);
      set({ anchor: next.anchor, signal: 'ready', lastFixAt:fix.timestamp, gpsError: '',
        draft: next.metres === current.metres ? current : { ...current, metres: next.metres } });
    }, onError).then((dispose) => { if (alive) stop = dispose; else dispose(); })
      .catch((error) => onError(failure(error)));
    return () => { alive = false; stop?.(); sleep(); };
  }, [active, started, scope]);
}
