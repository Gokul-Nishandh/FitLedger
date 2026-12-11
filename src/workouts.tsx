import { notifyPersonalRecord } from './reminders';
import { SetSuggestion } from './workout-assist';
import { uuid } from './uuid';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { exercises, equipmentOptions, muscles } from './exercises';
import { ExerciseDetails } from './exercise-details';
import { guideFor, starterPicks } from './exercise-guides';
import { dayKey, daysAgo, decimal, elapsed, fromKg, records, setKinds, splits, toKg, validDay, weekdays, weightUnit, workoutStats, type Exercise, type Ledger, type SetEntry, type Template, type Workout } from './model';
import { message, useLedger } from './store';
import { requestRestAlerts, setRestAlert } from './rest-alert';
import { MetricsChart } from './metrics-chart';
import { TrainingFigures, trainingTotals, WorkoutReveal } from './training-overview';
import { clockText } from './tracking-math';
import type { FormExercise } from './pose-model';
import { Button, Choices, Columns, Copy, Disclosure, Dropdown, Field, Heading, IconButton, Label, Meter, Notice, Panel, Row, Sheet, Spread, Title, Trend, Value, useColors } from './ui';

export const id = uuid;
export const libraryOf = (data: Ledger) => [...exercises, ...data.custom];
export function startWorkout(template?: Template, fromHistory?: Workout) {
  const store = useLedger.getState();
  if (store.data.active) return;
  const workout: Workout = {
    id: id(), name: fromHistory?.name ?? template?.name ?? 'Free workout', templateId: fromHistory?.templateId ?? template?.id, day: dayKey(),
    startedAt: Date.now(), pausedMs: 0, notes: '', exercises: [],
  };
  workout.exercises = fromHistory ? fromHistory.exercises.filter((row) => row.sets.some((set) => set.done)).map((row) => ({
    ...row, id: id(), sets: row.sets.filter((set) => set.done).map((set) => ({ ...set, id: id(), done: false, measuredSeconds: undefined })),
  })) : (template?.exercises ?? []).map((exerciseId) => createRow(store.data, exerciseId));
  store.change((data) => ({ ...data, active: workout }));
}
function blankSet(): SetEntry {
  return { id: id(), weight: '', reps: '', seconds: '', effort: '', effortScale: 'RPE', kind: 'Working', done: false };
}
const guidedSquats = new Set(['Air Squat', 'Back Squat', 'Front Squat', 'Goblet Squat', 'Box Squat', 'Zercher Squat']);
function cameraExercise(exercise: Exercise | undefined): FormExercise | undefined {
  if (!exercise) return undefined;
  if (guidedSquats.has(exercise.name)) return 'Squat';
  if (exercise.name === 'Push-up' || exercise.name === 'Diamond Push-up') return 'Push-up';
  if (exercise.muscle === 'Biceps' && exercise.name.endsWith('Curl')) return 'Bicep curl';
}
export type CameraSetTarget = { workoutId: string; rowId: string; setId: string; exercise: FormExercise };
function previous(data: Ledger, exerciseId: string) {
  return [...data.workouts].sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0))
    .flatMap((workout) => workout.exercises).find((row) => row.exerciseId === exerciseId && row.sets.some((set) => set.done));
}
function createRow(data: Ledger, exerciseId: string) {
  const prior = previous(data, exerciseId)?.sets.filter((set) => set.done);
  return { id: id(), exerciseId, notes: '', group: '', sets: prior?.map((set) => ({ ...set, id: id(), done: false, measuredSeconds: undefined })) ?? [blankSet()] };
}
function move<T>(items: T[], index: number, direction: number) {
  if (index + direction < 0 || index + direction >= items.length) return items;
  const copy = [...items];
  [copy[index], copy[index + direction]] = [copy[index + direction], copy[index]];
  return copy;
}

