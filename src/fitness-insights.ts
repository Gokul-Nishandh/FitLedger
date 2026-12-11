import { catalog } from './food-catalog';
import { dayKey, daysAgo, records, type Exercise, type Ledger } from './model';
import { recipeFood, total, type Food, type Values } from './nutrition-model';
import type { HealthRecord } from './coaching-data';

const numeric = (value: string) => Number(value);
const round = (value: number, digits = 0) => Number(value.toFixed(digits));
const average = (values: number[]) => values.length ? values.reduce((sum,value) => sum + value,0)/values.length : null;
const sum = (values: number[]) => values.reduce((total,value) => total+value,0);
const median = (values: number[]) => {
  const sorted = [...values].sort((a,b) => a-b), half = Math.floor(sorted.length/2);
  return sorted.length % 2 ? sorted[half] : (sorted[half-1]+sorted[half])/2;
};

export function exerciseHistory(ledger: Ledger, exerciseId: string, end = dayKey(), start = '1900-01-01') {
  return ledger.workouts.filter((item) => item.finishedAt && item.day >= start && item.day <= end)
    .sort((a,b) => (b.finishedAt ?? 0)-(a.finishedAt ?? 0))
    .map((workout) => ({
      session: workout.id, day: workout.day,
      sets: workout.exercises.filter((row) => row.exerciseId === exerciseId).flatMap((row) => row.sets)
        .filter((set) => set.done && set.kind === 'Working' && numeric(set.reps) >= 1)
        .map((set) => ({
          weight: numeric(set.weight), reps: numeric(set.reps), effort: set.effort.trim() ?
            (set.effortScale === 'RIR' ? 10-numeric(set.effort) : numeric(set.effort)) : null,
        })),
    })).filter((workout) => workout.sets.length > 0);
}

export function progression(ledger: Ledger, exercise: Exercise) {
  if (exercise.measure === 'Time') return null;
  const [last, previous] = exerciseHistory(ledger,exercise.id);
  if (!last) return null;
  const {low,high} = ledger.coaching.repRanges[exercise.id] ?? ledger.coaching.targetRange;
  const load = Math.max(...last.sets.map((set) => set.weight));
  const current = last.sets.filter((set) => set.weight === load);
  const comparable = previous?.sets.filter((set) => Math.abs(set.weight-load) < 0.01) ?? [];
  const lastMinimum = Math.min(...current.map((set) => set.reps));
  const effortKnown = (set: typeof current[number]) => set.effort !== null && set.effort >= 0 && set.effort <= 8;
  const stable = current.length >= 2 && comparable.length >= 2;
  const recentRecovery = ledger.coaching.recovery.filter((item) => item.day >= daysAgo(2)).sort((a,b) => b.day.localeCompare(a.day))[0];
  const strain = !!recentRecovery && ((recentRecovery.soreness ?? 0) >= 4 || (recentRecovery.energy !== null && recentRecovery.energy <= 2));
  const equipment = exercise.equipment.toLowerCase();
  const increment = equipment.includes('barbell') ? 2.5 : /dumbbell|kettlebell/.test(equipment) ? 1 : 2.5;
  const initial = { session:last.session, reps: Math.max(low,Math.min(high,lastMinimum)), weight:load };
  if (load > 0 && stable && lastMinimum < low && (strain || current.every((set) => (set.effort ?? 0) >= 9)) &&
      comparable.some((set) => set.reps >= low)) {
    return {...initial, action:'Consider a lighter load', weight: Math.max(0,round(load-increment,2)),
      reason:'Reps dropped below your range at the same load while recorded effort or recovery indicated strain.'};
  }
  if (stable && load > 0 && !strain && [...current,...comparable].every((set) => set.reps >= high && effortKnown(set))) {
    return {...initial, action:'Consider a small increase', weight:round(load+increment,2), reps:low,
      reason:'At least two working sets in each of two comparable sessions reached the top of your range with effort in reserve. Use the nearest available increment.'};
  }
  if (!strain && stable && lastMinimum < high && lastMinimum >= low && current.every(effortKnown)) {
    return {...initial, reps:lastMinimum+1, action:'Try one more rep', reason:'Two sessions provide a comparison and your latest sets stayed inside the range with effort in reserve.'};
  }
  return {...initial, action:'Maintain your current load',
    reason:strain ? 'Recent recovery entries suggest keeping the next session comfortable.' : 'More comparable working sets with recorded effort will make the next recommendation more specific.'};
}

