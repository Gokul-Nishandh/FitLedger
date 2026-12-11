import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { hasDeviceSteps } from './device-tracking';
import { cardioCalories, dayKey, decimal, type Cardio } from './model';
import { Poster } from './poster';
import { useLedger } from './store';
import { activityMetrics, clockText, type OutdoorMode } from './tracking-math';
import { clearOutdoor, outdoorSeconds, pauseOutdoor, setStepTracking, startOutdoor, useTracking } from './use-tracking';
import { Button, Copy, Heading, Icon, Label, Notice, Panel, Row, Sheet, Spread, Title, Value, tactile, useColors } from './ui';

const modes = [['Running', 'walk-outline'], ['Cycling', 'bicycle-outline'], ['Outdoor walking', 'footsteps-outline']] as const;

export function PhoneSteps({ onUse }: { onUse: (total: number) => void }) {
  const count = useTracking((state) => state.steps[dayKey()] ?? 0);
  const { enabled, sensorReady, stepError } = useTracking();
  return <Panel>
    <Spread><Heading>Phone steps</Heading><Label>{sensorReady ? 'Counting' : enabled && !stepError ? 'Connecting' : 'Off'}</Label></Spread>
    <Value>{count.toLocaleString()}</Value>
    <Copy>{hasDeviceSteps ? 'Counts steps while FitLedger is open. Your device total is separate from your manual entry.' : 'Open the Android or iOS app to use your phone’s motion sensor.'}</Copy>
    <Notice text={stepError} />
    <Row>
      {hasDeviceSteps && <Button kind="secondary" label={stepError && enabled ? 'Retry sensor' : enabled ? 'Turn off phone steps' : 'Enable phone steps'}
        onPress={() => {
          if (stepError && enabled) { setStepTracking(false); setTimeout(() => setStepTracking(true), 0); }
          else setStepTracking(!enabled);
        }} />}
      {count > 0 && <Button kind="secondary" label="Use device total" onPress={() => onUse(count)} />}
    </Row>
  </Panel>;
}

