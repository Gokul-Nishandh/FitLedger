import assert from 'node:assert/strict';
import { test } from 'node:test';
import { adaptiveEnergy, activitySteps, exerciseHistory, mealSuggestions, mergeHealth, progression } from '../src/fitness-insights';
import { daysAgo, defaults, emptyLedger, type Ledger, type SetEntry } from '../src/model';
import { catalog } from '../src/food-catalog';
import { exercises } from '../src/exercises';
import { emptyCoaching, type HealthRecord } from '../src/coaching-data';
import { mergeLedger } from '../src/ledger-merge';
import { emptyForm, formFeedback, formFrame, jointAngle, pushupAlignment } from '../src/pose-model';
import { parseWorkout } from '../src/voice-workout';
import { metrics } from '../supabase/functions/fitness-coach/metrics';
import { uuid } from '../src/uuid';

const bench = exercises.find((item) => item.id === 'bench-press')!;
function ledger(): Ledger { return structuredClone(emptyLedger); }
function set(reps = 12, effort = '7'): SetEntry {
  return {id:uuid(),weight:'60',reps:String(reps),effort,effortScale:'RPE',seconds:'',kind:'Working',done:true};
}
function workout(data: Ledger, sets: SetEntry[], offset: number) {
  data.workouts.push({id:uuid(),name:'Push',day:daysAgo(offset),startedAt:100,finishedAt:1000-offset,pausedMs:0,notes:'',
    exercises:[{id:uuid(),exerciseId:bench.id,group:'',notes:'',sets}]});
}
test('overload requires multiple relevant sessions and recorded effort', () => {
  assert.ok(bench);
  const data = ledger();
  workout(data,[set(),set()],3);
  assert.equal(progression(data,bench)?.action,'Maintain your current load');
  workout(data,[set(),set()],1);
  assert.equal(progression(data,bench)?.weight,62.5);
  data.workouts[1].exercises[0].sets[1].effort='';
  assert.equal(progression(data,bench)?.action,'Maintain your current load');
  assert.equal(exerciseHistory(data,bench.id).length,2);
  workout(data,[set(6,'9'),set(7,'9')],0);
  assert.equal(progression(data,bench)?.action,'Consider a lighter load');
});
test('adaptive estimate needs complete diary history and does not change a target', () => {
  const data = ledger();
  data.profile = {...defaults,calories:2400};
  assert.equal(adaptiveEnergy(data).estimate,null);
  for (let i=0;i<28;i++) {
    const date = daysAgo(i);
    data.measurements.push({id:uuid(),day:date,weight:75,waist:0,chest:0,arm:0,thigh:0,fat:0});
    data.nutrition.entries.push({id:uuid(),day:date,meal:'Full day',grams:1000,food:{
      id:'fixture',name:'Fixture',servings:[],aliases:[],source:'test',version:'1',per100:{kcal:240,protein:8},
    }});
  }
  assert.equal(adaptiveEnergy(data).estimate,2400);
  assert.equal(data.profile.calories,2400);
  delete data.nutrition.entries[0].food.per100.kcal;
  assert.equal(adaptiveEnergy(data).intakeDays,27);
});
test('allergy settings pause unverifiable suggestions, and regional choices report real composition', () => {
  const data=ledger();
  assert.ok(mealSuggestions(data,daysAgo(0)).some((item) => item.values.kcal && item.grams > 0));
  data.coaching.allergies=['peanut'];
  assert.deepEqual(mealSuggestions(data,daysAgo(0)),[]);
});
test('voice parses workout and cardio units and rejects ambiguous or impossible entries', () => {
  assert.deepEqual(parseWorkout('Bench press, 60 kilograms, 12 reps',exercises,null),{kind:'strength',exerciseId:bench.id,weight:60,reps:12,set:null});
  assert.deepEqual(parseWorkout('Treadmill, speed five, incline twelve, forty minutes',exercises,null),
    {kind:'cardio',activity:'Incline treadmill walking',minutes:40,speed:5,incline:12});
  assert.equal(parseWorkout('Bench press 1000 kg, 12 reps',exercises,null),null);
  assert.equal(parseWorkout('12 reps',exercises,null),null);
});
test('permissioned imports replace repeated provider IDs and never add device steps to manual numbers', () => {
  const data = ledger();
  const today=daysAgo(0);
  const record:HealthRecord={id:'test',kind:'Steps',source:'Apple Health',day:today,value:10000};
  const first = mergeHealth([],[record],today,['Steps']);
  data.coaching.health = mergeHealth(first,[{...record,value:11000}],today,['Steps']);
  data.steps[today]=10600;
  assert.equal(data.coaching.health.length,1);
  assert.equal(activitySteps(data,today),11000);
  assert.deepEqual(mergeHealth(first,[],today,['Steps'],'Apple Health'),[]);
});
test('outbox merges independent changes and deletions and flags conflicting record updates', () => {
  const base=ledger(), day=daysAgo(0);
  base.water=[{id:'first',day,ml:250}];
  const local=structuredClone(base),cloud=structuredClone(base);
  local.water=[]; cloud.steps[day]=7800;
  const merged=mergeLedger(base,local,cloud);
  assert.deepEqual(merged.conflicts,[]);
  assert.deepEqual(merged.document.water,[]);
  assert.equal(merged.document.steps[day],7800);
  cloud.water[0].ml=500;
  assert.deepEqual(mergeLedger(base,local,cloud).conflicts,['ledger.water.first']);
});
test('pose tracking ignores unreliable joints and truncated movements', () => {
  const points=Array.from({length:33},()=>({x:0,y:0,visibility:0.3}));
  points[23]={x:0.25,y:0.2,visibility:0.9};
  points[25]={x:0.25,y:0.5,visibility:0.9};
  points[27]={x:0.55,y:0.5,visibility:0.9};
  assert.equal(Math.round(jointAngle(points,'Squat',1)!),90);
  assert.equal(jointAngle(points,'Push-up',1),null);
  let state=emptyForm, clock=0;
  for (const angle of [170,170,160,140,100,82,78,98,135,165,174,176,178,178]) {
    clock+=130;state=formFrame(state,angle,clock,'Squat');
  }
  assert.equal(state.reps.length,1);
  state=formFrame(state,null,clock+1000,'Squat');
  assert.equal(state.phase,'calibrate');
  assert.equal(state.reps.length,1);
});
test('automatic rep counting completes full movements for all three supported exercises', () => {
  for (const exercise of ['Squat','Push-up','Bicep curl'] as const) {
    let state = emptyForm;
    let clock = 0;
    for (let repetition = 0; repetition < 3; repetition++) {
      for (const angle of [175,175,168,135,92,55,50,50,75,105,145,167,175,175,175]) {
        state = formFrame(state,angle,clock+=110,exercise);
      }
    }
    assert.equal(state.reps.length,3,exercise);
    assert.ok(state.reps.every((entry) => entry.range >= 75 && entry.seconds >= 0.6));
  }
});

