import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';
import { reminderDates, type Quest } from './quests';

export type ReminderStatus = 'ok' | 'blocked' | 'approximate' | 'failed';
const channelId = 'quest-reminders';
const prefix = 'habit-pull-quest-';
const android = Platform.OS === 'android';

if (android) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
    }),
  });
}

async function makeRequests(quest: Quest, now: Date, lookahead: number) {
  const dates = reminderDates(quest, now, lookahead);
  if (!dates.length) return [];
  const first = dates[0];
  const clock = new Date(quest.starts_at);
  const baseId = prefix + quest.id + '-' + quest.revision + '-';
  const content = { title: 'Habit Pull', body: quest.title, sound: 'default',
    data: { questId: quest.id } };
  const time = { hour: clock.getHours(), minute: clock.getMinutes(), channelId };
  if (quest.frequency !== 'one_time') {
    const trigger = quest.frequency === 'daily'
      ? { ...time, type: Notifications.SchedulableTriggerInputTypes.DAILY as const }
      : { ...time, type: Notifications.SchedulableTriggerInputTypes.WEEKLY as const, weekday: first.getDay() + 1 };
    const next = await Notifications.getNextTriggerDateAsync(trigger);
    if (next === first.getTime()) {
      const identifier = baseId + [quest.frequency, quest.frequency === 'weekly' ? first.getDay() : 0,
        time.hour, time.minute].join('-');
      return [{ identifier, content, trigger }];
    }
  }
  return dates.map(date => ({
    identifier: baseId + date.getTime(), content,
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE as const, date, channelId },
  }));
}

async function reconcile(quests: Quest[], settings: boolean): Promise<ReminderStatus> {
  const now = new Date();
  const active = quests.filter(q => reminderDates(q, now, 1).length > 0);
  let status: ReminderStatus = 'ok';
  const requests: (Notifications.NotificationRequestInput & { identifier: string })[] = [];
  if (active.length) {
    await Notifications.setNotificationChannelAsync(channelId, {
      name: 'Quest reminders', importance: Notifications.AndroidImportance.HIGH,
      sound: 'default', lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
    });
    let permission = await Notifications.getPermissionsAsync();
    if (permission.status === 'undetermined' || (settings && !permission.granted && permission.canAskAgain)) {
      permission = await Notifications.requestPermissionsAsync();
    }
    if (!permission.granted) {
      status = 'blocked';
      if (settings && !permission.canAskAgain) await Linking.openSettings();
    } else {
      let exact = await Notifications.getExactAlarmPermissionsAsync();
      if (!exact.granted && settings && exact.canAskAgain) exact = await Notifications.requestExactAlarmPermissionsAsync();
      if (!exact.granted) status = 'approximate';
      // Leave headroom for other alarms. Refresh the dated window on every foreground.
      const window = Math.max(1, Math.min(28, Math.floor(320 / active.length)));
      for (const q of active) requests.push(...await makeRequests(q, now, window));
    }
  }

  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const existing = new Set(scheduled.map(r => r.identifier));
  const wanted = new Set(requests.map(r => r.identifier));
  for (const id of existing) {
    if (id.startsWith(prefix) && !wanted.has(id)) await Notifications.cancelScheduledNotificationAsync(id);
  }
  for (const { request } of await Notifications.getPresentedNotificationsAsync()) {
    if (request.identifier.startsWith(prefix) &&
        !quests.some(q => q.reminder_enabled && request.identifier.startsWith(prefix + q.id + '-' + q.revision + '-'))) {
      await Notifications.dismissNotificationAsync(request.identifier);
    }
  }
  for (const request of requests) {
    if (!existing.has(request.identifier)) await Notifications.scheduleNotificationAsync(request);
  }
  return status;
}

// Serialize permission prompts and changes from save, completion, foreground and logout.
let queue: Promise<ReminderStatus> = Promise.resolve('ok');
export function syncReminders(quests: Quest[], settings = false) {
  if (!android) return Promise.resolve<ReminderStatus>('ok');
  queue = queue.then(() => reconcile(quests, settings)).catch(() => 'failed' as const);
  return queue;
}
