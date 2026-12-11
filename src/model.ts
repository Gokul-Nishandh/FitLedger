import { emptyCoaching, type Coaching } from './coaching-data';
import { z } from 'zod';
import { emptyNutrition, type Nutrition } from './nutrition-model';

export const goals = ['Fat loss', 'Muscle gain', 'Body recomposition', 'Maintenance'];
export const splits = ['Push Pull Legs', 'Upper Lower', 'Full Body', 'Bro Split', 'Custom'];
export const activities = ['Treadmill walking', 'Incline treadmill walking', 'Outdoor walking', 'Running', 'Cycling', 'Stair climber', 'Elliptical', 'Rowing', 'Swimming', 'HIIT'] as const;
export const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const setKinds = ['Working', 'Warm-up', 'Drop', 'Failure'];
export const profileSchema = z.object({
  name: z.string().trim().min(2), age: z.number().int().min(18).max(120),
  height: z.number().min(90).max(260), weight: z.number().min(30).max(500),
  targetWeight: z.number().min(30).max(500), goal: z.enum(goals as [string, ...string[]]),
  experience: z.string().min(1), activity: z.number().min(1.2).max(1.9),
  diet: z.string(), frequency: z.number().int().min(1).max(7), split: z.string().min(1),
  steps: z.number().int().min(1).max(100000), water: z.number().min(250).max(10000),
  units: z.enum(['Metric', 'Imperial']), equation: z.enum(['Female', 'Male', 'Skip']),
  calories: z.number().min(0).max(15000), protein: z.number().min(0).max(1000),
  carbs: z.number().min(0).max(2000), fat: z.number().min(0).max(1000),
});
export type Profile = z.infer<typeof profileSchema>;
export const defaults: Profile = {
  name: '', age: 0, height: 0, weight: 0, targetWeight: 0, goal: 'Maintenance',
  experience: 'Beginner', activity: 1.2, diet: '', frequency: 3, split: 'Full Body',
  steps: 8000, water: 2000, units: 'Metric', equation: 'Skip', calories: 0, protein: 0, carbs: 0, fat: 0,
};
export type Exercise = {
  id: string; name: string; muscle: string; secondary: string; equipment: string;
  type: 'Strength' | 'Cardio' | 'Mobility'; instructions: string; measure: 'Reps' | 'Time';
  load: 'single' | 'pair' | 'per side';
};
export type Template = { id: string; name: string; split: string; days: number[]; exercises: string[] };
export type SetEntry = { id: string; weight: string; reps: string; seconds: string; effort: string; effortScale: 'RPE' | 'RIR'; kind: string; done: boolean; measuredSeconds?: number };
export type WorkoutExercise = { id: string; exerciseId: string; notes: string; group: string; sets: SetEntry[] };
export type Workout = {
  id: string; name: string; templateId?: string; startedAt: number; day: string;
  finishedAt?: number; pausedAt?: number; pausedMs: number; notes: string; exercises: WorkoutExercise[];
  restUntil?: number; restSeconds?: number; restAlerts?: boolean;
  runningSet?: { id: string; workoutSecond: number; counted?: boolean };
};
export type Cardio = { id: string; day: string; activity: typeof activities[number]; minutes: number; speed: number; incline: number; distance: number; pace: number; heart: number; resistance: number; intensity: string; kcal: number; source?: 'gps'; steps?: number };
export type Measurement = { id: string; day: string; weight: number; waist: number; chest: number; arm: number; thigh: number; fat: number };
export type Photo = { id: string; day: string; path: string };
export type Ledger = {
  nutrition: Nutrition; coaching: Coaching;
  profile: Profile | null; custom: Exercise[]; favourites: string[]; templates: Template[];
  workouts: Workout[]; active: Workout | null; cardio: Cardio[]; cardioTemplates: Cardio[];
  measurements: Measurement[]; photos: Photo[];
  steps: Record<string, number>; water: { id: string; day: string; ml: number }[];
};
export const emptyLedger: Ledger = {
  nutrition: emptyNutrition, coaching: emptyCoaching,
  profile: null, custom: [], favourites: [], templates: [], workouts: [], active: null,
  cardio: [], cardioTemplates: [], measurements: [], photos: [], steps: {}, water: [],
};
export function dayKey(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
}
export function daysAgo(days: number, date = new Date()) {
  const result = new Date(date);
  result.setDate(result.getDate() - days);
  return dayKey(result);
}
export function validDay(day: string) {
  const date = new Date(day + 'T12:00:00');
  return !Number.isNaN(date.getTime()) && dayKey(date) === day;
}
export function estimateEnergy(profile: Profile) {
  if (profile.equation === 'Skip') return null;
  const bmr = 10 * profile.weight + 6.25 * profile.height - 5 * profile.age + (profile.equation === 'Male' ? 5 : -161);
  return { bmr: Math.round(bmr), tdee: Math.round(bmr * profile.activity) };
}
export function workoutStats(workout: Workout, library: Exercise[]) {
  let sets = 0, reps = 0, volume = 0;
  for (const row of workout.exercises) {
    const exercise = library.find((item) => item.id === row.exerciseId);
    for (const set of row.sets.filter((item) => item.done)) {
      sets += 1;
      reps += Number(set.reps);
      volume += Number(set.weight) * Number(set.reps) * (exercise?.load === 'single' ? 1 : exercise ? 2 : 1);
    }
  }
  return { sets, reps, volume };
}
export function elapsed(workout: Workout, now = Date.now()) {
  return Math.max(0, Math.floor(((workout.finishedAt ?? workout.pausedAt ?? now) - workout.startedAt - workout.pausedMs) / 1000));
}
export function records(workouts: Workout[]) {
  const best = new Map<string, number>();
  return [...workouts].sort((a, b) => (a.finishedAt ?? 0) - (b.finishedAt ?? 0)).flatMap((workout) =>
    workout.exercises.flatMap((row) => row.sets.flatMap((set) => {
      const reps = Number(set.reps);
      if (!set.done || reps < 1 || reps > 12 || Number(set.weight) <= 0) return [];
      const estimate = Number(set.weight) * (reps === 1 ? 1 : 1 + reps / 30);
      if (estimate <= (best.get(row.exerciseId) ?? 0)) return [];
      best.set(row.exerciseId, estimate);
      return [{ exerciseId: row.exerciseId, day: workout.day, estimate, setId: set.id }];
    })),
  );
}
export function cardioCalories(activity: Cardio['activity'], intensity: string, minutes: number, kg: number, speed = 0, incline = 0) {
  if (!(minutes > 0 && kg > 0)) return 0;
  if ((activity === 'Incline treadmill walking' || activity === 'Treadmill walking') && speed >= 3 && speed <= 6) {
    const metresPerMinute = speed * 1000 / 60;
    const oxygen = 3.5 + 0.1 * metresPerMinute + 1.8 * metresPerMinute * incline / 100;
    return Math.round(oxygen * kg * minutes / 200);
  }
  const baseline = [3.5, 5, 3.5, 8, 6, 8, 5, 6, 6, 8][activities.indexOf(activity)];
  const met = baseline * (intensity === 'Hard' ? 1.25 : intensity === 'Easy' ? 0.8 : 1);
  return Math.round(met * 3.5 * kg * minutes / 200);
}
export function rollingWeights(measurements: Measurement[]) {
  const sorted = measurements.filter((entry) => entry.weight > 0).sort((a, b) => a.day.localeCompare(b.day));
  return sorted.map((entry) => {
    const from = daysAgo(6, new Date(entry.day + 'T12:00:00'));
    const sample = sorted.filter((item) => item.day >= from && item.day <= entry.day);
    return { day: entry.day, value: sample.reduce((sum, item) => sum + item.weight, 0) / sample.length };
  });
}
export const measurementSchema = z.object({
  day: z.string().refine(validDay), weight: z.number().min(0).max(500),
  waist: z.number().min(0).max(350), chest: z.number().min(0).max(350),
  arm: z.number().min(0).max(200), thigh: z.number().min(0).max(250), fat: z.number().min(0).max(100),
}).refine((entry) => Object.values(entry).some((value) => typeof value === 'number' && value > 0), 'Enter at least one measurement.');
export const fromKg = (weight: number, profile: Profile | null) => profile?.units === 'Imperial' ? weight * 2.20462262 : weight;
export const toKg = (weight: number, profile: Profile | null) => profile?.units === 'Imperial' ? weight / 2.20462262 : weight;
export const weightUnit = (profile: Profile | null) => profile?.units === 'Imperial' ? 'lb' : 'kg';
export const decimal = (value: number) => Number(value.toFixed(1)).toLocaleString();
