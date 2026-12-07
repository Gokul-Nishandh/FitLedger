import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { local } from './local';

const channelId = 'workout-rest';
let queue = Promise.resolve();

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
  }),
});

export async function requestRestAlerts() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(channelId, {
      name: 'Workout rest timers', importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const permission = await Notifications.getPermissionsAsync();
  return permission.granted || (await Notifications.requestPermissionsAsync()).granted;
}

export function setRestAlert(seconds: number | null) {
  const next = queue.then(async () => {
    const previous = await local.get('rest-notification');
    if (previous) {
      await Notifications.cancelScheduledNotificationAsync(previous);
      await local.set('rest-notification', '');
    }
    if (seconds && (await Notifications.getPermissionsAsync()).granted) {
      const identifier = await Notifications.scheduleNotificationAsync({
        content: { title: 'Rest timer finished', body: 'Your next set is ready.' },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, channelId },
      });
      await local.set('rest-notification', identifier);
    }
  });
  queue = next.catch(() => {});
  return next;
}