export function Library({ pick }: { pick?: (exerciseId: string) => void }) {
  const { data, change } = useLedger();
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState('All');
  const [equipment, setEquipment] = useState('All');
  const [only, setOnly] = useState(false);
  const [recommended, setRecommended] = useState(false);
  const [limit, setLimit] = useState(20);
  const [details, setDetails] = useState<Exercise | null>(null);
  const [custom, setCustom] = useState<Exercise | null>(null);
  const library = libraryOf(data);
  const search = query.trim().toLowerCase();
  const results = library.filter((exercise) => {
    const guide = guideFor(exercise);
    return (!only || data.favourites.includes(exercise.id)) && (muscle === 'All' || muscle === exercise.muscle) &&
      (equipment === 'All' || equipment === exercise.equipment) &&
      (!recommended || starterPicks.includes(exercise.name)) &&
      [exercise.name, exercise.muscle, exercise.secondary, ...(guide?.primary ?? []), ...(guide?.secondary ?? [])]
        .join(' ').toLowerCase().includes(search);
  });
  return <>
    <Spread><Heading>Exercise library</Heading><IconButton label="Create custom exercise" icon="add" onPress={() => setCustom({ id: id(), name: '', muscle: muscles[0], equipment: equipmentOptions[0], type: 'Strength', measure: 'Reps', load: 'single', secondary: '', instructions: '' })} /></Spread>
    <Row><Field label="Search exercises" placeholder="Search by name or muscle" value={query} onChangeText={setQuery} /></Row>
    <Choices items={['All', ...muscles]} value={muscle} onChange={setMuscle} />
    <Choices items={['All', ...equipmentOptions]} value={equipment} onChange={setEquipment} />
    <Spread><Copy>{results.length} exercises</Copy><Row>
      <Button label={recommended ? 'Show all exercises' : 'Starter picks'} kind={recommended ? 'primary' : 'secondary'} onPress={() => { setRecommended(!recommended); setOnly(false); setMuscle('All'); setEquipment('All'); setQuery(''); }} />
      <Button label={only ? 'Showing favourites' : 'Show favourites'} icon="star-outline" kind="secondary" onPress={() => { setOnly(!only); setRecommended(false); }} />
    </Row></Spread>
    {results.slice(0, limit).map((exercise) => <Panel key={exercise.id}>
      <Spread><View style={{ flex: 1 }}><Heading>{exercise.name}</Heading><Copy>{exercise.muscle} · {exercise.equipment}</Copy></View>
        <IconButton label={(data.favourites.includes(exercise.id) ? 'Unfavourite ' : 'Favourite ') + exercise.name} icon={data.favourites.includes(exercise.id) ? 'star' : 'star-outline'} onPress={() =>
          change((old) => ({ ...old, favourites: old.favourites.includes(exercise.id) ? old.favourites.filter((item) => item !== exercise.id) : [...old.favourites, exercise.id] }))} />
      </Spread>
      <Row><Button kind="secondary" label="Details" onPress={() => setDetails(exercise)} />{pick && <Button label="Add exercise" onPress={() => pick(exercise.id)} />}</Row>
    </Panel>)}
    {!results.length && <Copy>No exercises match these filters.</Copy>}
    {results.length > limit && <Button kind="secondary" label="Show more exercises" onPress={() => setLimit(limit + 20)} />}
    {details && <Sheet key={details.id} title={details.name} onClose={() => setDetails(null)}>
      <ExerciseDetails exercise={details} library={library} onSelect={setDetails} onPick={pick} />
    </Sheet>}
    {custom && <Sheet title="Custom exercise" onClose={() => setCustom(null)}><Panel>
      <Row><Field label="Exercise name" maxLength={80} value={custom.name} onChangeText={(name) => setCustom({ ...custom, name })} /></Row>
      <Choices items={muscles} value={custom.muscle} onChange={(value) => setCustom({ ...custom, muscle: value })} />
      <Choices items={equipmentOptions} value={custom.equipment} onChange={(value) => setCustom({ ...custom, equipment: value })} />
      <Choices items={['Strength', 'Cardio', 'Mobility'] as const} value={custom.type} onChange={(value) => setCustom({ ...custom, type: value })} />
      <Choices items={['Reps', 'Time'] as const} value={custom.measure} onChange={(value) => setCustom({ ...custom, measure: value })} />
      <Choices items={['single', 'pair', 'per side'] as const} value={custom.load} onChange={(value) => setCustom({ ...custom, load: value })} />
      <Row><Field label="Secondary muscles" value={custom.secondary} onChangeText={(secondary) => setCustom({ ...custom, secondary })} /></Row>
      <Row><Field label="Instructions" multiline value={custom.instructions} onChangeText={(instructions) => setCustom({ ...custom, instructions })} /></Row>
      <Button label="Save exercise" disabled={!custom.name.trim() || !custom.instructions.trim()} onPress={() => {
        change((old) => ({ ...old, custom: [...old.custom, { ...custom, name: custom.name.trim() }] })); setCustom(null);
      }} />
    </Panel></Sheet>}
  </>;
}

