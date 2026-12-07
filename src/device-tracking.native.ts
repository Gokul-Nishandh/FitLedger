import * as Location from 'expo-location';
import { Pedometer } from 'expo-sensors';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import type { LocationFix } from './tracking-math';

export const hasDeviceSteps = true;

export async function watchLocation(onFix: (fix: LocationFix) => void, onError: (message: string) => void) {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) throw new Error('Allow location access in your phone settings to record outdoor distance.');
  if (!await Location.hasServicesEnabledAsync()) throw new Error('Turn on location services and try again.');
  const subscription = await Location.watchPositionAsync({
    accuracy: Location.Accuracy.High, distanceInterval: 4, timeInterval: 2500,
  }, ({ coords, timestamp }) => onFix({ latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy, timestamp }), onError);
  return () => subscription.remove();
}

export async function watchSteps(onSteps: (count: number) => void) {
  if (!await Pedometer.isAvailableAsync()) throw new Error('This device does not expose a step sensor.');
  const saved = await Pedometer.getPermissionsAsync();
  const permission = saved.granted ? saved : await Pedometer.requestPermissionsAsync();
  if (!permission.granted) throw new Error('Allow Motion and Fitness or Physical Activity in your phone settings to count steps.');
  const subscription = Pedometer.watchStepCount(({ steps }) => onSteps(steps));
  return () => subscription.remove();
}

export function keepTrackingAwake() {
  let done = false;
  void activateKeepAwakeAsync('fitledger-outdoor').then(() => {
    if (done) void deactivateKeepAwake('fitledger-outdoor').catch(() => {});
  }).catch(() => {});
  return () => { done = true; void deactivateKeepAwake('fitledger-outdoor').catch(() => {}); };
}
