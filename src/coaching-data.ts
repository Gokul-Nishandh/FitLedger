export type RecoveryEntry = { id: string; day: string; sleep: number | null; quality: number | null; restingHeart: number | null; soreness: number | null; energy: number | null };
export const healthKinds = ['Steps', 'Walking and running distance', 'Exercise sessions', 'Active energy', 'Heart rate', 'Sleep', 'Weight'] as const;
export type HealthKind = typeof healthKinds[number];
export type HealthRecord = { id: string; source: 'Health Connect' | 'Apple Health'; kind: HealthKind; day: string; value: number; label?: string; start?: string; end?: string };
export const reminderKinds = ['Workout', 'Water', 'Meals', 'Weight', 'Weekly report', 'Personal record', 'Activity'] as const;
export type ReminderKind = typeof reminderKinds[number];
export type Reminder = { kind: ReminderKind; hour: number; minute: number; frequency: 'Daily' | 'Weekly'; weekday: number };
export type ProgressionChoice = { id: string; session: string; status: 'accepted' | 'dismissed'; weight: number; reps: number };
export type Coaching = {
  recovery: RecoveryEntry[]; health: HealthRecord[]; progression: ProgressionChoice[];
  repRanges: Record<string, { low: number; high: number }>; targetRange: { low: number; high: number };
  allergies: string[]; aiConsent: boolean; language: 'English' | 'தமிழ்'; reduceMotion: boolean;
  reminders: Reminder[]; quietHours: { start: number; end: number } | null; healthPermissions: HealthKind[];
};
export const emptyCoaching: Coaching = {
  recovery: [], health: [], progression: [], repRanges: {}, targetRange: { low: 8, high: 12 }, allergies: [], aiConsent: false,
  language: 'English', reduceMotion: false, reminders: [], quietHours: null, healthPermissions: [],
};
