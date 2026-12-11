import type { LocationFix } from './tracking-math';

export const hasDeviceSteps = false;

export async function watchLocation(onFix: (fix: LocationFix) => void, onError: (message: string, recoverable?: boolean) => void) {
  if (typeof navigator === 'undefined' || !navigator.geolocation) throw new Error('Open FitLedger over HTTPS or localhost to use browser location.');
  const id = navigator.geolocation.watchPosition(({ coords, timestamp }) => {
    onFix({ latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy, timestamp });
  }, (error) => onError(error.code === 1 ? 'Allow location access in your browser to record outdoor distance.' : 'Waiting for a clearer location signal.', error.code !== 1),
  { enableHighAccuracy: true, maximumAge: 0, timeout: 18000 });
  return () => navigator.geolocation.clearWatch(id);
}

export async function watchSteps(onSteps: (count: number) => void): Promise<() => void> {
  void onSteps;
  throw new Error('Step counting requires the FitLedger app on a phone with a step sensor.');
}

export function keepTrackingAwake() { return () => {}; }
