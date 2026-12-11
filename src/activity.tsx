import { ImportedActivity, IntakeProgress, ProgressSummary, StrengthProgress, progressSections } from './progress-advanced';
import { Recovery } from './coach-screen';
import { activitySteps, summary } from './fitness-insights';
import { shareReport } from './share-report';
import { useState } from 'react';
import { Image } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useQuery } from '@tanstack/react-query';
import { backend } from './backend';
import { PhoneSteps } from './outdoor';
import { useTracking } from './use-tracking';
import { MetricsChart } from './metrics-chart';
import { workoutStats } from './model';
import { local } from './local';
import { activities, cardioCalories, dayKey, daysAgo, decimal, fromKg, measurementSchema, rollingWeights, toKg, validDay, weightUnit, type Cardio, type Measurement, type Photo } from './model';
import { message, useLedger } from './store';
import { Dropdown, Button, Choices, Columns, Copy, Field, Heading, Label, Meter, Notice, Panel, Row, Spread, Title, Trend, Value } from './ui';
import { id, libraryOf } from './workouts';

function numeric(value: string) { return /^\d+(\.\d+)?$/.test(value.trim()) ? Number(value) : value.trim() === '' ? 0 : NaN; }
export function CardioScreen() {
  const { data, change } = useLedger();
  const [activity, setActivity] = useState<Cardio['activity']>(activities[0]);
  const [intensity, setIntensity] = useState('Moderate');
  const [day, setDay] = useState(dayKey());
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const weight = [...data.measurements].sort((a, b) => b.day.localeCompare(a.day)).find((item) => item.weight)?.weight ?? data.profile?.weight ?? 0;
  const field = (key: string, label: string) => <Field key={key} label={label} value={fields[key] ?? ''} keyboardType="decimal-pad" maxLength={8} onChangeText={(value) => setFields((old) => ({ ...old, [key]: value }))} />;
  const treadmill = activity.includes('treadmill') || activity.includes('Treadmill');
  const resistance = ['Cycling', 'Elliptical', 'Rowing', 'Stair climber'].includes(activity);
  const value = (key: string) => numeric(fields[key] ?? '');
  const speed = value('speed');
  const incline = treadmill ? value('incline') : 0;
  const minutes = value('minutes');
  const distance = value('distance');
  const pace = distance > 0 ? minutes / distance : value('pace');
  const kcal = cardioCalories(activity, intensity, minutes, weight, speed, incline);
  function save(template: boolean) {
    const heart = value('heart'), level = resistance ? value('resistance') : 0;
    if (!validDay(day) || day > dayKey() || !(minutes > 0 && minutes <= 1440) || ![[speed, 150], [incline, 50], [distance, 1000], [heart, 250], [level, 100], [pace, 600]].every(([input, max]) => input >= 0 && input <= max)) {
      setError('Check the date and activity values. Duration must be between 1 and 1,440 minutes.'); return;
    }
    const entry = { id: id(), day, activity, intensity, minutes, speed, incline, distance, pace, heart, resistance: level, kcal };
    change((old) => template ? { ...old, cardioTemplates: [entry, ...old.cardioTemplates] } : { ...old, cardio: [entry, ...old.cardio] });
    setError(''); if (!template) setFields({});
  }
  return <>
    <Title>Cardio</Title><Copy>Record a session or reuse a saved setup.</Copy>
    <Panel><Heading>Activity</Heading>
      <Choices items={activities} value={activity} onChange={setActivity} />
      <Choices items={['Easy', 'Moderate', 'Hard']} value={intensity} onChange={setIntensity} />
      <Row>{field('minutes', 'Duration (min)')}<Field label="Date (YYYY-MM-DD)" value={day} onChangeText={setDay} maxLength={10} />{field('distance', 'Distance (km)')}{field('heart', 'Avg. heart rate')}</Row>
      <Row>{field('speed', 'Speed (km/h)')}{distance <= 0 && field('pace', 'Pace (min/km)')}{treadmill && field('incline', 'Incline (%)')}{resistance && field('resistance', 'Resistance')}</Row>
      <Copy>{weight ? 'Estimated expenditure · ' + (Number.isFinite(kcal) ? kcal : '—') + ' kcal' : 'Add a body weight to estimate expenditure.'}</Copy>
      <Notice text={error} /><Row><Button label="Log cardio" icon="checkmark" onPress={() => save(false)} /><Button label="Save as template" kind="secondary" onPress={() => save(true)} /></Row>
    </Panel>
    <Panel><Heading>Saved templates</Heading>{!data.cardioTemplates.length && <Copy>No cardio templates yet.</Copy>}
      {data.cardioTemplates.map((item) => <Spread key={item.id}><Copy>{item.activity} · {item.minutes} min</Copy><Button kind="secondary" label="Use" onPress={() => {
        setActivity(item.activity); setIntensity(item.intensity); setDay(dayKey());
        setFields(Object.fromEntries(['minutes', 'distance', 'speed', 'incline', 'pace', 'heart', 'resistance'].map((key) => [key, String(item[key as keyof Cardio])])));
      }} /></Spread>)}
    </Panel>
    <Panel><Heading>Cardio history</Heading>{!data.cardio.length && <Copy>No cardio logged yet.</Copy>}
      {data.cardio.slice().sort((a, b) => b.day.localeCompare(a.day)).map((item) => <Copy key={item.id}>{item.day} · {item.activity}{item.source === 'gps' ? ' (GPS)' : ''} · {decimal(item.minutes)} min{item.distance ? ' · ' + item.distance.toFixed(2) + ' km' : ''}{item.pace ? ' · ' + decimal(item.pace) + ' min/km' : ''}{item.steps !== undefined ? ' · ' + item.steps.toLocaleString() + ' steps' : ''}{item.kcal ? ' · ~' + item.kcal + ' kcal' : ''}</Copy>)}
    </Panel>
  </>;
}
export function Daily({ waterOnly = false }: { waterOnly?: boolean }) {
  const { data, change } = useLedger();
  const [day, setDay] = useState(dayKey());
  const [steps, setSteps] = useState('');
  const [water, setWater] = useState('');
  const [range, setRange] = useState('7 days');
  const [error, setError] = useState('');
  const today = dayKey();
  const deviceTotal = useTracking((state) => state.steps[today] ?? 0);
  const todaySteps = Math.max(activitySteps(data,today) ?? 0,deviceTotal);
  const waterTotal = data.water.filter((entry) => entry.day === today).reduce((sum, entry) => sum + entry.ml, 0);
  const goal = data.profile?.steps ?? 8000;
  const waterGoal = data.profile?.water ?? 2000;
  const length = range === '7 days' ? 7 : 30;
  const values = Array.from({ length }, (_, offset) => data.steps[daysAgo(length - 1 - offset)] ?? 0);
  const addWater = (ml: number) => {
    if (!Number.isInteger(ml) || ml < 1 || ml > 5000) { setError('Enter an amount from 1 to 5,000 mL.'); return; }
    change((old) => ({ ...old, water: [...old.water, { id: id(), day: today, ml }] })); setError(''); setWater('');
  };
  return <>
    <Title>{waterOnly ? 'Water intake' : 'Daily activity'}</Title>
    {!waterOnly && <PhoneSteps onUse={(count) => { setDay(today); setSteps(String(Math.max(count, activitySteps(data,today) ?? 0))); }} />}
    <Columns>
      {!waterOnly && <Panel fill><Heading>Steps</Heading><Value>{todaySteps.toLocaleString()}</Value><Copy>Daily goal {goal.toLocaleString()}</Copy><Meter value={todaySteps / goal} />
        <Row>{[500,1000].map((amount) => <Button key={amount} label={'+'+amount+' steps'} kind="secondary" onPress={() => {
          change((old) => ({...old,steps:{...old.steps,[today]:Math.min(200000,Math.max(activitySteps(old,today) ?? 0,deviceTotal)+amount)}}));
        }} />)}</Row>
        <Row><Field label="Date (YYYY-MM-DD)" value={day} onChangeText={(text) => { setDay(text); setSteps(''); }} maxLength={10} />
          <Field label="Total daily steps" value={steps} onChangeText={setSteps} keyboardType="number-pad" maxLength={6} /></Row>
        <Button label="Save steps" onPress={() => {
          const value = numeric(steps);
          if (!validDay(day) || day > today || !steps.trim() || !Number.isInteger(value) || value < 0 || value > 200000) { setError('Enter a valid date and a whole number from 0 to 200,000.'); return; }
          change((old) => ({ ...old, steps: { ...old.steps, [day]: value } })); setError('');
        }} />
      </Panel>}
      <Panel fill><Heading>Water</Heading><Value>{waterTotal.toLocaleString()} mL</Value><Copy>Daily goal {waterGoal.toLocaleString()} mL</Copy><Meter value={waterTotal / waterGoal} />
        <Row>{[250, 500, 750].map((ml) => <Button key={ml} label={'+' + ml + ' mL'} kind="secondary" onPress={() => addWater(ml)} />)}</Row>
        <Row><Field label="Custom amount (mL)" value={water} onChangeText={setWater} keyboardType="number-pad" maxLength={4} /><Button label="Add water" onPress={() => addWater(numeric(water))} /></Row>
      </Panel>
    </Columns><Notice text={error} />
    {!waterOnly && <Panel><Heading>Step history</Heading><Choices items={['7 days', '30 days']} value={range} onChange={setRange} />
      <Copy>Goal met on {values.filter((value) => value >= goal).length} of {length} days</Copy><Trend label="Daily steps" values={values} />
      {Object.entries(data.steps).filter(([date]) => date >= daysAgo(length - 1)).sort(([a], [b]) => b.localeCompare(a)).map(([date, value]) => <Copy key={date}>{date} · {value.toLocaleString()} steps</Copy>)}
    </Panel>}
  </>;
}

