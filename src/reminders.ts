import type { Coaching } from './coaching-data';
export function remindersSupported() { return false; }
export async function sendTestReminder() { return false; }
export async function scheduleReminders(_settings: Coaching, _prompt = false) { void _settings; void _prompt; return false; }
export async function cancelReminders() {}
export async function notifyPersonalRecord(_settings: Coaching) { void _settings; }
