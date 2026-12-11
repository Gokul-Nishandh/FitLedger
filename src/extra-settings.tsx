import { useState } from 'react';
import { Switch, View } from 'react-native';
import { healthKinds, reminderKinds, type Coaching, type HealthKind, type Reminder, type ReminderKind } from './coaching-data';
import { mergeHealth } from './fitness-insights';
import { healthSource, readHealth } from './health-service';
import { remindersSupported, scheduleReminders, cancelReminders, sendTestReminder } from './reminders';
import { message, useLedger } from './store';
import { Button, Choices, Copy, Disclosure, Dropdown, Field, Heading, Notice, Panel, Row, Spread, useColors } from './ui';

const days = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const clock = (hour:number,minute:number) => String(hour).padStart(2,'0')+':'+String(minute).padStart(2,'0');
const parseTime = (value:string) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value) ? value.split(':').map(Number) : null;
export function ExtraSettings() {
  const {data,change,dirty,error,storageError,conflict,syncing,sync} = useLedger();
  const prefs = data.coaching;
  const colors = useColors();
  const [section,setSection] = useState('');
  const [allergies,setAllergies] = useState(prefs.allergies.join(', '));
  const [notice,setNotice] = useState('');
  const [failure,setFailure] = useState('');
  const [importing,setImporting] = useState(false);
  const [reminderBusy,setReminderBusy] = useState(false);
  const [selection,setSelection] = useState<HealthKind[]>(prefs.healthPermissions);
  const [kind,setKind] = useState<ReminderKind>('Workout');
  const savedWorkout = prefs.reminders.find((item) => item.kind === 'Workout');
  const [time,setTime] = useState(() => savedWorkout ? clock(savedWorkout.hour,savedWorkout.minute) : '09:00');
  const [frequency,setFrequency] = useState<Reminder['frequency']>(() => savedWorkout?.frequency ?? 'Daily');
  const [weekday,setWeekday] = useState(() => days[(savedWorkout?.weekday ?? 2)-1]);
  const [quietStart,setQuietStart] = useState(prefs.quietHours ? String(prefs.quietHours.start) : '');
  const [quietEnd,setQuietEnd] = useState(prefs.quietHours ? String(prefs.quietHours.end) : '');
  const [low,setLow] = useState(String(prefs.targetRange.low));
  const [high,setHigh] = useState(String(prefs.targetRange.high));
  const source = healthSource();
  function update(fn: (old:Coaching)=>Coaching) {
    change((old) => ({...old,coaching:fn(old.coaching)}));
  }
  function toggle(name:string) { setSection(section === name ? '' : name);setNotice('');setFailure(''); }
  function chooseReminder(next: ReminderKind) {
    const existing = prefs.reminders.find((item) => item.kind === next);
    setKind(next);setTime(existing ? clock(existing.hour,existing.minute) : '09:00');
    setFrequency(existing?.frequency ?? (next === 'Weekly report' ? 'Weekly' : 'Daily'));setWeekday(days[(existing?.weekday ?? 2)-1]);
  }
  async function configure(reset = false) {
    if (reminderBusy) return;
    setNotice('');setFailure('');
    const parsed = parseTime(time);
    const readQuiet = (value:string) => /^\d{1,2}$/.test(value) && Number(value) < 24 ? Number(value) : null;
    const from = readQuiet(quietStart), to = readQuiet(quietEnd);
    if (!reset && !parsed && kind !== 'Personal record') { setFailure('Enter a time in 24-hour HH:MM format.'); return; }
    if (!reset && (quietStart || quietEnd) && (from === null || to === null || from === to)) { setFailure('Quiet hours need two different hours from 0 to 23.'); return; }
    const others = prefs.reminders.filter((item) => item.kind !== kind);
    const options = {...prefs,quietHours:!reset && from !== null && to !== null ? {start:from,end:to} : prefs.quietHours,
      reminders:reset ? others : [...others,{kind,hour:parsed?.[0] ?? 9,minute:parsed?.[1] ?? 0,frequency,weekday:days.indexOf(weekday)+1}]};
    if (!reset && !quietStart && !quietEnd) options.quietHours = null;
    setReminderBusy(true);
    const scope = useLedger.getState().scope;
    try {
      if (!options.reminders.length) await cancelReminders();
      else if (!await scheduleReminders(options,!reset) && !reset) { setFailure('Allow notifications in device settings to enable reminders.'); return; }
      if (useLedger.getState().scope !== scope) return;
      update((old) => ({ ...old, reminders:options.reminders, quietHours:options.quietHours }));
      setNotice(reset ? 'Reminder removed.' : 'Reminder saved for this device.');
    } catch (error) { setFailure(message(error)); }
    finally { setReminderBusy(false); }
  }
  async function testReminder() {
    if (reminderBusy) return;
    setReminderBusy(true);setNotice('');setFailure('');
    try {
      if (await sendTestReminder()) setNotice('Test sent. Check your notification tray.');
      else setFailure('Allow notifications in device settings, then send another test.');
    } catch (error) { setFailure(message(error)); }
    finally { setReminderBusy(false); }
  }
  async function importHealth() {
    if (!source || !selection.length || importing) return;
    setImporting(true);setNotice('');setFailure('');
    const scope = useLedger.getState().scope;
    try {
      const result = await readHealth(selection);
      if (useLedger.getState().scope !== scope) return;
      update((old) => ({...old,healthPermissions:result.permissions,health:mergeHealth(old.health,result.records,result.start,result.refreshed,result.source)}));
      setNotice(result.records.length ? result.records.length+' recent records imported.' : 'No recent records were returned. Check categories and system permissions.');
    } catch (error) { setFailure(message(error)); }
    finally { setImporting(false); }
  }
  return <Panel>
    <Heading>Preferences</Heading>
    <Disclosure label="Privacy and AI" expanded={section === 'privacy'} onPress={() => toggle('privacy')} />
    {section === 'privacy' && <View style={{gap:8}}>
      <Spread><Copy strong>Allow AI coaching</Copy><Switch accessibilityLabel="Allow AI coaching" value={prefs.aiConsent} onValueChange={(value) => update((old) => ({...old,aiConsent:value}))} trackColor={{true:colors.accent}} /></Spread>
      <Copy>Questions and limited fitness summaries go to OpenAI when you send a message. Photo and voice tools ask separately through their upload actions.</Copy>
      <Row><Field label="Allergies (comma-separated)" maxLength={180} value={allergies} onChangeText={setAllergies} />
      <Button label="Save allergies" kind="secondary" onPress={() => { update((old) => ({...old,allergies:[...new Set(allergies.split(',').map((item) => item.trim()).filter(Boolean))].slice(0,12)}));setNotice('Allergies saved.'); }} /></Row>
    </View>}
    <Disclosure label="Accessibility and language" expanded={section === 'access'} onPress={() => toggle('access')} />
    {section === 'access' && <><Spread><Copy strong>Reduce motion</Copy><Switch accessibilityLabel="Reduce motion" value={prefs.reduceMotion} onValueChange={(value) => update((old) => ({...old,reduceMotion:value}))} /></Spread>
      <Copy>Choose a language for the coach. The workout and diary screens use English.</Copy><Choices items={['English','தமிழ்'] as const} value={prefs.language} onChange={(value) => update((old) => ({...old,language:value}))} /></>}
    <Disclosure label="Training preferences" expanded={section === 'training'} onPress={() => toggle('training')} />
    {section === 'training' && <><Copy>Set a default working-set rep range for overload suggestions.</Copy><Row>
      <Field label="Minimum reps" value={low} keyboardType="number-pad" maxLength={2} onChangeText={setLow} />
      <Field label="Maximum reps" value={high} keyboardType="number-pad" maxLength={2} onChangeText={setHigh} />
      <Button label="Save rep range" kind="secondary" onPress={() => {
        if (!/^\d+$/.test(low) || !/^\d+$/.test(high) || Number(low) < 1 || Number(high) > 40 || Number(high) < Number(low)) {
          setFailure('Enter a valid range between 1 and 40 reps.'); return;
        }
        update((old) => ({...old,targetRange:{low:Number(low),high:Number(high)}}));setFailure('');setNotice('Rep range saved.');
      }} /></Row></>}
    <Disclosure label="Connected health services" detail={source ?? 'Installed mobile app'} expanded={section === 'health'} onPress={() => toggle('health')} />
    {section === 'health' && (source ? <>
      <Copy>Select the categories you want to read. Sync imports the last seven days into your FitLedger account. Import totals stay separate from manual cardio and calories.</Copy>
      {healthKinds.map((item) => <Spread key={item}><Copy>{item}</Copy><Switch accessibilityLabel={item} value={selection.includes(item)} onValueChange={(value) => {
        setSelection((old) => value ? [...old,item] : old.filter((entry) => entry !== item));
        if (!value) update((old) => ({...old,healthPermissions:old.healthPermissions.filter((entry) => entry !== item)}));
      }} /></Spread>)}
      <Row><Button label={importing ? 'Importing…' : 'Sync selected health data'} disabled={importing || !selection.length} onPress={() => void importHealth()} />
      {!!prefs.healthPermissions.length && <Button label="Disconnect health service" kind="secondary" disabled={importing} onPress={() => {
        setSelection([]);update((old) => ({...old,healthPermissions:[]}));setNotice('Disconnected. Manage system permissions in your health app.');
      }} />}</Row>
    </> : <Copy>FitLedger reads Health Connect on Android and Apple Health on iOS. The browser can display previously synced records.</Copy>)}
    <Disclosure label="Reminders" detail={prefs.reminders.length ? prefs.reminders.length + ' enabled' : undefined} expanded={section === 'reminders'} onPress={() => toggle('reminders')} />
    {section === 'reminders' && (remindersSupported() ? <>
      <Copy>Reminders use the device’s local time. A reminder during quiet hours moves to the end of those hours.</Copy>
      <Dropdown label="Reminder category" items={reminderKinds} value={kind} onChange={chooseReminder} />
      {kind !== 'Personal record' && <><Row><Field label="Reminder time (HH:MM)" value={time} maxLength={5} onChangeText={setTime} /></Row>
        <Choices items={['Daily','Weekly'] as const} value={frequency} onChange={setFrequency} />
        {frequency === 'Weekly' && <Dropdown label="Day of week" items={days} value={weekday} onChange={setWeekday} />}</>}
      <Row><Field label="Quiet hours start (0–23)" value={quietStart} maxLength={2} keyboardType="number-pad" onChangeText={setQuietStart} />
        <Field label="Quiet hours end (0–23)" value={quietEnd} maxLength={2} keyboardType="number-pad" onChangeText={setQuietEnd} /></Row>
      <Row><Button label={prefs.reminders.some((item) => item.kind === kind) ? 'Save reminder' : 'Enable reminder'} disabled={reminderBusy} onPress={() => void configure()} />
        {prefs.reminders.some((item) => item.kind === kind) && <Button label="Disable this reminder" kind="secondary" disabled={reminderBusy} onPress={() => void configure(true)} />}</Row>
      <Row><Button label="Send test notification" icon="notifications-outline" kind="secondary" disabled={reminderBusy} onPress={() => void testReminder()} /></Row>
      {prefs.reminders.length > 0 && <Copy>Enabled: {prefs.reminders.map((item) => item.kind).join(', ')}</Copy>}
    </> : <Copy>Local notifications are available in the installed Android and iOS apps.</Copy>)}
    <Disclosure label="Cloud sync" detail={conflict ? 'Needs your review' : syncing ? 'Syncing…' : storageError ? 'Device storage error' : dirty ? 'Changes pending' : error ? 'Connection unavailable' : 'No pending changes'} expanded={section === 'sync'} onPress={() => toggle('sync')} />
    {section === 'sync' && <Row><Button label="Sync now" kind="secondary" disabled={syncing || conflict} onPress={() => void sync()} /></Row>}
    <Notice text={failure} />{!!notice && <Copy strong>{notice}</Copy>}
  </Panel>;
}
