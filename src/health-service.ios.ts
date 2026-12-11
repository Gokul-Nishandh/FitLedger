import type { HealthKind, HealthRecord } from './coaching-data';
import type { HealthImport } from './health-service';
import { dayKey, daysAgo } from './model';

const source = 'Apple Health';
const kinds = {
  Steps:'HKQuantityTypeIdentifierStepCount','Walking and running distance':'HKQuantityTypeIdentifierDistanceWalkingRunning',
  'Exercise sessions':'HKWorkoutTypeIdentifier','Active energy':'HKQuantityTypeIdentifierActiveEnergyBurned',
  'Heart rate':'HKQuantityTypeIdentifierHeartRate',Sleep:'HKCategoryTypeIdentifierSleepAnalysis',Weight:'HKQuantityTypeIdentifierBodyMass',
} as const;
export function healthSource() { return source; }
export async function readHealth(selected: HealthKind[]): Promise<HealthImport> {
  const api = await import('@kingstinct/react-native-healthkit');
  if (!api.isHealthDataAvailable()) throw new Error('Apple Health data is unavailable on this device.');
  await api.requestAuthorization({toRead:selected.map((kind) => kinds[kind])});
  const start = daysAgo(6), endDate = new Date();
  const filter = {date:{startDate:new Date(start+'T00:00:00'),endDate}};
  const records: HealthRecord[] = [];
  const refreshed: HealthKind[] = [];
  function append(kind: HealthKind, key: string, day: string, value: number, extra?: Partial<HealthRecord>) {
    if (Number.isFinite(value) && value > 0) records.push({id:'hk:'+kind+':'+key,source,kind,day,value,...extra});
  }
  await Promise.all(selected.map(async (kind) => {
    const type = kinds[kind];
    if (type === 'HKQuantityTypeIdentifierBodyMass') {
      const samples = await api.queryQuantitySamples(type,{filter,limit:250,unit:'kg'});
      for (const item of samples) append(kind,item.uuid,dayKey(item.startDate),item.quantity);
    } else if (type === 'HKWorkoutTypeIdentifier') {
      const samples = await api.queryWorkoutSamples({filter,limit:250});
      for (const item of samples) append(kind,item.uuid,dayKey(item.startDate),
        (item.endDate.getTime()-item.startDate.getTime())/60000,{start:item.startDate.toISOString(),end:item.endDate.toISOString()});
    } else if (type === 'HKCategoryTypeIdentifierSleepAnalysis') {
      const samples = await api.queryCategorySamples(type,{filter,limit:1500});
      const asleep = samples.filter((item) => [1,3,4,5].includes(item.value))
        .map((item) => ({start:item.startDate.getTime(),end:item.endDate.getTime()})).sort((a,b) => a.start-b.start);
      const intervals: typeof asleep = [];
      for (const item of asleep) {
        const last = intervals.at(-1);
        if (last && item.start <= last.end) last.end = Math.max(last.end,item.end);
        else intervals.push({...item});
      }
      const nightly = new Map<string,number>();
      for (const item of intervals) {
        const day = dayKey(new Date(item.end));
        nightly.set(day,(nightly.get(day) ?? 0)+(item.end-item.start)/3600000);
      }
      for (const [day,hours] of nightly) append(kind,day,day,hours);
    } else {
      const entries = await Promise.all(Array.from({length:7},(_,index) => daysAgo(6-index)).map(async (date) => {
        const from = new Date(date+"T00:00:00"); from.setHours(0,0,0,0);
        const to = new Date(from); to.setDate(to.getDate()+1);
        const options = {filter:{date:{startDate:from,endDate:new Date(Math.min(endDate.getTime(),to.getTime()))}}};
        const result = type === 'HKQuantityTypeIdentifierHeartRate' ?
          await api.queryStatisticsForQuantity(type,['discreteAverage'],{...options,unit:'count/min'}) :
          type === 'HKQuantityTypeIdentifierActiveEnergyBurned' ?
          await api.queryStatisticsForQuantity(type,['cumulativeSum'],{...options,unit:'kcal'}) :
          type === 'HKQuantityTypeIdentifierDistanceWalkingRunning' ?
          await api.queryStatisticsForQuantity(type,['cumulativeSum'],{...options,unit:'km'}) :
          await api.queryStatisticsForQuantity(type,['cumulativeSum'],{...options,unit:'count'});
        return {day:date,value:result.sumQuantity?.quantity ?? result.averageQuantity?.quantity ?? 0};
      }));
      for (const {day,value} of entries) append(kind,day,day,value);
    }
    if (records.some((item) => item.kind === kind)) refreshed.push(kind);
  }));
  return {source,records,permissions:selected,refreshed,start};
}