export function adaptiveEnergy(ledger: Ledger, end = dayKey()) {
  const date = new Date(end+'T12:00:00');
  const dates = Array.from({length:28},(_,index) => daysAgo(27-index,date));
  const inputs = dates.map((day) => total(ledger.nutrition.entries.filter((item) => item.day === day)))
    .flatMap((value) => value.values.kcal !== undefined && !value.missing.kcal && value.values.kcal >= 600 && value.values.kcal <= 7000 ? [value.values.kcal] : []);
  const recorded = new Map(ledger.measurements.filter((entry) => dates.includes(entry.day) && entry.weight >= 30 && entry.weight <= 500)
    .map((entry) => [entry.day,entry.weight]));
  const midpoint = median([...recorded.values()]);
  const weeks = Array.from({length:4},(_,week) => {
    const samples = dates.slice(week*7,week*7+7).flatMap((day) => {
      const value = recorded.get(day);
      return value !== undefined && Math.abs(value-midpoint) <= Math.max(5,midpoint*0.08) ? [value] : [];
    });
    return samples.length >= 3 ? average(samples) : null;
  });
  const activity = {
    dailySteps: round(average(dates.flatMap((day) => ledger.steps[day] === undefined ? [] : [ledger.steps[day]])) ?? 0),
    stepDays: dates.filter((day) => ledger.steps[day] !== undefined).length,
    workouts: ledger.workouts.filter((entry) => !!entry.finishedAt && dates.includes(entry.day)).length,
    cardioMinutes: round(sum(ledger.cardio.filter((entry) => dates.includes(entry.day)).map((entry) => entry.minutes))),
  };
  if (inputs.length < 21 || weeks[0] === null || weeks[3] === null || weeks.filter((value) => value !== null).length < 3) {
    return { estimate:null, intakeDays:inputs.length, weightDays:recorded.size, activity, reason:'Needs 21 complete intake days and at least three weigh-ins in the first and last weeks of a 28-day window.' } as const;
  }
  const mean = average(inputs)!;
  const kilosPerDay = (weeks[3]-weeks[0])/21;
  const estimate = mean-kilosPerDay*7700;
  const plausible = Math.abs(kilosPerDay) <= 0.18 && estimate >= 1200 && estimate <= 5500;
  return { estimate:plausible ? Math.round(estimate/50)*50 : null, intakeDays:inputs.length, weightDays:recorded.size, activity,
    reason:plausible ? 'Approximate maintenance from intake and the change between 7-day weight averages. Activity describes the period and is already reflected in the estimate.' :
      'The change or estimate falls outside the supported range. Keep logging to improve the estimate.' };
}

export function macroBalance(ledger: Ledger, day: string) {
  const logged = total(ledger.nutrition.entries.filter((entry) => entry.day === day));
  const goals = { kcal:ledger.profile?.calories, protein:ledger.profile?.protein, carbs:ledger.profile?.carbs,fat:ledger.profile?.fat };
  const remaining: Values = {};
  for (const key of ['kcal','protein','carbs','fat'] as const) {
    if (goals[key] && !logged.missing[key]) remaining[key] = Math.max(0,goals[key] - (logged.values[key] ?? 0));
  }
  return { logged, remaining };
}