export function Workouts({ navigate }: { navigate: (page: 'Active' | 'Library' | 'History') => void }) {
  const { data, change } = useLedger();
  const [draft, setDraft] = useState<Template | null>(null);
  const [picking, setPicking] = useState(false);
  const [remove, setRemove] = useState<Template | null>(null);
  const library = libraryOf(data);
  const [range, setRange] = useState('7 days');
  const last = data.workouts.filter((item) => item.finishedAt && item.exercises.some((row) => row.sets.some((set) => set.done)))
    .sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0))[0];
  const days = Array.from({ length: range === '7 days' ? 7 : 30 }, (_, index) => daysAgo((range === '7 days' ? 6 : 29) - index));
  const sessions = data.workouts.filter((item) => item.finishedAt && item.day >= days[0] && item.day <= days[days.length - 1]);
  const stats = trainingTotals(sessions, library);
  const active = data.active ? trainingTotals([data.active], library) : null;
  return <>
    <Title>Workouts</Title>
    <Panel tone="solid">
      <Heading>{data.active?.name ?? (last ? 'Ready for your next session?' : 'Start training')}</Heading>
      {active && <Copy>{active.exercises} of {active.plannedExercises} exercises logged · {active.sets} of {active.plannedSets} sets</Copy>}
      <Row><Button label={data.active ? 'Resume workout' : 'Start empty workout'} icon="play" onPress={() => { startWorkout(); navigate('Active'); }} />
        {!active && last && <Button label="Repeat last workout" kind="secondary" icon="repeat-outline" onPress={() => { startWorkout(undefined, last); navigate('Active'); }} />}</Row>
    </Panel>
    <Row><Button label="Exercise library" kind="secondary" icon="barbell-outline" onPress={() => navigate('Library')} />
      <Button label="Workout history" kind="secondary" icon="calendar-outline" onPress={() => navigate('History')} /></Row>
    <Panel><Spread><Heading>Training summary</Heading><Choices items={['7 days', '30 days']} value={range} onChange={setRange} /></Spread>
      <TrainingFigures items={[{ label: 'Workouts', value: sessions.length }, { label: 'Exercises logged', value: stats.exercises },
        { label: 'Sets completed', value: stats.sets }, { label: 'Total reps', value: stats.reps }]} />
      <MetricsChart title="Completed sets by day" unit="sets" data={days.map((day) => {
        const completed = sessions.filter((item) => item.day === day);
        return { label: day.slice(5), value: completed.length ? trainingTotals(completed, library).sets : null };
      })} />
    </Panel>
    <Spread><Heading>Workout templates</Heading><Button label="New template" icon="add" onPress={() => setDraft({ id: id(), name: '', days: [], split: data.profile?.split ?? 'Custom', exercises: [] })} /></Spread>
    {!data.templates.length && <Panel><Copy>No templates yet. Create one to plan your weekly training.</Copy></Panel>}
    {data.templates.map((template) => <Panel key={template.id}><Heading>{template.name}</Heading>
      <Copy>{template.split} · {template.exercises.length} exercises · {template.days.map((day) => weekdays[day]).join(', ') || 'Unscheduled'}</Copy>
      <Row><Button label="Start" disabled={!!data.active} onPress={() => { startWorkout(template); navigate('Active'); }} />
        <Button label="Edit" kind="secondary" onPress={() => setDraft(template)} />
        <Button label="Duplicate" kind="secondary" onPress={() => setDraft({ ...template, id: id(), name: template.name + ' copy' })} />
        <Button label="Delete" kind="danger" onPress={() => setRemove(template)} /></Row>
    </Panel>)}
    {remove && <Sheet title="Delete workout template?" onClose={() => setRemove(null)}><Copy>{remove.name}</Copy>
      <Button label="Delete template" kind="danger" onPress={() => { change((old) => ({ ...old, templates: old.templates.filter((item) => item.id !== remove.id) })); setRemove(null); }} />
    </Sheet>}
    {draft && <Sheet title={picking ? 'Add to template' : 'Workout template'} onClose={() => picking ? setPicking(false) : setDraft(null)}>
      {picking ? <Library pick={(exerciseId) => { setDraft({ ...draft, exercises: [...draft.exercises, exerciseId] }); setPicking(false); }} /> : <Panel>
        <Row><Field label="Template name" value={draft.name} onChangeText={(name) => setDraft({ ...draft, name })} maxLength={80} /></Row>
        <Choices items={splits} value={draft.split} onChange={(split) => setDraft({ ...draft, split })} />
        <Copy>Weekly schedule</Copy>
        <Row>{weekdays.map((day, index) => <Button key={day} label={day} kind={draft.days.includes(index) ? 'primary' : 'secondary'} onPress={() =>
          setDraft({ ...draft, days: draft.days.includes(index) ? draft.days.filter((value) => value !== index) : [...draft.days, index].sort() })} />)}</Row>
        {draft.exercises.map((exerciseId, index) => <Spread key={index}><Copy strong>{library.find((exercise) => exercise.id === exerciseId)?.name}</Copy>
          <Row><IconButton label="Move exercise up" icon="arrow-up" onPress={() => setDraft({ ...draft, exercises: move(draft.exercises, index, -1) })} />
            <IconButton label="Move exercise down" icon="arrow-down" onPress={() => setDraft({ ...draft, exercises: move(draft.exercises, index, 1) })} />
            <IconButton label="Remove exercise" icon="close" onPress={() => setDraft({ ...draft, exercises: draft.exercises.filter((_, position) => index !== position) })} /></Row>
        </Spread>)}
        <Button label="Add exercise" kind="secondary" onPress={() => setPicking(true)} />
        <Button label="Save template" disabled={!draft.name.trim() || !draft.exercises.length} onPress={() => {
          change((old) => ({ ...old, templates: [...old.templates.filter((item) => item.id !== draft.id), { ...draft, name: draft.name.trim() }] })); setDraft(null);
        }} />
      </Panel>}
    </Sheet>}
  </>;
}

