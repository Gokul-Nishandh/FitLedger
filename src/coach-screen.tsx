import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { backend } from './backend';
import { adaptiveEnergy, activitySteps, macroBalance, mealSuggestions, summary } from './fitness-insights';
import { dayKey, daysAgo, type Exercise } from './model';
import { meals, snapshot, tally } from './nutrition-model';
import { useLedger, message } from './store';
import { Button, Choices, Copy, Disclosure, Dropdown, Field, Heading, Notice, Panel, Row, Sheet, Spread, Title, useColors } from './ui';
import { libraryOf } from './workouts';
import type { RecoveryEntry } from './coaching-data';

type Turn = {role:'user'|'assistant';text:string};
const prompts = ['Summarize the last 7 days', 'How much protein is left today?', 'Compare the last month of training'];
export function Coach({ onSettings }: { onSettings: () => void }) {
  const {data, dirty} = useLedger();
  const [question,setQuestion] = useState('');
  const [turns,setTurns] = useState<Turn[]>([]);
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [available,setAvailable] = useState<boolean | null>(null);
  const [range,setRange] = useState('Week');
  const [adaptive,setAdaptive] = useState(false);
  const colors = useColors();
  const tamil = data.coaching.language === 'தமிழ்';
  useEffect(() => {
    if (!backend) return;
    let active = true;
    void backend.functions.invoke('fitness-coach',{body:{action:'status'}}).then(({data,error}) => {
      if (active) setAvailable(!error && data?.enabled === true);
    }).catch(() => { if (active) setAvailable(false); });
    return () => { active = false; };
  },[]);
  const day = dayKey();
  const period = range === 'Today' ? 0 : range === 'Week' ? 6 : 29;
  const figures = summary(data,libraryOf(data),daysAgo(period),day);
  const macros = macroBalance(data,day);
  const energy = adaptive ? adaptiveEnergy(data) : null;
  async function send() {
    const text = question.trim();
    if (!backend || !data.coaching.aiConsent || available !== true || text.length < 3 || busy) return;
    setBusy(true); setError('');
    try {
      const result = await backend.functions.invoke('fitness-coach',{body:{
        question:text, day, consent:true, history:turns.slice(-4),language:tamil ? 'ta' : 'en',
      },signal:AbortSignal.timeout(28000)});
      if (result.error) {
        const context = 'context' in result.error ? result.error.context : null;
        const item = context instanceof Response ? await context.json().catch(() => null) : null;
        throw new Error(item?.error ?? 'The coach could not reply. Check your connection or view the summary below.');
      }
      if (typeof result.data?.answer !== 'string') throw new Error('The coach returned an invalid reply.');
      setTurns((old) => [...old,{role:'user',text},{role:'assistant',text:result.data.answer}].slice(-12) as Turn[]);
      setQuestion('');
    } catch (error) { setError(message(error)); }
    finally { setBusy(false); }
  }
  return <>
    <Title>{tamil ? 'பயிற்சி உதவியாளர்' : 'Coach'}</Title>
    <Heading>{tamil ? 'உங்கள் பதிவுகள்' : 'Your training summary'}</Heading>
    <Choices items={['Today','Week','Month']} value={range} onChange={setRange} />
    <Copy>{figures.sessions.length} workouts · {figures.workingSets} working sets · {figures.cardioMinutes} cardio min</Copy>
    <Copy>{figures.loggedDays} food diary days · {figures.weighIns.length} weigh-ins · {figures.recovery.length} recovery entries</Copy>
    {Object.entries(figures.muscle).sort((a,b) => b[1]-a[1]).slice(0,4).map(([muscle,sets]) => <Spread key={muscle}><Copy>{muscle}</Copy><Copy strong>{sets} working sets</Copy></Spread>)}
    <Panel><Heading>Today’s targets</Heading><Copy>
      {macros.remaining.protein == null ? 'Set a protein target and log complete nutrition values.' : tally('protein',macros.remaining.protein) + ' g protein remaining.'}{' '}
      {activitySteps(data,day) !== null ? (activitySteps(data,day) ?? 0).toLocaleString() + ' steps.' : 'No steps logged.'}
    </Copy></Panel>
    <Disclosure label="Estimated maintenance calories" expanded={adaptive} onPress={() => setAdaptive(!adaptive)} />
    {energy && <View style={{ gap:8 }}><Copy strong>{energy.estimate === null ? 'Estimate unavailable' : energy.estimate + ' kcal/day · approximate'}</Copy>
      <Copy>{energy.reason}</Copy><Copy>{energy.intakeDays} intake days · {energy.weightDays} weigh-in days · {energy.activity.workouts} workouts · {energy.activity.cardioMinutes} cardio min</Copy>
      {energy.activity.stepDays > 0 && <Copy>{energy.activity.dailySteps.toLocaleString()} mean steps on {energy.activity.stepDays} recorded days</Copy>}
    </View>}
    <Panel><Heading>Ask the AI coach</Heading>
      {!backend || available === false ? <Copy>AI coaching needs an online provider. Your training summary remains available.</Copy> :
        !data.coaching.aiConsent ? <><Copy>With your permission, the coach sends your question and limited fitness summaries to OpenAI.</Copy><Row><Button label="AI privacy settings" kind="secondary" onPress={onSettings} /></Row></> :
        <><Copy>Your coaching chat stays on this screen. The coach uses synced records.{dirty ? ' Some entries are still waiting to sync.' : ''}</Copy>
          <Choices items={prompts} value={question} onChange={setQuestion} />
          {turns.map((turn,index) => <View key={index} style={{backgroundColor:turn.role === 'user' ? colors.raised : colors.surface,padding:12,borderRadius:12}}>
            <Copy strong>{turn.role === 'user' ? 'You' : 'FitLedger'}</Copy><Text selectable style={{color:colors.text,lineHeight:22}}>{turn.text}</Text>
          </View>)}
          <Row><Field label="Ask about your training" multiline maxLength={400} value={question} onChangeText={setQuestion} /></Row>
          <Row><Button label={busy ? 'Checking your records…' : 'Send to coach'} disabled={busy || available !== true || question.trim().length < 3} onPress={() => void send()} />
            {turns.length > 0 && <Button label="Clear chat" kind="secondary" disabled={busy} onPress={() => setTurns([])} />}</Row>
        </>}
      <Notice text={error} />
    </Panel>
  </>;
}