const regionalIds = ['idli','sambar','rasam','curd','chana','dal','dosa','pongal','upma','adai','rice','boiled-egg','chicken-breast','tofu'];
export function mealSuggestions(ledger: Ledger, day: string) {
  const {remaining} = macroBalance(ledger,day);
  const diet = ledger.profile?.diet.toLowerCase().trim() ?? '';
  const exclusions = ledger.coaching.allergies.map((item) => item.toLowerCase().trim()).filter(Boolean);
  const strictDiet = /allerg|gluten|jain|keto|halal|dairy.free|lactose/.test(diet);
  // Generic recipes cannot assure allergen ingredients or absence of cross-contact.
  if (exclusions.length || strictDiet) return [];
  const vegetarian = /vegetarian|veg only/.test(diet) && !/non[- ]?veg/.test(diet);
  const vegan = /vegan/.test(diet);
  const filtered = (food: Food) => {
    const text = [food.id,food.name,...food.aliases].join(' ').toLowerCase();
    if ((vegetarian || vegan) && /egg|chicken|fish|meat|prawn|mutton/.test(text)) return false;
    return !vegan || /sambar|rasam|chana|dal|rice|tofu/.test(text) && !/ghee|butter|curd|milk|paneer/.test(text);
  };
  const recipes = !vegan && !vegetarian ? ledger.nutrition.recipes.map(recipeFood) : [];
  const recentIds = ledger.nutrition.entries.slice(-40).map((item) => item.food.id);
  return [...recipes,...catalog.filter((food) => regionalIds.some((id) => food.id === id || food.id.includes(id)))].filter(filtered)
    .flatMap((food) => {
      const grams = food.servings[0]?.grams ?? 100;
      const values = total([{id:food.id,food,grams}]).values;
      if (values.kcal === undefined || values.protein === undefined || (remaining.kcal !== undefined && values.kcal > remaining.kcal + 30)) return [];
      const goal = remaining.protein ?? 20;
      const macroPenalty = (['carbs','fat'] as const).reduce((penalty,key) => penalty + Math.max(0,(values[key] ?? 0) - (remaining[key] ?? 100))/10,0);
      const score = Math.min(values.protein,goal)/Math.max(10,goal) * 8 - macroPenalty + (recentIds.includes(food.id) ? 1 : 0) + (recipes.includes(food) ? 1 : 0);
      return [{food,grams,values,score}];
    }).sort((a,b) => b.score-a.score).slice(0,4);
}
export function mergeHealth(existing: HealthRecord[], incoming: HealthRecord[], start: string, kinds: string[], provider?: HealthRecord['source']) {
  const source = provider ?? incoming[0]?.source;
  if (!source) return existing;
  const valid = incoming.filter((record) => record.source === source && kinds.includes(record.kind) && Number.isFinite(record.value) && record.value >= 0);
  const latest = new Map(existing.filter((record) => !(record.source === source && record.day >= start && kinds.includes(record.kind))).map((record) => [record.id,record]));
  for (const record of valid) latest.set(record.id,record);
  return [...latest.values()].sort((a,b) => b.day.localeCompare(a.day)).slice(0,2500);
}
export function activitySteps(ledger: Ledger, day: string) {
  const native = ledger.coaching.health.filter((entry) => entry.day === day && entry.kind === 'Steps').map((entry) => entry.value);
  const value = Math.max(ledger.steps[day] ?? -1,...native);
  return value >= 0 ? value : null;
}
export function summary(ledger: Ledger, library: Exercise[], start: string, end: string) {
  const sessions = ledger.workouts.filter((entry) => !!entry.finishedAt && entry.day >= start && entry.day <= end);
  const muscle: Record<string,number> = {};
  let workingSets = 0, volume = 0;
  for (const session of sessions) for (const row of session.exercises) {
    const exercise = library.find((item) => item.id === row.exerciseId);
    const sets = row.sets.filter((set) => set.done && set.kind === 'Working' && numeric(set.reps) > 0);
    workingSets += sets.length;
    const multiplier = exercise && exercise.load !== 'single' ? 2 : 1;
    volume += sum(sets.map((set) => numeric(set.reps)*numeric(set.weight)*multiplier));
    if (exercise && sets.length) muscle[exercise.muscle] = (muscle[exercise.muscle] ?? 0) + sets.length;
  }
  const nutrition = ledger.nutrition.entries.filter((entry) => entry.day >= start && entry.day <= end);
  const intake = total(nutrition);
  const cardio = ledger.cardio.filter((entry) => entry.day >= start && entry.day <= end);
  const weighIns = ledger.measurements.filter((entry) => entry.day >= start && entry.day <= end && entry.weight > 0)
    .sort((a,b) => a.day.localeCompare(b.day));
  const recovery = ledger.coaching.recovery.filter((item) => item.day >= start && item.day <= end);
  return { sessions, workingSets, volume:round(volume,1), muscle, intake,
    loggedDays:new Set(nutrition.map((entry) => entry.day)).size, cardioCount:cardio.length, cardioMinutes:round(sum(cardio.map((item) => item.minutes))),
    weighIns, recovery, best:records(sessions) };
}
