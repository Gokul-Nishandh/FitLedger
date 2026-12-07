import { useState } from 'react';
import { View } from 'react-native';
import { exerciseHistory, summary } from './fitness-insights';
import { MetricsChart } from './metrics-chart';
import { daysAgo, decimal, elapsed, fromKg, weightUnit, type Exercise, type Ledger } from './model';
import { total } from './nutrition-model';
import { Button, Choices, Copy, Dropdown, Heading, Panel, Row, Spread } from './ui';

export const progressSections = ['Overview','Strength','Nutrition','Body weight','Cardio','Activity','Recovery'] as const;
export function ProgressSummary({ data, library, dates }: {data:Ledger;library:Exercise[];dates:string[]}) {
  const result = summary(data,library,dates[0],dates[dates.length-1]);
  const split = Math.ceil(dates.length/2);
  const previous = dates.length > 1 ? summary(data,library,dates[0],dates[split-1]) : null;
  const recent = dates.length > 1 && dates[split] ? summary(data,library,dates[split],dates.at(-1)!) : null;
  return <Panel><Heading>Period summary</Heading>
    <Copy>{result.sessions.length} workouts · {result.workingSets} working sets · {result.cardioMinutes} cardio min</Copy>
    <Copy>{result.loggedDays} food diary days · {result.weighIns.length} weigh-ins · {result.recovery.length} recovery check-ins</Copy>
    {previous && recent && <Copy>Training volume: {decimal(fromKg(previous.volume,data.profile))} {weightUnit(data.profile)} in the first {split} days · {decimal(fromKg(recent.volume,data.profile))} {weightUnit(data.profile)} in the last {dates.length-split} days.</Copy>}
  </Panel>;
}
export function StrengthProgress({ data,library,dates }: {data:Ledger;library:Exercise[];dates:string[]}) {
  const result = summary(data,library,dates[0],dates.at(-1)!);
  const options = library.filter((exercise) => result.sessions.some((workout) => workout.exercises.some((row) => row.exerciseId === exercise.id)));
  const [selected,setSelected] = useState('');
  const active = options.find((item) => item.name === selected) ?? options[0];
  const history = active ? exerciseHistory(data,active.id,dates.at(-1),dates[0]).reverse() : [];
  return <>
    <Panel><Heading>Exercise progression</Heading>
      {!active ? <Copy>Complete a workout to see exercise progress.</Copy> :
        <><Dropdown label="Exercise" value={active.name} items={options.map((item) => item.name)} onChange={setSelected} />
          <MetricsChart title="Heaviest working set" unit={weightUnit(data.profile)} data={history.map((item) => ({
            label:item.day.slice(5),value:fromKg(Math.max(...item.sets.map((set) => set.weight)),data.profile),
          }))} /></>}
    </Panel>
    <Panel><Heading>Muscle groups</Heading>{!Object.keys(result.muscle).length && <Copy>No completed working sets in this period.</Copy>}
      {Object.entries(result.muscle).sort((a,b) => b[1]-a[1]).map(([muscle,count]) => <Spread key={muscle}><Copy>{muscle}</Copy><Copy strong>{count} working sets</Copy></Spread>)}
    </Panel>
    <Panel><Heading>Personal records</Heading><Copy>Estimated one-rep max from sets of up to 12 reps. PRs are compared with your earlier history.</Copy>
      {(() => {
        const findings = summary(data,library,'1900-01-01',dates.at(-1)!).best.filter((item) => item.day >= dates[0]).slice(-15).reverse();
        return findings.length ? findings.map((record) => <Spread key={record.setId}>
          <Copy>{record.day} · {library.find((exercise) => exercise.id === record.exerciseId)?.name ?? record.exerciseId}</Copy>
          <Copy strong>{decimal(fromKg(record.estimate,data.profile))} {weightUnit(data.profile)}</Copy>
        </Spread>) : <Copy>No new estimated records in this period.</Copy>;
      })()}
    </Panel>
    <Panel><Heading>Workout calendar</Heading>
      <Copy>{result.sessions.length} finished sessions on {new Set(result.sessions.map((item) => item.day)).size} days.</Copy>
      <Row>{[...new Set(result.sessions.map((item) => item.day))].sort().reverse().slice(0,35).map((day) => <Copy key={day}>{day}</Copy>)}</Row>
    </Panel>
  </>;
}
export function IntakeProgress({data,dates}: {data:Ledger;dates:string[]}) {
  const [window,setWindow] = useState('Daily');
  const span = window === '7-day average' ? 7 : window === '30-day average' ? 30 : 1;
  const profile = data.profile;
  const full = new Map<string,typeof data.nutrition.entries>();
  for (const item of data.nutrition.entries) full.set(item.day,[...(full.get(item.day) ?? []),item]);
  const known = new Map([...full].map(([day,entries]) => [day,total(entries)]));
  return <>
    <Panel><Heading>Intake trends</Heading><Choices items={['Daily','7-day average','30-day average']} value={window} onChange={setWindow} />
      {(['kcal','protein'] as const).map((key) => <MetricsChart key={key} title={key === 'kcal' ? 'Calories' : 'Protein'} unit={key === 'kcal' ? 'kcal' : 'g'}
        target={(key === "kcal" ? profile?.calories : profile?.protein) || undefined} data={dates.map((day) => {
          const calendar = new Date(day+'T12:00:00');
          const sample = Array.from({length:span},(_,offset) => known.get(daysAgo(offset,calendar)))
            .flatMap((item) => item?.missing[key] || item?.values[key] == null ? [] : [item.values[key]!]);
          return {label:day.slice(5),value:sample.length >= Math.ceil(span/2) ? sample.reduce((sum,value) => sum+value,0)/sample.length : null};
        })} />)}
      <Copy>Rolling averages use complete logged days and need at least half the window. Blank dates have insufficient data.</Copy>
    </Panel>
    <Panel><Heading>Weight alongside intake</Heading>
      <MetricsChart title="Scale readings" unit={weightUnit(profile)} data={dates.map((day) => {
        const item = data.measurements.find((entry) => entry.day === day && entry.weight > 0);
        return {label:day.slice(5),value:item ? fromKg(item.weight,profile) : null};
      })} />
      <Copy>Both views use the selected period. Changes can reflect factors beyond logged intake.</Copy>
    </Panel>
  </>;
}
export function ImportedActivity({data,dates,section}: {data:Ledger;dates:string[];section:string}) {
  const [opened,setOpened] = useState(false);
  const kinds = section === 'Cardio' ? ['Exercise sessions','Walking and running distance'] : section === 'Body weight' ? ['Weight'] : ['Heart rate','Steps','Active energy'];
  const records = data.coaching.health.filter((entry) => dates.includes(entry.day) && kinds.includes(entry.kind));
  const matchesManual = (record: typeof records[number]) => record.kind === 'Exercise sessions' && (
    data.workouts.some((item) => item.finishedAt && record.start && Math.abs(Date.parse(record.start)-item.startedAt) < 180000 &&
      Math.abs(record.value-elapsed(item)/60) <= 3) ||
    data.cardio.some((item) => item.day === record.day && Math.abs(item.minutes-record.value) <= 2));
  return <Panel><Spread><Heading>Connected activity</Heading><Button kind="secondary" label={opened ? 'Hide imports' : 'Show imports'} onPress={() => setOpened(!opened)} /></Spread>
    <Copy>{records.length ? records.length+' imported records in this period.' : 'No matching health imports in this period.'}</Copy>
    {opened && records.slice(0,30).map((record) => <View key={record.id}><Copy strong>{record.kind} · {record.day}</Copy><Copy>
      {record.label ?? record.value} {record.kind === 'Walking and running distance' ? 'km' : record.kind === 'Weight' ? 'kg' : record.kind === 'Active energy' ? 'kcal' : record.kind === 'Heart rate' ? 'bpm' : record.kind === 'Exercise sessions' ? 'min' : ''} · {record.source}
    </Copy>{matchesManual(record) && <Copy>Possible match to a FitLedger session</Copy>}</View>)}
  </Panel>;
}