export function SuggestedMeals({ day, categories, onSaved }: { day:string; categories:string[]; onSaved:(meal:string)=>void }) {
  const {data,change} = useLedger();
  const [open,setOpen] = useState(false);
  const [selected,setSelected] = useState<ReturnType<typeof mealSuggestions>[number]>();
  const [meal,setMeal] = useState('Dinner');
  const suggestions = open ? mealSuggestions(data,day) : [];
  return <>
    <Disclosure label="Meal suggestions" expanded={open} onPress={() => setOpen(!open)} />
    {open && (suggestions.length === 0 ? <Copy>{data.coaching.allergies.length ? 'Suggestions are paused because recipe data cannot verify allergens. Use your verified foods and recipes.' :
      'No catalog matches for your recorded preferences and remaining targets.'}</Copy> : suggestions.map((item) => <Panel key={item.food.id}>
      <Spread><View style={{flex:1,minWidth:0}}><Copy strong>{item.food.name}</Copy><Copy>{item.grams} g · {tally('kcal',item.values.kcal)} kcal · {tally('protein',item.values.protein)} g protein</Copy></View>
        <Button label={'Review '+item.food.name} kind="secondary" onPress={() => setSelected(item)} /></Spread>
    </Panel>))}
    {selected && <Sheet title="Review meal suggestion" onClose={() => setSelected(undefined)}>
      <Heading>{selected.food.name}</Heading><Copy>{selected.grams} g · reference nutrition from {selected.food.source}. Ingredients and portions can vary.</Copy>
      <Dropdown label="Meal" items={categories.length ? categories : meals} value={meal} onChange={setMeal} />
      <Button label="Add suggested food" onPress={() => {
        const entry = {...snapshot(selected.food,selected.grams),meal,day};
        change((old) => ({...old,nutrition:{...old.nutrition,entries:[...old.nutrition.entries,entry]}}));
        setSelected(undefined); onSaved(meal);
      }} />
    </Sheet>}
  </>;
}

