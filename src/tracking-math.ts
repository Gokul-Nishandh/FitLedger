export type OutdoorMode = 'Running' | 'Cycling' | 'Outdoor walking';
export type LocationFix = { latitude: number; longitude: number; accuracy: number | null; timestamp: number };
type Track = { anchor: LocationFix | null; metres: number };

const maxSpeed: Record<OutdoorMode, number> = { 'Outdoor walking': 4, Running: 10, Cycling: 27 };
const radians = (degrees: number) => degrees * Math.PI / 180;

export function groundDistance(a: LocationFix, b: LocationFix) {
  const latitude = radians(b.latitude - a.latitude);
  const longitude = radians(b.longitude - a.longitude);
  const h = Math.sin(latitude / 2) ** 2 + Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(longitude / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(Math.max(0, Math.min(h, 1))));
}

export function usableFix(fix: LocationFix): fix is LocationFix & { accuracy:number } {
  return [fix.latitude, fix.longitude, fix.timestamp].every(Number.isFinite) && Math.abs(fix.latitude) <= 90 &&
    Math.abs(fix.longitude) <= 180 && fix.accuracy !== null && Number.isFinite(fix.accuracy) && fix.accuracy >= 0 && fix.accuracy <= 35;
}
export function keepFix(track: Track, fix: LocationFix, mode: OutdoorMode): Track {
  if (!usableFix(fix)) return track;
  const prior = track.anchor;
  if (!prior) return { ...track, anchor: fix };
  const seconds = (fix.timestamp - prior.timestamp) / 1000;
  if (seconds <= 0) return track;
  // A break in GPS cannot establish the path travelled during that interval.
  if (seconds > 30) return { ...track, anchor: fix };
  const distance = groundDistance(prior, fix);
  const minDistance = Math.max(4, Math.min(12, Math.max(fix.accuracy, prior.accuracy ?? 0) * 0.55));
  if (distance < minDistance || distance / seconds > maxSpeed[mode]) return track;
  return { anchor: fix, metres: track.metres + distance };
}

export function activityMetrics(metres: number, seconds: number) {
  const distance = metres / 1000;
  return { distance, speed: seconds > 0 ? distance * 3600 / seconds : 0, pace: distance > 0 ? seconds / 60 / distance : 0 };
}

export function clockText(seconds: number) {
  const value = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(value / 60);
  const tail = String(value % 60).padStart(2, '0');
  return minutes >= 60 ? Math.floor(minutes / 60) + ':' + String(minutes % 60).padStart(2, '0') + ':' + tail : String(minutes).padStart(2, '0') + ':' + tail;
}
