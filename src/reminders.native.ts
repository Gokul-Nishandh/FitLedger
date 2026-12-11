import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { Coaching, ReminderKind } from './coaching-data';
import { useLedger } from './store';
const marker = 'fitledger-reminder';
const channel = 'fitledger-reminders';
const titles: Record<ReminderKind,string> = {
  Workout:'Time for your planned workout',Water:'Water check-in',Meals:'Log a meal when you’re ready',Weight:'Time for your weight check-in',
  'Weekly report':'Your weekly fitness summary is ready','Personal record':'You logged a new estimated personal record',Activity:'Check your activity goal',
};
export function remindersSupported() { return true; }
let queue: Promise<unknown> = Promise.resolve();
function enqueue<T>(action:()=>Promise<T>) {
  const operation = queue.then(action);
  queue = operation.catch(() => {});
  return operation;
}
function quiet(settings: Coaching, hour: number) {
  const time = settings.quietHours;
  if (!time || time.start === time.end) return false;
  return time.start < time.end ? hour >= time.start && hour < time.end : hour >= time.start || hour < time.end;
}
async function clear() {
  const items = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(items.filter((item) => item.content.data?.group === marker)
    .map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier)));
}
export function cancelReminders() { return enqueue(clear); }
async function allowReminders(prompt:boolean) {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(channel,{name:'FitLedger reminders',importance:Notifications.AndroidImportance.DEFAULT});
  }
  const permission = await Notifications.getPermissionsAsync();
  return permission.granted || (prompt && (await Notifications.requestPermissionsAsync()).granted);
}
export function sendTestReminder() {
  return enqueue(async () => {
    if (!await allowReminders(true)) return false;
    await Notifications.scheduleNotificationAsync({
      content:{title:'FitLedger notifications',body:'Workout and wellness reminders can reach this device.'},
      trigger:{channelId:channel},
    });
    return true;
  });
}
export function scheduleReminders(settings: Coaching, prompt = false) {
  const scope = useLedger.getState().scope;
  return enqueue(async () => {
    if (!scope || useLedger.getState().scope !== scope) return false;
    if (!await allowReminders(prompt) || useLedger.getState().scope !== scope) return false;
    await clear();
    const daily = Notifications.SchedulableTriggerInputTypes.DAILY;
    const weekly = Notifications.SchedulableTriggerInputTypes.WEEKLY;
    for (const reminder of settings.reminders) {
      if (reminder.kind === 'Personal record') continue;
      const hour = quiet(settings,reminder.hour) ? settings.quietHours!.end : reminder.hour;
      const weekday = hour < reminder.hour ? reminder.weekday % 7 + 1 : reminder.weekday;
      const base = {channelId:channel,hour,minute:hour === reminder.hour ? reminder.minute : 0};
      await Notifications.scheduleNotificationAsync({content:{title:'FitLedger',body:titles[reminder.kind],data:{group:marker}},
        trigger:reminder.frequency === 'Daily' ? {type:daily,...base} : {type:weekly,...base,weekday}});
    }
    return true;
  });
}
export function notifyPersonalRecord(settings: Coaching) {
  const scope = useLedger.getState().scope;
  return enqueue(async () => {
    if (!scope || !settings.reminders.some((item) => item.kind === 'Personal record') || quiet(settings,new Date().getHours()) ||
      !await allowReminders(false) || useLedger.getState().scope !== scope) return;
    await Notifications.scheduleNotificationAsync({content:{title:'FitLedger',body:titles['Personal record']},trigger:{channelId:channel}});
  });
}
