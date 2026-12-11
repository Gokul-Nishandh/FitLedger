import type { FormExercise } from './pose-model';

export const maxClipSeconds = 120;
export const maxClipBytes = 32 * 1024 * 1024;
export const exportChunkBytes = 48 * 1024;
export const evidenceMime = ['video/webm','video/mp4'] as const;
export type ClipMime = typeof evidenceMime[number];
export type ExerciseClip = {
  id: string; owner: string; exercise: FormExercise; reps: number; seconds: number;
  recordedAt: number; media: Blob; mime: ClipMime; overlay: boolean;
};
export const fileName = (clip: Pick<ExerciseClip,'exercise'|'reps'|'recordedAt'|'mime'>) =>
  'FitLedger-' + clip.exercise.replace(/[^A-Za-z-]+/g,'-') + '-' + clip.reps + 'reps-' +
  new Date(clip.recordedAt).toISOString().replace(/[:.]/g,'-') + (clip.mime === 'video/mp4' ? '.mp4' : '.webm');
