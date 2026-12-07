import type { HealthKind, HealthRecord } from './coaching-data';
export type HealthImport = { source:'Health Connect'|'Apple Health'; records:HealthRecord[]; permissions:HealthKind[]; refreshed:HealthKind[]; start:string };
export function healthSource(): string | null { return null; }
export async function readHealth(_selected: HealthKind[]): Promise<HealthImport> {
  void _selected;
  throw new Error('Connect health data in the installed Android or iOS app.');
}
