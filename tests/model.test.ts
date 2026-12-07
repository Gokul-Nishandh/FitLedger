import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { exercises } from '../src/exercises';
import { guideFor, recommendations, starterPicks } from '../src/exercise-guides';
import { frameSvg } from '../src/exercise-motion';
import { cardioCalories, defaults, elapsed, estimateEnergy, measurementSchema, profileSchema, records, rollingWeights, validDay, workoutStats, type Workout } from '../src/model';

test('catalog covers the full muscle inventory with unique keys', () => {
  assert.ok(exercises.length >= 100);
  assert.equal(new Set(exercises.map((exercise) => exercise.id)).size, exercises.length);
  assert.equal(new Set(exercises.map((exercise) => exercise.muscle)).size, 12);
});

test('every built-in exercise has a movement clip and anatomical guidance', async () => {
  assert.ok(exercises.length >= 160);
  const manifest = await readFile('src/exercise-clips.generated.ts', 'utf8');
  for (const exercise of exercises) {
    const guide = guideFor(exercise);
    assert.ok(guide, exercise.name);
    assert.ok(guide.primary.length && guide.form.length);
    assert.notEqual(frameSvg(guide.movement, exercise.name, exercise.muscle, 0, guide.variant),
      frameSvg(guide.movement, exercise.name, exercise.muscle, 0.45, guide.variant));
    assert.ok(manifest.includes('"' + exercise.id + '": require('));
    const clip = await readFile('assets/exercise-clips/' + exercise.id + '.mp4');
    assert.equal(clip.toString('ascii', 4, 8), 'ftyp', exercise.name);
    assert.ok(clip.includes(Buffer.from('mdat')), exercise.name);
  }
});

test('starter picks exist and alternatives stay within the same training area', () => {
  for (const pick of starterPicks) assert.ok(exercises.some((item) => item.name === pick));
  const bench = exercises.find((item) => item.name === 'Incline Dumbbell Press')!;
  const matches = recommendations(bench, exercises);
  assert.equal(matches[0].exercise.name, 'Bench Press');
  assert.ok(matches.every((item) => item.exercise.id !== bench.id && item.exercise.muscle === bench.muscle));
});

test('onboarding validates profile and estimates maintenance without prescribing a deficit', () => {
  assert.equal(profileSchema.safeParse(defaults).success, false);
  const profile = { ...defaults, name: 'Test Athlete', age: 30, height: 180, weight: 80, targetWeight: 76, equation: 'Male' as const };
  assert.equal(profileSchema.safeParse(profile).success, true);
  assert.deepEqual(estimateEnergy(profile), { bmr: 1780, tdee: 2136 });
  assert.equal(estimateEnergy({ ...profile, equation: 'Skip' }), null);
});

const set = { id: 'set-1', reps: '10', weight: '20', done: true, seconds: '', effort: '8', effortScale: 'RPE' as const, kind: 'Working' };
const workout: Workout = {
  id: 'workout', name: 'Push', day: '2026-12-07', startedAt: 1000, pausedMs: 3000, finishedAt: 14000, notes: '',
  exercises: [{ id: 'row', exerciseId: 'dumbbell-bench-press', notes: '', group: '', sets: [set, { ...set, id: 'set-2', done: false, weight: '999' }] }],
};
test('workout statistics use completed sets, load conventions and paused duration', () => {
  assert.deepEqual(workoutStats(workout, exercises), { sets: 1, reps: 10, volume: 400 });
  assert.equal(elapsed(workout), 10);
  assert.equal(elapsed({ ...workout, finishedAt: undefined, pausedAt: 10000 }, 100000), 6);
});
test('personal records ignore incomplete and overly high rep sets', () => {
  const later = { ...workout, finishedAt: 15000, exercises: [{ ...workout.exercises[0], sets: [{ ...set, weight: '100', reps: '15' }] }] };
  const best = records([later, workout]);
  assert.equal(best.length, 1);
  assert.ok(Math.abs(best[0].estimate - 26.6666667) < 0.0001);
  assert.equal(best[0].setId, 'set-1');
});
test('cardio estimates apply incline and require actual body weight', () => {
  assert.equal(cardioCalories('Incline treadmill walking', 'Moderate', 40, 80, 5, 12), 477);
  assert.equal(cardioCalories('Running', 'Moderate', 30, 70), 294);
  assert.equal(cardioCalories('Running', 'Moderate', 30, 0), 0);
});
test('measurements validate dates and average the previous seven calendar days', () => {
  const entry = { id: 'a', day: '2026-12-01', weight: 80, waist: 0, chest: 0, arm: 0, thigh: 0, fat: 0 };
  assert.equal(validDay('2026-02-30'), false);
  assert.equal(measurementSchema.safeParse(entry).success, true);
  assert.equal(measurementSchema.safeParse({ ...entry, weight: 0 }).success, false);
  assert.deepEqual(rollingWeights([entry, { ...entry, day: '2026-12-07', weight: 78 }, { ...entry, day: '2026-12-08', weight: 76 }]).map((item) => item.value), [80, 79, 77]);
});