test('form cues explain a shallow squat and a bent push-up without adding reps', () => {
  let squat = emptyForm;
  let timestamp = 0;
  for (const angle of [170,170,145,124,122,121,122,144,164,171,172,172]) {
    squat = formFrame(squat,angle,timestamp += 120,'Squat');
  }
  assert.equal(squat.reps.length,0);
  assert.match(formFeedback(squat,'Squat',null),/sitting a little deeper/);

  const points = Array.from({length:33},() => ({x:0,y:0,visibility:0.2}));
  points[11] = {x:0.25,y:0.35,visibility:0.95};
  points[23] = {x:0.5,y:0.5,visibility:0.95};
  points[27] = {x:0.75,y:0.35,visibility:0.95};
  const pushup = formFrame(emptyForm,165,100,'Push-up');
  assert.match(formFeedback(pushup,'Push-up',pushupAlignment(points,1)),/shoulders, hips, and heels/);
  points[27].visibility = 0.2;
  assert.equal(pushupAlignment(points,1),null);
});

test('coach only accepts allowlisted tools, computes numerical values and preserves unknown nutrients', () => {
  const data=ledger(),today=daysAgo(0),food=catalog[0];
  data.coaching={...emptyCoaching};
  data.nutrition.entries=[{id:'meal',day:today,meal:'Lunch',grams:200,food:{...food,per100:{kcal:50}}}];
  data.profile={...defaults,calories:2000,protein:100};
  const args={days:7,exercise:null};
  const result=metrics('getDailyMacroBalance',args,data,today,{});
  assert.ok(result && 'macros' in result && result.macros);
  const macros=result.macros;
  assert.equal(macros.kcal.remainingToday,1900);
  assert.equal(macros.protein.remainingToday,null);
  data.steps[today] = 6500;
  data.coaching.health = [
    {id:'provider-step',source:'Health Connect',kind:'Steps',day:today,value:8000},
    {id:'provider-sleep',source:'Health Connect',kind:'Sleep',day:today,value:7.5},
  ];
  const movement = metrics('getDailyActivity',args,data,today,{});
  assert.ok(movement && 'averageRecordedSteps' in movement && movement.averageRecordedSteps === 8000);
  const recovery = metrics('getRecoverySummary',args,data,today,{});
  assert.ok(recovery && 'averageImportedSleepHours' in recovery && recovery.averageImportedSleepHours === 7.5);
  assert.deepEqual(metrics('executeSql',args,data,today,{}),{error:'Unsupported tool'});
  assert.deepEqual(metrics('getWorkoutHistory',{...args,days:2000},data,today,{}),{error:'Invalid tool arguments'});
});