const fields = [
  ['sleep','Sleep (hours)',1,24], ['quality','Sleep quality (1–5)',1,5], ['restingHeart','Resting heart rate (bpm)',25,220],
  ['soreness','Soreness (1–5)',1,5], ['energy','Energy (1–5)',1,5],
] as const;
export function Recovery({ start, end, library }: {start:string;end:string;library:Exercise[]}) {
  const {data,change} = useLedger();
  const today = dayKey();
  const old = data.coaching.recovery.find((item) => item.id === today);
  const [editing,setEditing] = useState(false);
  const [draft,setDraft] = useState<Partial<Record<typeof fields[number][0],string>>>({});
  const [error,setError] = useState('');
  const {recovery,workingSets} = summary(data,library,start,end);
  const sleepers = recovery.filter((item) => item.sleep !== null);
  const imported = data.coaching.health.filter((item) => item.kind === 'Sleep' && item.day >= start && item.day <= end);
  function save() {
    const values = fields.map(([key,,min,max]) => {
      const value = draft[key]?.trim().replace(',','.');
      const parsed = value ? Number(value) : null;
      return [key,parsed,parsed === null || (parsed >= min && parsed <= max && (key === 'sleep' || Number.isInteger(parsed)))] as const;
    });
    if (values.some(([, ,valid]) => !valid) || !values.some(([,value]) => value !== null)) { setError('Enter at least one value within its displayed range.'); return; }
    const entry = {id:today,day:today,...Object.fromEntries(values.map(([key,value]) => [key,value]))} as RecoveryEntry;
    change((old) => ({...old,coaching:{...old.coaching,recovery:[...old.coaching.recovery.filter((item) => item.id !== today),entry]}}));
    setEditing(false);
  }
  return <Panel><Spread><Heading>Recovery</Heading><Button label="Log recovery" onPress={() => {
    setDraft(Object.fromEntries(fields.map(([key]) => [key,old?.[key] == null ? '' : String(old[key])]))); setError(''); setEditing(true);
  }} /></Spread>
    {!recovery.length ? <Copy>No manual recovery entries in this period.</Copy> : <Copy>{recovery.length} manual check-ins · {workingSets} working sets</Copy>}
    {sleepers.length > 0 && <Copy>Mean self-reported sleep: {(sleepers.reduce((sum,item) => sum+(item.sleep ?? 0),0)/sleepers.length).toFixed(1)} h</Copy>}
    {imported.length > 0 && <Copy>{imported.length} imported sleep summaries. Imported and manual totals remain separate.</Copy>}
    {recovery.sort((a,b) => b.day.localeCompare(a.day)).slice(0,10).map((entry) => <View key={entry.id}><Copy strong>{entry.day}</Copy><Copy>{fields.flatMap(([key,label]) => entry[key] == null ? [] : [label + ': ' + entry[key]]).join(' · ')}</Copy></View>)}
    {editing && <Sheet title="Today’s recovery" onClose={() => setEditing(false)}>
      <Copy>All fields are optional. Higher scores indicate more soreness, higher energy, or better sleep quality.</Copy>
      <Row>{fields.map(([key,label]) => <Field key={key} label={label} keyboardType="decimal-pad" maxLength={5} value={draft[key] ?? ''} onChangeText={(value) => setDraft((old) => ({...old,[key]:value}))} />)}</Row>
      <Notice text={error} /><Row><Button label="Save recovery" onPress={save} />
      {old && <Button label="Clear today’s check-in" kind="danger" onPress={() => {
        change((old) => ({...old,coaching:{...old.coaching,recovery:old.coaching.recovery.filter((item) => item.id !== today)}})); setEditing(false);
      }} />}</Row>
    </Sheet>}
  </Panel>;
}