export function Outdoor({ onManual, onDaily }: { onManual: () => void; onDaily: () => void }) {
  const { draft, gpsError, signal, enabled, lastFixAt, sensorReady, stepError } = useTracking();
  const data = useLedger((state) => state.data);
  const change = useLedger((state) => state.change);
  const [mode, setMode] = useState<OutdoorMode>('Running');
  const [time, setTime] = useState(Date.now());
  const [discard, setDiscard] = useState(false);
  const [saved, setSaved] = useState('');
  const c = useColors();
  const active = draft?.started != null;
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setTime(Date.now()), 500);
    return () => clearInterval(timer);
  }, [active]);
  const seconds = draft ? outdoorSeconds(draft, time) : 0;
  const metrics = activityMetrics(draft?.metres ?? 0, seconds);
  const lostSignal = lastFixAt !== null && time - lastFixAt > 15000;
  const hasDistance = !!draft && draft.metres >= 5 && seconds >= 1;
  const signalLabel = !active ? 'Paused' : lostSignal ? 'GPS signal weak' : signal === 'ready' ? 'GPS connected' : 'Finding GPS…';
  const history = data.cardio.filter((entry) => entry.source === 'gps').slice(0, 6);
  function save() {
    const current = useTracking.getState().draft;
    if (!current || current.id !== draft?.id || current.metres < 5) return;
    const duration = outdoorSeconds(current);
    if (duration < 1) return;
    const minutes = duration / 60;
    const measured = activityMetrics(current.metres,duration);
    const startingWeight = [...data.measurements].sort((a,b) => b.day.localeCompare(a.day)).find((item) => item.weight)?.weight ?? data.profile?.weight ?? 0;
    const record: Cardio = {
      id: current.id, day: current.day, activity: current.mode, minutes, speed: measured.speed, distance: measured.distance, pace: measured.pace,
      incline: 0, heart: 0, resistance: 0, intensity: 'Moderate', source: 'gps',
      kcal: cardioCalories(current.mode, 'Moderate', minutes, startingWeight, measured.speed),
      steps:current.stepSensor ? current.steps : undefined,
    };
    change((old) => old.cardio.some((item) => item.id === record.id) ? old : ({ ...old, cardio: [record, ...old.cardio] }));
    clearOutdoor();
    setSaved(current.mode + ' saved.');
  }

  return <>
    <Title>Track</Title>
    {!draft && <Poster image="outdoors" title="Out in motion." detail="Record a run, ride or walk with GPS." compact />}
    {!draft && <View style={{ flexDirection:'row', flexWrap:'wrap', gap:8 }}>{modes.map(([value, icon]) => <Pressable key={value}
      accessibilityRole="button" accessibilityState={{ selected: mode === value }} onPress={() => { tactile(); setMode(value); }}
      style={({ pressed }) => ({ flexGrow:1, minHeight:58, borderRadius:15, borderWidth:1, borderColor:mode === value ? c.accent : c.line,
        backgroundColor:mode === value ? c.primary : c.surface, alignItems:'center', justifyContent:'center', gap:4, paddingHorizontal:8, opacity:pressed ? 0.8 : 1 })}>
      <Icon name={icon} color={mode === value ? c.ink : c.accent} /><Text style={{ color:mode === value ? c.ink : c.text, fontSize:12, fontWeight:'700' }}>{value}</Text>
    </Pressable>)}</View>}
    {draft ? <Panel>
      <Spread><Heading>{draft.mode}</Heading><View accessibilityLiveRegion="polite"><Label>{signalLabel}</Label></View></Spread>
      <Text style={{ color:c.text, fontFamily:'FitDisplay', fontVariant:['tabular-nums'], fontSize:66, lineHeight:68 }}>{clockText(seconds)}</Text>
      <View style={{ flexDirection:'row', flexWrap:'wrap', columnGap:24, rowGap:10 }}>
        <View><Label>Distance</Label><Value>{metrics.distance.toFixed(2)} km</Value></View>
        <View><Label>{draft.mode === 'Cycling' ? 'Avg. speed' : 'Avg. pace'}</Label><Value>{draft.mode === 'Cycling' ? decimal(metrics.speed) + ' km/h' : metrics.pace ? clockText(metrics.pace * 60) + ' /km' : '—'}</Value></View>
        {draft.mode !== 'Cycling' && <View><Label>Session steps</Label><Value>{draft.stepSensor ? draft.steps.toLocaleString() : '—'}</Value></View>}
      </View>
      <Notice text={gpsError} />
      {active && !gpsError && (lostSignal || signal === 'searching') && <Copy>Wait for a clear GPS fix outdoors. Distance updates once the signal is accurate.</Copy>}
      {active && draft.mode !== 'Cycling' && enabled && <Notice text={stepError} />}
      {active && !stepError && draft.mode !== 'Cycling' && enabled && !sensorReady && <Copy>Connecting to the phone’s step sensor…</Copy>}
      {!active && !gpsError && <Copy>Resume to continue using GPS. FitLedger pauses recording when the app leaves the foreground.</Copy>}
      <Row>
        <Button label={active ? 'Pause tracking' : 'Resume tracking'} icon={active ? 'pause' : 'play'} onPress={() => { setTime(Date.now()); if (active) pauseOutdoor(); else startOutdoor(); }} />
        {(!active || hasDistance) && <Button label={active ? 'Finish and save' : 'Save activity'} kind="secondary" disabled={!hasDistance} onPress={save} />}
        {!active && <Button label="Discard activity" kind="danger" onPress={() => setDiscard(true)} />}
      </Row>
    </Panel> : <>
      <Button label="Start GPS tracking" icon="navigate-outline" onPress={() => { setSaved(''); setTime(Date.now()); startOutdoor(mode); }} />
      <Copy>Keep FitLedger open during your session. The phone app keeps the screen awake while recording.</Copy>
      {mode !== 'Cycling' && hasDeviceSteps && !enabled && <Button label="Enable phone steps for this session" icon="footsteps-outline" kind="secondary" onPress={() => setStepTracking(true)} />}
    </>}
    {!!saved && <Copy strong>{saved}</Copy>}
    <Row><Button label="Log cardio manually" icon="add" kind="secondary" onPress={onManual} />
      <Button label="Daily step counter" icon="footsteps-outline" kind="secondary" onPress={onDaily} /></Row>
    {!!history.length && <Panel><Heading>Recent GPS sessions</Heading>{history.map((item) => <Spread key={item.id}>
      <View><Copy strong>{item.activity}</Copy><Copy>{item.day}{item.steps === undefined ? '' : ' · ' + item.steps.toLocaleString() + ' steps'}</Copy></View>
      <Copy strong>{item.distance.toFixed(2)} km · {clockText(item.minutes * 60)}</Copy>
    </Spread>)}</Panel>}
    {discard && <Sheet title="Discard GPS activity?" onClose={() => setDiscard(false)}><Copy>The unsaved distance and session time will be removed.</Copy>
      <Button label="Discard this recording" kind="danger" onPress={() => { clearOutdoor(); setDiscard(false); }} />
    </Sheet>}
  </>;
}