function ProgressImage({ photo, scope }: { photo: Photo; scope: string }) {
  const result = useQuery({
    queryKey: ['photo', scope, photo.id],
    queryFn: async () => {
      if (scope === 'guest') return local.get('photo-' + photo.id);
      const { data, error } = await backend!.storage.from('fitledger-progress').createSignedUrl(photo.path, 300);
      if (error) throw error;
      return data.signedUrl;
    },
    staleTime: 1000 * 240,
  });
  return <Panel fill><Label>{photo.day}</Label>{result.data ? <Image source={{ uri: result.data }} accessibilityLabel={'Progress photo from ' + photo.day} style={{ width: '100%', height: 230, borderRadius: 9 }} resizeMode="contain" /> : <Copy>{result.isError ? 'Photo could not be loaded.' : 'Loading photo…'}</Copy>}</Panel>;
}
export function Progress({ logInitially = false }: { logInitially?: boolean }) {
  const { data, change, scope } = useLedger();
  const [editing, setEditing] = useState(logInitially);
  const [range, setRange] = useState('30 days');
  const [section,setSection] = useState<typeof progressSections[number]>(logInitially ? 'Body weight' : 'Overview');
  const [customStart,setCustomStart] = useState(daysAgo(29));
  const [customEnd,setCustomEnd] = useState(dayKey());
  const [metric,setMetric] = useState('Waist');
  const [day, setDay] = useState(dayKey());
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const profile = data.profile;
  const imperial = profile?.units === 'Imperial';
  const customValid = validDay(customStart) && validDay(customEnd) && customStart <= customEnd && customEnd <= dayKey();
  const customSpan = customValid ? Math.round((Date.parse(customEnd)-Date.parse(customStart))/86400000)+1 : 0;
  const span = range === 'Today' ? 1 : range === '7 days' ? 7 : range === '90 days' ? 90 : range === 'Custom' && customSpan >= 1 && customSpan <= 366 ? customSpan : 30;
  const endDay = range === 'Custom' && customSpan >= 1 && customSpan <= 366 ? customEnd : dayKey();
  const dates = Array.from({length:span},(_,index) => daysAgo(span-1-index,new Date(endDay+'T12:00:00')));
  const body = section === 'Overview' || section === 'Body weight';
  const period = data.measurements.filter((item) => item.day >= dates[0] && item.day <= endDay).sort((a, b) => b.day.localeCompare(a.day));
  const weights = rollingWeights(data.measurements.filter((item) => item.day <= endDay));
  const latest = [...data.measurements].sort((a, b) => b.day.localeCompare(a.day)).find((entry) => entry.weight)?.weight ?? profile?.weight;
  const unit = weightUnit(profile);
  const measureUnit = imperial ? 'in' : 'cm';
  const fieldsList = [['weight', 'Weight (' + unit + ')'], ['waist', 'Waist (' + measureUnit + ')'], ['chest', 'Chest (' + measureUnit + ')'], ['arm', 'Arm (' + measureUnit + ')'], ['thigh', 'Thigh (' + measureUnit + ')'], ['fat', 'Body fat (%)']];
  const measurementKey = ({ Waist:'waist',Chest:'chest',Arm:'arm',Thigh:'thigh','Body fat':'fat' } as const)[metric as 'Waist'|'Chest'|'Arm'|'Thigh'|'Body fat'];
  const dateSeries = (getValue: (date:string) => number | null) => dates.map((date) => ({label:date.slice(5),value:getValue(date)}));
  const library = libraryOf(data);
  const sessions = data.workouts.filter((item) => item.finishedAt && item.day >= dates[0] && item.day <= endDay);
  async function upload() {
    if (!scope) return;
    setBusy(true); setError('');
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], exif: false, quality: 1 });
      if (picked.canceled) return;
      const original = picked.assets[0];
      const context = ImageManipulator.manipulate(original.uri);
      if (Math.max(original.width, original.height) > 1200) context.resize(original.width >= original.height ? { width: 1200 } : { height: 1200 });
      const image = await (await context.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: scope === 'guest' });
      const photoId = id();
      const path = scope + '/' + photoId + '.jpg';
      if (scope === 'guest') {
        if (!image.base64) throw new Error('Unable to read the selected image.');
        await local.set('photo-' + photoId, 'data:image/jpeg;base64,' + image.base64);
      } else {
        const bytes = await (await fetch(image.uri)).arrayBuffer();
        const { error: failure } = await backend!.storage.from('fitledger-progress').upload(path, bytes, { contentType: 'image/jpeg' });
        if (failure) throw failure;
      }
      if (useLedger.getState().scope === scope) {
        change((old) => ({ ...old, photos: [{ id: photoId, day: dayKey(), path }, ...old.photos] }));
      }
    } catch (reason) { setError(message(reason)); } finally { setBusy(false); }
  }
  const load = (entry: Measurement) => {
    setDay(entry.day);
    setFields(Object.fromEntries(fieldsList.map(([key]) => {
      const value = Number(entry[key as keyof Measurement]);
      const converted = key === 'weight' ? fromKg(value, profile) : key === 'fat' || !imperial ? value : value / 2.54;
      return [key, value ? String(Number(converted.toFixed(2))) : ''];
    })));
    setEditing(true);
  };
  return <>
    <Spread><Title>Progress</Title><Button label="Log measurements" icon="add" onPress={() => { setSection("Body weight"); setEditing(true); }} /></Spread>
    <Dropdown label="Progress view" items={progressSections} value={section} onChange={setSection} />
    <Choices items={['Today', '7 days', '30 days', '90 days', 'Custom']} value={range} onChange={setRange} />
    {range === "Custom" && <><Row><Field label="From (YYYY-MM-DD)" value={customStart} maxLength={10} onChangeText={setCustomStart} /><Field label="Through (YYYY-MM-DD)" value={customEnd} maxLength={10} onChangeText={setCustomEnd} /></Row>
      {(customSpan < 1 || customSpan > 366) && <Notice text="Choose dates through today with a range of up to 366 days. Showing the last 30 days." />}</>}
    {section === "Overview" && <><ProgressSummary data={data} library={library} dates={dates} /><Row><Button label="Export period summary" kind="secondary" onPress={() => {
      const report = summary(data,library,dates[0],endDay);
      void shareReport("fitledger-summary-"+endDay+".json",{from:dates[0],through:endDay,workouts:report.sessions.length,workingSets:report.workingSets,volumeKg:report.volume,muscles:report.muscle,nutrition:report.intake,foodDiaryDays:report.loggedDays,cardioMinutes:report.cardioMinutes,weightReadings:report.weighIns,recovery:report.recovery}).catch((error) => setError(message(error)));
    }} /></Row></>}
    {section === "Strength" && <StrengthProgress data={data} library={library} dates={dates} />}
    {section === "Nutrition" && <IntakeProgress data={data} dates={dates} />}
    {section === "Recovery" && <Recovery start={dates[0]} end={endDay} library={library} />}
    {body && <>
    <Columns><Panel fill><Label>Current weight</Label><Value>{latest ? decimal(fromKg(latest, profile)) + ' ' + unit : '—'}</Value><Copy>{profile ? 'Target ' + decimal(fromKg(profile.targetWeight, profile)) + ' ' + unit : 'Set your starting and target weight in Profile.'}</Copy></Panel>
      <Panel fill><Label>Change from starting weight</Label><Value>{latest && profile ? decimal(fromKg(latest - profile.weight, profile)) + ' ' + unit : '—'}</Value><Copy>{profile ? 'Start ' + decimal(fromKg(profile.weight, profile)) + ' ' + unit : 'Starting weight unavailable'}</Copy></Panel></Columns>
    {editing && <Panel><Heading>Log measurements</Heading><Row><Field label="Date (YYYY-MM-DD)" value={day} onChangeText={setDay} maxLength={10} /></Row>
      <Row>{fieldsList.map(([key, label]) => <Field key={key} label={label} value={fields[key] ?? ''} maxLength={8} keyboardType="decimal-pad" onChangeText={(value) => setFields((old) => ({ ...old, [key]: value }))} />)}</Row>
      <Row><Button label="Save measurements" onPress={() => {
        const existing = data.measurements.find((item) => item.day === day);
        const parsed = measurementSchema.safeParse({ day, ...Object.fromEntries(fieldsList.map(([key]) => {
          const value = numeric(fields[key] ?? '');
          return [key, key === 'weight' ? toKg(value, profile) : key === 'fat' || !imperial ? value : value * 2.54];
        })) });
        if (!parsed.success || day > dayKey()) { setError('Enter a valid date and at least one measurement within range.'); return; }
        change((old) => ({ ...old, measurements: [...old.measurements.filter((item) => item.day !== day), { id: existing?.id ?? id(), ...parsed.data }] }));
        setError(''); setFields({}); setEditing(false);
      }} /><Button kind="secondary" label="Cancel" onPress={() => { setEditing(false); setError(''); setFields({}); setDay(dayKey()); }} /></Row>
    </Panel>}
    </>}
    <Notice text={error} />
    {body && <Columns><Panel fill><Heading>Weight trend</Heading>
      <MetricsChart title="7-day rolling average" unit={unit} data={weights.filter((item) => item.day >= dates[0]).map((item) => ({label:item.day.slice(5),value:fromKg(item.value,profile)}))} target={profile ? fromKg(profile.targetWeight,profile) : undefined} />
      <MetricsChart title="Scale readings" unit={unit} data={[...period].reverse().filter((item) => item.weight > 0).map((item) => ({label:item.day.slice(5),value:fromKg(item.weight,profile)}))} />
    </Panel><Panel fill><Heading>Body measurements</Heading>
      <Choices items={['Waist','Chest','Arm','Thigh','Body fat']} value={metric} onChange={setMetric} />
      <MetricsChart title={metric} unit={measurementKey === 'fat' ? '%' : measureUnit} data={[...period].reverse().filter((item) => item[measurementKey] > 0).map((item) => ({
        label:item.day.slice(5),value:measurementKey !== 'fat' && imperial ? item[measurementKey]/2.54 : item[measurementKey],
      }))} />
    </Panel></Columns>}
    {(section === "Overview" || section === "Cardio" || section === "Activity") && <Columns><Panel fill><Heading>Movement</Heading>
      <MetricsChart title="Daily steps" unit="steps" target={profile?.steps} data={dateSeries((date) => activitySteps(data,date))} />
      <MetricsChart title="Cardio minutes" unit="min" data={dateSeries((date) => {
        const logs = data.cardio.filter((entry) => entry.day === date);
        return logs.length ? logs.reduce((sum,entry) => sum+entry.minutes,0) : null;
      })} />
    </Panel><Panel fill><Heading>Training load</Heading>
      <MetricsChart title="Volume per training day" unit={unit} data={dateSeries((date) => {
        const workouts = sessions.filter((item) => item.day === date);
        return workouts.length ? fromKg(workouts.reduce((sum,item) => sum+workoutStats(item,library).volume,0),profile) : null;
      })} />
      <MetricsChart title="Water logged" unit="mL" target={profile?.water} data={dateSeries((date) => {
        const logs = data.water.filter((entry) => entry.day === date);
        return logs.length ? logs.reduce((sum,entry) => sum+entry.ml,0) : null;
      })} />
    </Panel></Columns>}
    {["Cardio","Activity","Body weight"].includes(section) && <ImportedActivity data={data} dates={dates} section={section} />}
    {body && <Panel><Heading>Measurement log</Heading>{!period.length && <Copy>No measurements in this period.</Copy>}
      {period.map((entry) => <Spread key={entry.id}><Copy>{entry.day} · {fieldsList.filter(([key]) => Number(entry[key as keyof Measurement]) > 0).map(([key]) => {
        const value = Number(entry[key as keyof Measurement]);
        return key === 'weight' ? decimal(fromKg(value, profile)) + ' ' + unit : key === 'fat' ? decimal(value) + '% body fat' : key + ' ' + decimal(imperial ? value / 2.54 : value) + ' ' + measureUnit;
      }).join(' · ')}</Copy><Button label="Edit" kind="secondary" onPress={() => load(entry)} /></Spread>)}
    </Panel>}
    {body && <Panel><Spread><Heading>Private progress photos</Heading><Button label={busy ? 'Saving…' : 'Add photo'} icon="image-outline" disabled={busy} onPress={() => void upload()} /></Spread>
      <Copy>{data.photos.length ? 'Select up to two photos to compare.' : 'Your photo timeline is empty.'}</Copy>
      <Row>{data.photos.map((photo, index) => <Button key={photo.id} label={photo.day + ' · ' + (index + 1)} kind={selected.includes(photo.id) ? 'primary' : 'secondary'} onPress={() =>
        setSelected(selected.includes(photo.id) ? selected.filter((item) => item !== photo.id) : [...selected.slice(-1), photo.id])} />)}</Row>
      <Columns>{scope && selected.map((photoId) => {
        const photo = data.photos.find((item) => item.id === photoId);
        return photo && <ProgressImage key={photoId} photo={photo} scope={scope} />;
      })}</Columns>
    </Panel>}
  </>;
}