export function WorkoutEditor({ history, onClose, onFormCamera, focusedRow }: {
  history?: Workout; onClose: () => void; onFormCamera?: (target: CameraSetTarget) => void; focusedRow?: string;
}) {
  const { data, change } = useLedger();
  const [edited, setEdited] = useState(history);
  const workout = history ? edited : data.active;
  const [picking, setPicking] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [removeLogged, setRemoveLogged] = useState<{ label: string; remove: () => void } | null>(null);
  const [clock, setClock] = useState(Date.now());
  const [rest, setRest] = useState(String(workout?.restSeconds ?? 90));
  const [error, setError] = useState('');
  const [weightDrafts, setWeightDrafts] = useState<Record<string, string>>({});
  const [opened, setOpened] = useState<string | null>(() => focusedRow ??
    workout?.exercises.find((row) => row.sets.some((set) => set.id === workout.runningSet?.id))?.id ??
    workout?.exercises.find((row) => row.sets.some((set) => !set.done))?.id ?? workout?.exercises[0]?.id ?? null);
  const [setIssue, setSetIssue] = useState<{ id: string; text: string } | null>(null);
  const [exerciseOptions, setExerciseOptions] = useState<string | null>(null);
  const [setOptions, setSetOptions] = useState<string | null>(null);
  const [countDraft, setCountDraft] = useState('');
  const [timerOptions, setTimerOptions] = useState(false);
  const [sessionDetails, setSessionDetails] = useState(!!history);
  const colors = useColors();
  useEffect(() => {
    if (history) return;
    const timer = setInterval(() => setClock(Date.now()), 500);
    return () => clearInterval(timer);
  }, [history]);
  if (!workout) return <Panel><Heading>No active workout</Heading><Button label="Back to workouts" onPress={onClose} /></Panel>;
  const library = libraryOf(data);
  const until = workout.restUntil ?? 0;
  const restLeft = Math.max(0, Math.ceil((until - clock) / 1000));
  const elapsedSeconds = elapsed(workout, clock);
  const profile = data.profile;
  const totals = trainingTotals([workout], library);
  const update = (next: Workout) => history ? setEdited(next) : change((old) => ({ ...old, active: next }));
  const setRow = (rowId: string, values: Partial<Workout['exercises'][number]>, session: Partial<Workout> = {}) => update({
    ...workout, ...session, exercises: workout.exercises.map((row) => row.id === rowId ? { ...row, ...values } : row),
  });
  const restPatch = () => {
    const seconds = Number(rest);
    if (!Number.isInteger(seconds) || seconds < 5 || seconds > 900) {
      setError('Rest timer must be between 5 and 900 seconds.');
      return {};
    }
    if (workout.restAlerts) void setRestAlert(seconds).catch((error) => setError(message(error)));
    return { restUntil: Date.now() + seconds * 1000, restSeconds: seconds };
  };
  const finalize = () => {
    if (!workout.name.trim() || !totals.sets) { setError('Name the workout and complete at least one set.'); return; }
    if (workout.runningSet) { setError('Complete or cancel the set timer before finishing.'); return; }
    const saved = { ...workout, finishedAt: workout.finishedAt ?? Date.now(), pausedMs: workout.pausedMs + (workout.pausedAt ? Date.now() - workout.pausedAt : 0), pausedAt: undefined, restUntil: undefined };
    if (!history && workout.restAlerts) void setRestAlert(null).catch(() => {});
    change((old) => ({ ...old, active: history ? old.active : null, workouts: [...old.workouts.filter((item) => item.id !== saved.id), saved] }));
    if (!history && records([...data.workouts,saved]).some((item) => saved.exercises.some((row) => row.sets.some((set) => set.id === item.setId)))) {
      void notifyPersonalRecord(data.coaching).catch(() => {});
    }
    onClose();
  };
  return <>
    <Title>{history ? 'Edit workout' : 'Active workout'}</Title>
    <Panel tone="solid">
      <Spread><Heading>{workout.name || 'Unnamed workout'}</Heading><Copy>{clockText(elapsedSeconds)} elapsed</Copy></Spread>
      <TrainingFigures live items={[{ label: 'Exercises logged', value: totals.exercises + '/' + totals.plannedExercises },
        { label: 'Sets complete', value: totals.sets + '/' + totals.plannedSets }, { label: 'Total reps', value: totals.reps }]} />
      {!!totals.plannedSets && <Meter value={totals.sets / totals.plannedSets} /> }
      <Copy>{decimal(fromKg(totals.volume, profile))} {weightUnit(profile)} volume</Copy>
      {!history && <><Spread><View><Label>{restLeft ? 'Rest remaining' : 'Rest timer'}</Label>
        <Value>{restLeft ? clockText(restLeft) : until ? 'Ready' : '—'}</Value></View>
        <Button kind="secondary" label={workout.pausedAt ? 'Resume session' : 'Pause session'} onPress={() => {
        const now = Date.now(); setClock(now);
        update(workout.pausedAt ? { ...workout, pausedMs: workout.pausedMs + now - workout.pausedAt, pausedAt: undefined } : { ...workout, pausedAt: now });
      }} /></Spread>
      {!!restLeft && <Meter value={restLeft / (workout.restSeconds ?? 90)} />}
      <Row>
        <Button kind="secondary" label={restLeft ? 'Restart rest' : 'Start rest'} disabled={!!workout.runningSet} onPress={() => { setError(''); update({ ...workout, ...restPatch() }); }} />
        {!!restLeft && <Button kind="secondary" label="Skip rest" onPress={() => {
          update({ ...workout, restUntil: undefined }); if (workout.restAlerts) void setRestAlert(null).catch(() => {});
        }} />}
        <Button label="Rest settings" kind="secondary" onPress={() => setTimerOptions(!timerOptions)} />
      </Row>
      {timerOptions && <WorkoutReveal><Row><Field label="Rest seconds" value={rest} onChangeText={setRest} keyboardType="number-pad" maxLength={3} /></Row>
        <Choices items={['60 s', '90 s', '120 s']} value={rest + ' s'} onChange={(value) => setRest(value.split(' ')[0])} />
        {Platform.OS !== 'web' && <Button kind="secondary" label={workout.restAlerts ? 'Turn off rest alerts' : 'Enable rest alerts'} onPress={() => {
          if (workout.restAlerts) {
            update({ ...workout, restAlerts: false }); void setRestAlert(null).catch((error) => setError(message(error)));
            return;
          }
          void requestRestAlerts().then((allowed) => {
            if (!allowed) { setError('Enable FitLedger notifications in system settings to receive rest alerts.'); return; }
            const current = useLedger.getState().data.active;
            if (current?.id === workout.id) {
              update({ ...current, restAlerts: true });
              const remaining = Math.ceil(((current.restUntil ?? 0) - Date.now()) / 1000);
              if (remaining > 0) return setRestAlert(remaining);
            }
          }).catch((error) => setError(message(error)));
        }} />}
      </WorkoutReveal>}</>}
    </Panel>
    <Spread><Heading>Exercises</Heading><Button label="Add exercise" icon="add" kind="secondary" onPress={() => setPicking(true)} /></Spread>
    {!workout.exercises.length && <Copy>Add an exercise to plan its sets and log each effort.</Copy>}
    <Notice text={error} />
    {workout.exercises.map((row, index) => {
      const exercise = library.find((item) => item.id === row.exerciseId);
      const guided = cameraExercise(exercise);
      const prior = previous(data, row.exerciseId)?.sets.filter((set) => set.done);
      const name = exercise?.name ?? 'Exercise';
      const done = row.sets.filter((set) => set.done).length;
      const nextSet = row.sets.find((set) => !set.done)?.id;
      return <View key={row.id}>
        <Disclosure label={name} detail={done + ' of ' + row.sets.length + ' sets complete'} expanded={opened === row.id}
          onPress={() => { setOpened(opened === row.id ? null : row.id); setError(''); }} />
        {opened === row.id && <WorkoutReveal>
        <Disclosure label="Exercise options" detail={exercise?.muscle} expanded={exerciseOptions === row.id} onPress={() => {
          setCountDraft(String(row.sets.length)); setExerciseOptions(exerciseOptions === row.id ? null : row.id);
        }} />
        {exerciseOptions === row.id && <><Row><IconButton label="Move exercise up" icon="arrow-up" onPress={() => update({ ...workout, exercises: move(workout.exercises, index, -1) })} />
          <IconButton label="Move exercise down" icon="arrow-down" onPress={() => update({ ...workout, exercises: move(workout.exercises, index, 1) })} />
          <IconButton label="Remove exercise" icon="close" onPress={() => {
            const remove = () => update({ ...workout, runningSet: row.sets.some((set) => set.id === workout.runningSet?.id) ? undefined : workout.runningSet,
              exercises: workout.exercises.filter((item) => item.id !== row.id) });
            if (done) setRemoveLogged({ label: name, remove });
            else remove();
          }} />
        </Row>
        <Row><Field label="Superset group" placeholder="e.g. A" value={row.group} onChangeText={(group) => setRow(row.id, { group })} maxLength={12} /><Field label="Exercise notes" value={row.notes} onChangeText={(notes) => setRow(row.id, { notes })} /></Row>
        <Row><Field label="Planned sets" value={countDraft} onChangeText={setCountDraft} keyboardType="number-pad" maxLength={3} />
          <Button label="Update set count" kind="secondary" onPress={() => {
            const count = Number(countDraft);
            if (!Number.isInteger(count) || count < 1 || count > Math.max(100, row.sets.length)) {
              setError('Enter a set count from 1 to 100.'); return;
            }
            if (row.sets.slice(count).some((set) => set.done || set.id === workout.runningSet?.id)) {
              setError('Keep completed and running sets when changing the set count.'); return;
            }
            const added = Array.from({ length: Math.max(0, count - row.sets.length) }, () => blankSet());
            setRow(row.id, { sets: [...row.sets.slice(0, count), ...added] });
            setError(''); setExerciseOptions(null);
          }} /></Row></>}
        {!history && exercise && row.sets.some((set) => !set.done) && <SetSuggestion exercise={exercise} onApply={(values) => {
          const next = row.sets.find((set) => !set.done);
          if (next) {
            setWeightDrafts((old) => { const copy = {...old}; delete copy[next.id]; return copy; });
            setRow(row.id,{sets:row.sets.map((item) => item.id === next.id ? {...item,...values} : item)});
          }
        }} />}
        {row.sets.map((set, setIndex) => {
          const last = prior?.[setIndex];
          const amend = (patch: Partial<SetEntry>, session?: Partial<Workout>) => setRow(row.id, { sets: row.sets.map((item) => item.id === set.id ? { ...item, ...patch } : item) }, session);
          const timed = exercise?.measure === 'Time';
          const runningSet = workout.runningSet?.id === set.id ? workout.runningSet : undefined;
          const setSeconds = runningSet ? Math.max(0, elapsedSeconds - runningSet.workoutSecond) : set.measuredSeconds;
          const enteredWeight = weightDrafts[set.id] ?? (set.weight === '' ? '' : String(Number(fromKg(Number(set.weight), profile).toFixed(2))));
          const preferredStep = weightUnit(profile) === 'lb' ? 5 : 2.5;
          const adjustReps = () => {
            const value = runningSet && !runningSet.counted ? 0 : Number(set.reps);
            const count = Number.isInteger(value) ? Math.max(0, value) : 0;
            amend({ reps: String(Math.min(count + 1, 1000)) }, runningSet ? { runningSet: { ...runningSet, counted:true } } : undefined);
          };
          return <View key={set.id} style={{ borderTopColor: colors.line, borderTopWidth: 1, paddingTop: 8, gap: 9 }}>
            <Spread><View style={{ gap: 3 }}><Copy strong>Set {setIndex + 1}{setSeconds === undefined ? '' : ' · ' + clockText(setSeconds)}</Copy>
              <Label>{set.kind}{set.done ? ' · Logged' : ''}</Label></View>
              <IconButton label={'Options for set ' + (setIndex + 1)} icon="ellipsis-horizontal" onPress={() => setSetOptions(setOptions === set.id ? null : set.id)} /></Spread>
            {set.done && !timed && !!set.measuredSeconds && Number(set.reps) > 0 &&
              <Copy>{decimal(set.measuredSeconds / Number(set.reps))} s per rep on average</Copy>}
            {!!last && !history && <Copy>Previous: {timed ? last.seconds + 's' : decimal(fromKg(Number(last.weight), profile)) + ' ' + weightUnit(profile) + ' × ' + last.reps}</Copy>}
            {set.done && !history ? <Copy strong>{timed ? set.seconds + ' seconds' :
              (Number(set.weight) > 0 ? decimal(fromKg(Number(set.weight), profile)) + ' ' + weightUnit(profile) : 'Bodyweight') + ' × ' + set.reps + ' reps'}</Copy> : <Row>
              {!timed && <Field label={'Load (' + weightUnit(profile) + ')'} accessibilityHint={name + ", set " + (setIndex + 1)} keyboardType="decimal-pad" value={enteredWeight} placeholder="0" selectTextOnFocus maxLength={8}
                editable={!set.done} onChangeText={(value) => {
                  const normalized = value.replace(',', '.');
                  if (!/^\d*\.?\d*$/.test(normalized)) return;
                  setWeightDrafts((old) => ({ ...old, [set.id]: value }));
                  amend({ weight: /\d/.test(normalized) ? String(toKg(Number(normalized), profile)) : '' });
                }} />}
              <Field label={timed ? 'Seconds' : 'Reps'} accessibilityHint={name + ', set ' + (setIndex + 1)} keyboardType="number-pad" value={timed ? runningSet ? String(setSeconds ?? 0) : set.seconds : set.reps} placeholder="0" selectTextOnFocus maxLength={5} editable={!set.done && !(timed && runningSet)}
                onChangeText={(value) => { if (/^\d*$/.test(value)) amend(timed ? { seconds: value } : { reps: value }, !timed && runningSet ? { runningSet: { ...runningSet, counted: true } } : undefined); }} />
            </Row>}
            {!history && !timed && !set.done && (nextSet === set.id || !!runningSet) && <Row>
              <Button label={'+ ' + preferredStep + ' ' + weightUnit(profile)} kind="secondary" onPress={() => {
                const value = Math.max(0, Number(enteredWeight.replace(',', '.')) || 0) + preferredStep;
                const weight = toKg(value, profile);
                if (weight > 1500) return;
                setWeightDrafts((old) => ({ ...old, [set.id]:String(value) }));
                amend({ weight:String(weight) });
              }} />
              <Button label="+1 rep" kind="secondary" disabled={!!workout.pausedAt} onPress={adjustReps} />
              {guided && onFormCamera && (!workout.runningSet || !!runningSet) && <Button label="Count with camera" icon="videocam-outline"
                kind="secondary" onPress={() => onFormCamera({ workoutId:workout.id,rowId:row.id,setId:set.id,exercise:guided })} />}
            </Row>}
            {setOptions === set.id && <WorkoutReveal>
              <Dropdown label="Set type" items={setKinds} value={set.kind} onChange={(kind) => amend({ kind })} />
              <Row><Field label={set.effortScale} keyboardType="decimal-pad" maxLength={4} value={set.effort} editable={!set.done} onChangeText={(effort) => amend({ effort })} />
                <Choices items={['RPE', 'RIR'] as const} value={set.effortScale} onChange={(effortScale) => amend({ effortScale })} /></Row>
              <Row>{last && !set.done && <Button label="Copy previous set" kind="secondary" icon="copy-outline" onPress={() => {
                setWeightDrafts((old) => { const copy = {...old}; delete copy[set.id]; return copy; });
                amend({ weight: last.weight, reps: last.reps, seconds: last.seconds });
              }} />}
              <Button label={'Delete set ' + (setIndex + 1)} kind="danger" onPress={() => {
                const remove = () => setRow(row.id, { sets: row.sets.filter((item) => item.id !== set.id) }, runningSet ? { runningSet: undefined } : undefined);
                if (set.done) setRemoveLogged({ label: name + ' · Set ' + (setIndex + 1), remove });
                else remove();
              }} /></Row>
            </WorkoutReveal>}
            <Row>{!history && !set.done && <>
              {runningSet ? <>
                <Button label="Cancel set timer" kind="secondary" onPress={() => update({ ...workout, runningSet: undefined })} />
              </> : <Button label="Start set timer" icon="stopwatch-outline" kind="secondary" disabled={!!workout.runningSet || !!workout.pausedAt} onPress={() => {
                const now = Date.now(); setClock(now);
                update({ ...workout, restUntil: undefined, runningSet: { id: set.id, workoutSecond: elapsed(workout, now) } });
                if (workout.restAlerts) void setRestAlert(null).catch(() => {});
              }} />}
            </>}
            <Button label={set.done ? 'Completed · undo' : 'Complete set'} icon={set.done ? 'checkmark-circle' : 'checkmark'} kind={!set.done && (runningSet || row.sets.find((item) => !item.done)?.id === set.id) ? 'primary' : 'secondary'}
              disabled={!set.done && !!workout.runningSet && !runningSet}
              onPress={() => {
                const measured = runningSet ? Math.max(1, elapsed(workout) - runningSet.workoutSecond) : undefined;
                const count = Number(timed ? measured ?? set.seconds : set.reps);
                if (!set.done && ((!timed && !!weightDrafts[set.id] && !/\d/.test(weightDrafts[set.id])) || !Number.isInteger(count) || count < 1 || count > (timed ? 86400 : 1000) || !Number.isFinite(Number(set.weight)) || Number(set.weight) < 0 || Number(set.weight) > 1500 || !Number.isFinite(Number(set.effort)) || Number(set.effort) < 0 || Number(set.effort) > 10)) {
                  setSetIssue({ id: set.id, text: timed ? 'Enter a duration of at least one second and effort from 0 to 10.' :
                    'Enter at least one rep, a valid weight, and effort from 0 to 10.' }); return;
                }
                setSetIssue(null); setError('');
                const record = timed && measured !== undefined ? { seconds: String(measured) } : {};
                amend({ ...record, done: !set.done, measuredSeconds: measured ?? set.measuredSeconds },
                  !set.done && !history ? { ...restPatch(), runningSet: undefined } : undefined);
              }} /></Row>
            {setIssue?.id === set.id && <Notice text={setIssue.text} />}
          </View>;
        })}
        <Button label="Add set" icon="add" kind="secondary" disabled={row.sets.length >= 100} onPress={() => {
          const priorSet = row.sets.at(-1);
          const next = blankSet();
          if (priorSet) Object.assign(next, { weight: priorSet.weight, reps: priorSet.reps, seconds: priorSet.seconds, kind: priorSet.kind });
          setRow(row.id, { sets: [...row.sets, next] });
        }} />
        </WorkoutReveal>}
      </View>;
    })}
    <Disclosure label="Workout details" expanded={sessionDetails} onPress={() => setSessionDetails(!sessionDetails)} />
    {sessionDetails && <WorkoutReveal><Row><Field label="Workout name" value={workout.name} maxLength={80} onChangeText={(name) => update({ ...workout, name })} /></Row>
      <Row><Field label="Workout notes" multiline value={workout.notes} onChangeText={(notes) => update({ ...workout, notes })} /></Row></WorkoutReveal>}
    <Notice text={error} />
    <Row><Button label={history ? 'Save changes' : 'Finish workout'} onPress={finalize} />
      {!history && <Button label="Discard workout" kind="danger" onPress={() => setDiscard(true)} />}</Row>
    {picking && <Sheet title="Add exercise" onClose={() => setPicking(false)}><Library pick={(exerciseId) => {
      const row = createRow(data, exerciseId);
      update({ ...workout, exercises: [...workout.exercises, row] }); setOpened(row.id); setPicking(false);
    }} /></Sheet>}
    {removeLogged && <Sheet title="Remove logged training?" onClose={() => setRemoveLogged(null)}>
      <Copy>{removeLogged.label}</Copy>
      <Button label="Remove from workout" kind="danger" onPress={() => { removeLogged.remove(); setRemoveLogged(null); }} />
    </Sheet>}
    {discard && <Sheet title="Discard this workout?" onClose={() => setDiscard(false)}><Copy>Any sets and notes in this session will be removed.</Copy><Button label="Discard session" kind="danger" onPress={() => { if (workout.restAlerts) void setRestAlert(null).catch(() => {}); change((old) => ({ ...old, active: null })); onClose(); }} /></Sheet>}
  </>;
}

