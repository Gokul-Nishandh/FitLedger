type ObjectRow = Record<string, unknown>;
const object = (value: unknown): ObjectRow => value && typeof value === 'object' && !Array.isArray(value) ? value as ObjectRow : {};
const list = (value: unknown) => Array.isArray(value) ? value.map(object) : [];
const clean = (value: unknown) => typeof value === 'string' ? value.slice(0,100) : '';
const number = (value: unknown) => (typeof value === 'number' || typeof value === 'string' && /^\d+(\.\d+)?$/.test(value)) && Number.isFinite(Number(value)) ? Number(value) : null;
const add = (values: number[]) => values.reduce((sum,value) => sum+value,0);
const round = (value: number) => Number(value.toFixed(2));
const mean = (values: number[]) => values.length ? round(add(values)/values.length) : null;
const floats = (items: ObjectRow[], key: string) => items.flatMap((row) => number(row[key]) ?? []);
const inWindow = (row: ObjectRow, start: string, end: string) => clean(row.day) >= start && clean(row.day) <= end;

export const toolNames = [
  'getWorkoutHistory','getExerciseProgress','getMuscleGroupVolume','getNutritionSummary','getDailyMacroBalance',
  'getWeightTrend','getCardioSummary','getDailyActivity','getUserGoals','getWeeklyFitnessSummary','getRecoverySummary',
] as const;
type Tool = typeof toolNames[number];
export const tools = toolNames.map((name) => ({
  type:'function',name,description:'Get verified logged fitness data for ' + name.slice(3).replace(/([A-Z])/g,' $1').toLowerCase() + '.',
  strict:true,parameters:{type:'object',additionalProperties:false,properties:{
    days:{type:'integer',enum:[1,7,14,28,30,90]},exercise:{type:['string','null'],description:'Exercise name or ID, or null.'},
  },required:['days','exercise']},
}));
export function metrics(name: string, args: unknown, ledger: unknown, end: string, exerciseInfo: Record<string,{name:string;muscle:string;multiplier:number}>) {
  if (!toolNames.includes(name as Tool)) return {error:'Unsupported tool'};
  const {days,exercise} = object(args);
  if (typeof days !== 'number' || ![1,7,14,28,30,90].includes(days) || (exercise !== null && (typeof exercise !== 'string' || exercise.length > 100))) return {error:'Invalid tool arguments'};
  const startDate = new Date(end+'T12:00:00Z');
  startDate.setUTCDate(startDate.getUTCDate() - (name === 'getDailyMacroBalance' ? 0 : days-1));
  const calendarStart = startDate.toISOString().slice(0,10);
  const doc = object(ledger), extension = object(doc.coaching);
  const select = (value: unknown) => list(value).filter((row) => inWindow(row,calendarStart,end));
  const sessions = select(doc.workouts).filter((row) => !!row.finishedAt);
  const rows: ObjectRow[] = sessions.flatMap((session) => list(session.exercises).map((row) => ({...row,day:session.day})));
  const custom = new Map(list(doc.custom).map((row) => [clean(row.id),{
    name:clean(row.name),muscle:clean(row.muscle) || 'Unclassified',multiplier:row.load === 'pair' || row.load === 'per side' ? 2 : 1,
  }]));
  const info = (id: string) => Object.hasOwn(exerciseInfo,id) ? exerciseInfo[id] : custom.get(id) ?? {name:id,muscle:'Unclassified',multiplier:1};
  const matching = rows.filter((row) => {
    const id = clean(row.exerciseId);
    return !exercise || (id+' '+info(id).name).toLowerCase().replace(/-/g,' ').includes(exercise.toLowerCase().replace(/-/g,' '));
  });
  const lifts = matching.flatMap((row) => list(object(row).sets).flatMap((set) => {
    const reps = number(set.reps), weight = number(set.weight), movement = info(clean(object(row).exerciseId));
    return set.done === true && set.kind === 'Working' && reps !== null && reps > 0 && reps <= 200 && weight !== null && weight >= 0 && weight <= 700 ?
      [{day:clean(row.day),exercise:movement.name,muscle:movement.muscle,reps,weight,volume:round(reps*weight*movement.multiplier)}] : [];
  }));
  const intake = select(object(doc.nutrition).entries);
  const diary = new Map<string,typeof intake>();
  for (const entry of intake) { const day = clean(entry.day); diary.set(day,[...(diary.get(day) ?? []),entry]); }
  const profile = object(doc.profile);
  const nutrition = Object.fromEntries(['kcal','protein','carbs','fat'].map((key) => {
    const days = [...diary.values()].map((entries) => entries.map((entry) => {
      const grams = number(entry.grams), per100 = number(object(object(entry.food).per100)[key]);
      return grams !== null && per100 !== null ? per100*grams/100 : null;
    })).filter((values) => values.every((value) => value !== null)).map((items) => add(items as number[]));
    const target = number(profile[key === "kcal" ? "calories" : key]) || null;
    return [key,{meanCompleteDays:mean(days),daysWithCompleteValues:days.length,target,
      remainingToday:name === 'getDailyMacroBalance' && target !== null && (days.length || !intake.length) ? round(Math.max(0,target-add(days))) : null}];
  }));
  const weight = select(doc.measurements).flatMap((row) => {
    const kg = number(row.weight);
    return kg !== null && kg >= 30 && kg <= 500 ? [{day:clean(row.day),kg}] : [];
  }).sort((a,b) => a.day.localeCompare(b.day));
  const cardio = select(doc.cardio);
  const stepsByDay = new Map<string,number>();
  const health = select(extension.health);
  const addSteps = (day:string, value:unknown) => {
    const count = number(value);
    if (day >= calendarStart && day <= end && count !== null && count >= 0 && count <= 200000) {
      stepsByDay.set(day,Math.max(stepsByDay.get(day) ?? 0,count));
    }
  };
  for (const [day,value] of Object.entries(object(doc.steps))) addSteps(day,value);
  for (const entry of health) if (entry.kind === 'Steps') addSteps(clean(entry.day),entry.value);
  const steps = [...stepsByDay.values()];
  const workingSetsByMuscle = new Map<string,number>();
  for (const lift of lifts) workingSetsByMuscle.set(lift.muscle,(workingSetsByMuscle.get(lift.muscle) ?? 0)+1);
  const recovery = select(extension.recovery);
  const window = {start:calendarStart,end};
  switch (name as Tool) {
    case 'getWorkoutHistory': return {window,count:sessions.length,workingSets:lifts.length,volumeKg:round(add(lifts.map((row) => row.volume))),days:sessions.map((row) => clean(row.day)).sort().slice(-90)};
    case 'getExerciseProgress': {
      const groups = new Map<string,{day:string;exercise:string;sets:number;maxLoadKg:number;volumeKg:number;estimatedBestKg:number|null}>();
      for (const lift of lifts) {
        const key = lift.day + lift.exercise;
        const group = groups.get(key) ?? {day:lift.day,exercise:lift.exercise,sets:0,maxLoadKg:0,volumeKg:0,estimatedBestKg:null};
        group.sets++; group.maxLoadKg = Math.max(group.maxLoadKg,lift.weight); group.volumeKg = round(group.volumeKg+lift.volume);
        if (lift.weight > 0 && lift.reps <= 12) group.estimatedBestKg = Math.max(group.estimatedBestKg ?? 0,round(lift.weight*(lift.reps === 1 ? 1 : 1+lift.reps/30)));
        groups.set(key,group);
      }
      return {window,exercise,rows:[...groups.values()].sort((a,b) => a.day.localeCompare(b.day)).slice(-50)};
    }
    case 'getMuscleGroupVolume': return {window,workingSetsByMuscle:Object.fromEntries(workingSetsByMuscle)};
    case 'getNutritionSummary':
    case 'getDailyMacroBalance': return {window,daysWithEntries:diary.size,macros:nutrition};
    case 'getWeightTrend': return {window,readings:weight.length,first:weight[0] ?? null,last:weight.at(-1) ?? null,meanKg:mean(weight.map((row) => row.kg))};
    case 'getCardioSummary': return {window,sessions:cardio.length,minutes:round(add(floats(cardio,'minutes'))),distanceKm:round(add(floats(cardio,'distance')))};
    case 'getDailyActivity': return {window,stepDays:steps.length,averageRecordedSteps:mean(steps),stepTarget:number(profile.steps)};
    case 'getUserGoals': return {goal:clean(profile.goal),targetWeightKg:number(profile.targetWeight),calories:number(profile.calories),protein:number(profile.protein),carbs:number(profile.carbs),fat:number(profile.fat)};
    case 'getWeeklyFitnessSummary': return {window,workouts:sessions.length,workingSets:lifts.length,cardioMinutes:round(add(floats(cardio,'minutes'))),stepDays:steps.length,averageRecordedSteps:mean(steps),weightReadings:weight.length,daysWithFood:diary.size,macros:nutrition,daysWithRecovery:recovery.length};
    case 'getRecoverySummary': return {window,days:recovery.length,averageManualSleepHours:mean(floats(recovery,'sleep')),averageImportedSleepHours:mean(floats(health.filter((row) => row.kind === 'Sleep'),'value')),averageSorenessOfFive:mean(floats(recovery,'soreness')),averageEnergyOfFive:mean(floats(recovery,'energy')),averageRestingBpm:mean(floats(recovery,'restingHeart')),workingSets:lifts.length};
  }
}
