import { useState } from 'react';
import { backend } from './backend';
import { progression } from './fitness-insights';
import { dayKey, cardioCalories, decimal, fromKg, toKg, weightUnit, type Exercise, type SetEntry } from './model';
import { VoiceInput } from './meal-scanner';
import { useLedger } from './store';
import { Button, Copy, Disclosure, Field, Notice, Row, Sheet } from './ui';
import { parseWorkout, type WorkoutDraft } from './voice-workout';
import { uuid } from './uuid';
import { exercises } from './exercises';

export function QuickWorkout({ onClose, onActive }: {onClose:()=>void;onActive:()=>void}) {
  const {data,change} = useLedger();
  const [text,setText] = useState('');
  const [draft,setDraft] = useState<WorkoutDraft>();
  const [useVoice,setUseVoice] = useState(false);
  const [error,setError] = useState('');
  const [reviewId,setReviewId] = useState('');
  const library = [...exercises,...data.custom];
  const title = draft?.kind === 'strength' ? library.find((item) => item.id === draft.exerciseId)?.name : draft?.activity;
  function save() {
    if (!draft || !reviewId) return;
    const today = dayKey();
    if (draft.kind === 'cardio') {
      change((old) => old.cardio.some((item) => item.id === reviewId) ? old : ({ ...old, cardio:[...old.cardio,{
        id:reviewId,day:today,activity:draft.activity,minutes:draft.minutes,speed:draft.speed,incline:draft.incline,
        distance:draft.speed*draft.minutes/60,pace:draft.speed ? 60/draft.speed : 0,heart:0,resistance:0,intensity:'Moderate',
        kcal:old.profile?.weight ? cardioCalories(draft.activity,'Moderate',draft.minutes,old.profile.weight,draft.speed,draft.incline) : 0,
      }] }));
      onClose();
      return;
    }
    const current = useLedger.getState().data.active;
    if (current?.runningSet) { setError('Complete or cancel the running set before logging another.'); return; }
    const row = current?.exercises.find((item) => item.exerciseId === draft.exerciseId);
    const oldSet = draft.set === null ? null : row?.sets[draft.set-1];
    if (draft.set !== null && !oldSet && draft.set !== (row?.sets.length ?? 0)+1) { setError('That set number is out of order. Edit the spoken entry or add the earlier sets first.'); return; }
    if (oldSet?.done) { setError('That set was already completed. Edit it in your workout.'); return; }
    const set: SetEntry = {id:oldSet?.id ?? reviewId,weight:String(draft.weight),reps:String(draft.reps),seconds:'',effort:'',effortScale:'RPE',kind:'Working',done:true};
    change((old) => {
      const active = old.active ?? {id:uuid(),name:'Quick workout',day:today,startedAt:Date.now(),pausedMs:0,notes:'',exercises:[]};
      if (active.exercises.some((item) => item.sets.some((entry) => entry.id === set.id && entry.done))) return old;
      const exercises = row ? active.exercises.map((item) => item.id !== row.id ? item :
        {...item,sets:oldSet ? item.sets.map((entry) => entry.id === oldSet.id ? set : entry) : [...item.sets,set]}) :
        [...active.exercises,{id:uuid(),exerciseId:draft.exerciseId,notes:'',group:'',sets:[set]}];
      return {...old,active:{...active,exercises}};
    });
    onActive();
  }
  return <Sheet title="Quick workout log" onClose={onClose}>
    <Copy>Type “Bench press, 60 kilograms, 12 reps” or “Treadmill, speed five, incline twelve, forty minutes.”</Copy>
    {backend && <Disclosure label="Use microphone" detail="Sends your recording for transcription" expanded={useVoice} onPress={() => setUseVoice(!useVoice)} />}
    {useVoice && <VoiceInput target="workout description" onText={(value) => {setText(value);setDraft(undefined);}} />}
    <Row><Field label="Workout description" value={text} maxLength={400} multiline onChangeText={(value) => {setText(value);setDraft(undefined);setError('');}} /></Row>
    <Button label="Review workout entry" disabled={!text.trim()} onPress={() => {
      const parsed = parseWorkout(text,library,data.profile);
      setDraft(parsed ?? undefined); setReviewId(uuid()); setError(parsed ? '' : 'Use an exercise name, weight with units and reps, or a cardio type and duration. Review spelling and try again.');
    }} />
    {draft && <><Copy strong>{title}</Copy><Copy>{draft.kind === 'strength' ?
      decimal(fromKg(draft.weight,data.profile))+' '+weightUnit(data.profile)+' · '+draft.reps+' reps'+(draft.set ? ' · Set '+draft.set : '') :
      draft.minutes+' min · '+draft.speed+' km/h · '+draft.incline+'% incline'}</Copy>
      <Button label="Confirm workout entry" onPress={save} /></>}
    <Notice text={error} />
  </Sheet>;
}

export function SetSuggestion({exercise,onApply}: {exercise:Exercise;onApply:(values:{weight:string;reps:string})=>void}) {
  const {data,change} = useLedger();
  const [open,setOpen] = useState(false);
  const [weight,setWeight] = useState('');
  const [reps,setReps] = useState('');
  const [error,setError] = useState('');
  const suggestion = progression(data,exercise);
  const old = data.coaching.progression.find((item) => item.id === exercise.id && item.session === suggestion?.session);
  if (!suggestion || old?.status === 'dismissed') return null;
  function save(status: 'accepted'|'dismissed') {
    if (!suggestion) return;
    const kilograms = toKg(Number(weight),data.profile), count = Number(reps);
    if (status === 'accepted' && (!weight.trim() || !Number.isFinite(kilograms) || kilograms < 0 || kilograms > 700 ||
      !Number.isInteger(count) || count < 1 || count > 200)) { setError('Enter a valid weight and 1–200 reps.'); return; }
    if (status === 'accepted') onApply({weight:String(Number(kilograms.toFixed(2))),reps:String(count)});
    change((old) => ({...old,coaching:{...old.coaching,progression:[...old.coaching.progression.filter((entry) => entry.id !== exercise.id),
      {id:exercise.id,session:suggestion.session,status,weight:status === 'accepted' ? kilograms : suggestion.weight,reps:status === 'accepted' ? count : suggestion.reps}]}}));
    setOpen(false);
  }
  return <>
    <Disclosure label="Next-set suggestion" detail={old ? 'Previously applied' : suggestion.action} expanded={open} onPress={() => {
      if (!open) { setWeight(decimal(fromKg(old?.weight ?? suggestion.weight,data.profile)).replace(/,/g,'')); setReps(String(old?.reps ?? suggestion.reps));setError(''); }
      setOpen(!open);
    }} />
    {open && <><Copy>{suggestion.reason}</Copy><Row>
      <Field label={'Suggested weight ('+weightUnit(data.profile)+')'} value={weight} keyboardType="decimal-pad" onChangeText={setWeight} />
      <Field label="Suggested reps" value={reps} keyboardType="number-pad" onChangeText={setReps} />
    </Row><Notice text={error} /><Row><Button label="Apply to next set" onPress={() => save('accepted')} />
      <Button label="Dismiss suggestion" kind="secondary" onPress={() => save('dismissed')} /></Row></>}
  </>;
}
