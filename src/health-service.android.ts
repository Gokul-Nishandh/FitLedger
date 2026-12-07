import type { HealthKind, HealthRecord } from './coaching-data';
import type { HealthImport } from './health-service';
import { dayKey, daysAgo } from './model';
import type { RecordType, RecordResult } from 'react-native-health-connect';

const source = 'Health Connect';
const types: Record<HealthKind,RecordType> = {
  Steps:'Steps','Walking and running distance':'Distance','Exercise sessions':'ExerciseSession',
  'Active energy':'ActiveCaloriesBurned','Heart rate':'HeartRate',Sleep:'SleepSession',Weight:'Weight',
};
export function healthSource() { return source; }
export async function readHealth(selected: HealthKind[]): Promise<HealthImport> {
  const api = await import('react-native-health-connect');
  if (!await api.initialize()) throw new Error('Health Connect is unavailable. Install or update it in Android settings.');
  const grants = await api.requestPermission(selected.map((kind) => ({accessType:'read',recordType:types[kind]})));
  const permissions = selected.filter((kind) => grants.some((item) => 'recordType' in item && item.accessType === 'read' && item.recordType === types[kind]));
  if (!permissions.length) throw new Error('No read permissions were granted.');
  const start = daysAgo(6), end = new Date();
  const filter = {operator:'between',startTime:new Date(start+'T00:00:00').toISOString(),endTime:end.toISOString()} as const;
  const records: HealthRecord[] = [];
  const refreshed: HealthKind[] = [];
  function append(kind: HealthKind, key: string, day: string, value: number, extra?: Partial<HealthRecord>) {
    if (Number.isFinite(value) && value > 0) records.push({id:'hc:'+kind+':'+key,source,kind,day,value,...extra});
  }
  async function readAll<T extends 'Weight'|'ExerciseSession'>(type:T):Promise<RecordResult<T>[]> {
    const all: RecordResult<T>[] = [];
    let pageToken: string | undefined;
    do {
      const result = await api.readRecords(type,{timeRangeFilter:filter,pageSize:300,pageToken});
      all.push(...result.records); pageToken = result.pageToken;
    } while (pageToken && all.length < 1500);
    if (pageToken) throw new Error('Too many records to sync in one request.');
    return all;
  }
  await Promise.all(permissions.map(async (kind) => {
    if (kind === 'Weight') {
      for (const row of await readAll('Weight')) append(kind,row.metadata?.id ?? row.time,dayKey(new Date(row.time)),row.weight.inKilograms);
    } else if (kind === 'Exercise sessions') {
      for (const row of await readAll('ExerciseSession')) append(kind,row.metadata?.id ?? row.startTime+row.endTime,dayKey(new Date(row.startTime)),
        (Date.parse(row.endTime)-Date.parse(row.startTime))/60000,{start:row.startTime,end:row.endTime});
    } else {
      const entries = await Promise.all(Array.from({length:7},(_,index) => daysAgo(6-index)).map(async (date) => {
        const after = new Date(date+"T00:00:00"); after.setHours(0,0,0,0);
        const before = new Date(after); before.setDate(before.getDate()+1);
        const timeRangeFilter = {operator:'between',startTime:after.toISOString(),endTime:new Date(Math.min(end.getTime(),before.getTime())).toISOString()} as const;
        const value = kind === 'Steps' ? (await api.aggregateRecord({recordType:'Steps',timeRangeFilter})).COUNT_TOTAL :
          kind === 'Walking and running distance' ? (await api.aggregateRecord({recordType:'Distance',timeRangeFilter})).DISTANCE?.inKilometers :
          kind === 'Active energy' ? (await api.aggregateRecord({recordType:'ActiveCaloriesBurned',timeRangeFilter})).ACTIVE_CALORIES_TOTAL?.inKilocalories :
          kind === 'Heart rate' ? (await api.aggregateRecord({recordType:'HeartRate',timeRangeFilter})).BPM_AVG :
          (await api.aggregateRecord({recordType:'SleepSession',timeRangeFilter})).SLEEP_DURATION_TOTAL/3600;
        return {day:date,value};
      }));
      for (const {day,value} of entries) append(kind,day,day,value ?? 0);
    }
    refreshed.push(kind);
  }));
  return {source,records,permissions,refreshed,start};
}