export function History() {
  const { data } = useLedger();
  const [range, setRange] = useState('30 days');
  const [selected, setSelected] = useState('');
  const [exercise, setExercise] = useState('');
  const [editing, setEditing] = useState<Workout | null>(null);
  const [details, setDetails] = useState<Workout | null>(null);
  const [end, setEnd] = useState(dayKey());
  const [from, setFrom] = useState(daysAgo(29));
  const library = libraryOf(data);
  const today = dayKey();
  const toDate = range === 'Custom' ? end : today;
  const fromDate = range === 'Custom' ? from : daysAgo(range === '7 days' ? 6 : 29);
  const duration = validDay(fromDate) && validDay(toDate) ? (Date.parse(toDate) - Date.parse(fromDate)) / 86400000 + 1 : 0;
  const validRange = duration >= 1 && duration <= 366 && toDate <= today;
  const dates = validRange ? Array.from({ length: duration }, (_, index) => daysAgo(duration - index - 1, new Date(toDate + 'T12:00:00'))) : [];
  const sessions = [...data.workouts].filter((item) => validRange && item.day >= fromDate && item.day <= toDate)
    .sort((a, b) => (a.finishedAt ?? 0) - (b.finishedAt ?? 0));
  const filtered = sessions.filter((item) => (!selected || item.day === selected) && (!exercise || item.exercises.some((row) => row.exerciseId === exercise)));
  const used = library.filter((item) => sessions.some((session) => session.exercises.some((row) => row.exerciseId === item.id)));
  const prs = records(data.workouts).filter((entry) => validRange && entry.day >= fromDate && entry.day <= toDate && (!selected || entry.day === selected) && (!exercise || entry.exerciseId === exercise));
  const trainingVolume = dates.map((date) => filtered.filter((item) => item.day === date).reduce((sum, item) => sum + workoutStats({ ...item, exercises: item.exercises.filter((row) => !exercise || row.exerciseId === exercise) }, library).volume, 0));
  const trainingDays = dates.length <= 31 ? dates : [...new Set(sessions.map((item) => item.day))];
  return <>
    <Title>Workout history</Title>
    <Choices items={['7 days', '30 days', 'Custom']} value={range} onChange={(value) => { setRange(value); setSelected(''); setExercise(''); }} />
    {range === 'Custom' && <><Row><Field label="From (YYYY-MM-DD)" value={from} maxLength={10} onChangeText={(value) => { setFrom(value); setSelected(''); }} />
      <Field label="Through (YYYY-MM-DD)" value={end} maxLength={10} onChangeText={(value) => { setEnd(value); setSelected(''); }} /></Row>
      <Notice text={validRange ? '' : 'Enter a date range of up to 366 days ending today or earlier.'} /></>}
    <Panel><Spread><Heading>Calendar</Heading><Copy>{sessions.length} workouts</Copy></Spread>
      <Choices items={['Any day', ...trainingDays.slice(-31)]} value={selected || 'Any day'} onChange={(value) => setSelected(value === 'Any day' ? '' : value)} />
      <Copy>{dates.filter((date) => sessions.some((item) => item.day === date)).map((date) => date.slice(5)).join(' · ') || 'No training days logged.'}</Copy>
    </Panel>
    {!!used.length && <Panel><Heading>Exercise performance</Heading>
      <Choices items={['All exercises', ...used.map((item) => item.name)]} value={used.find((item) => item.id === exercise)?.name ?? 'All exercises'} onChange={(name) => setExercise(used.find((item) => item.name === name)?.id ?? '')} />
      {exercise && filtered.flatMap((item) => item.exercises.filter((row) => row.exerciseId === exercise).map((row) => <Copy key={row.id}>{item.day} · {row.sets.filter((set) => set.done).map((set) => set.seconds ? set.seconds + 's' : decimal(fromKg(Number(set.weight), data.profile)) + ' ' + weightUnit(data.profile) + ' × ' + set.reps).join(' · ')}</Copy>))}
    </Panel>}
    <Columns><Panel fill><Heading>Training volume</Heading><Trend values={filtered.length ? trainingVolume.map((value) => fromKg(value, data.profile)) : []} label="Daily training volume" /></Panel>
      <Panel fill><Heading>Muscle distribution</Heading>{muscles.map((muscle) => {
        const sets = filtered.flatMap((item) => item.exercises).filter((row) => (!exercise || row.exerciseId === exercise) && library.find((entry) => entry.id === row.exerciseId)?.muscle === muscle)
          .reduce((sum, row) => sum + row.sets.filter((set) => set.done).length, 0);
        return sets > 0 ? <Spread key={muscle}><Copy>{muscle}</Copy><Copy strong>{sets} sets</Copy></Spread> : null;
      })}{!filtered.length && <Copy>No sets in this period.</Copy>}</Panel></Columns>
    <Panel><Heading>Personal records</Heading>{exercise && <Trend values={prs.map((entry) => fromKg(entry.estimate, data.profile))} label="Estimated one-rep max progression" />}
      {prs.length ? prs.slice(-12).reverse().map((entry) => <Copy key={entry.setId}>{entry.day} · {library.find((item) => item.id === entry.exerciseId)?.name} · {decimal(fromKg(entry.estimate, data.profile))} {weightUnit(data.profile)} estimated 1RM</Copy>) : <Copy>No weighted rep records yet.</Copy>}
    </Panel>
    {filtered.slice().reverse().map((item) => <Panel key={item.id}><Heading>{item.name}</Heading><Copy>{item.day} · {workoutStats(item, library).sets} completed sets · {Math.floor(elapsed(item) / 60)} min</Copy>
      <Row><Button kind="secondary" label="View details" onPress={() => setDetails(item)} /><Button kind="secondary" label="Edit workout" onPress={() => setEditing(item)} /></Row>
    </Panel>)}
    {details && <Sheet title={details.name} onClose={() => setDetails(null)}>
      <TrainingFigures items={[{label:'Exercises logged',value:trainingTotals([details],library).exercises},
        {label:'Sets completed',value:workoutStats(details,library).sets}, {label:'Total reps',value:workoutStats(details,library).reps}]} />
      {!!details.notes && <Copy>{details.notes}</Copy>}
      {details.exercises.filter((row) => row.sets.some((set) => set.done)).map((row) => <Panel key={row.id}>
        <Spread><Heading>{library.find((item) => item.id === row.exerciseId)?.name ?? 'Exercise'}</Heading>
          <Copy>{row.sets.filter((set) => set.done).length} sets</Copy></Spread>
        {!!row.notes && <Copy>{row.notes}</Copy>}
        {row.sets.map((set,index) => set.done ? <Spread key={set.id}><Copy>Set {index + 1}</Copy>
          <Copy strong>{set.kind} · {set.seconds ? set.seconds + 's' : decimal(fromKg(Number(set.weight), data.profile)) + ' ' + weightUnit(data.profile) + ' × ' + set.reps}</Copy></Spread> : null)}
      </Panel>)}
    </Sheet>}
    {editing && <Sheet title="Completed workout" onClose={() => setEditing(null)}><WorkoutEditor history={editing} onClose={() => setEditing(null)} /></Sheet>}
  </>;
}
