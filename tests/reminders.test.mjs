import { registerHooks } from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';

// Keep the production reconciliation code. Stand in only for Android OS calls.
const mockNotifications = `
  export const SchedulableTriggerInputTypes = { DAILY: 'daily', WEEKLY: 'weekly', DATE: 'date' };
  export const AndroidImportance = { HIGH: 4 };
  export const AndroidNotificationVisibility = { PRIVATE: 0 };
  export const setNotificationHandler = () => {};
  export const setNotificationChannelAsync = async () => {};
  export const scheduled = new Map();
  export const displayed = new Set();
  export const device = { granted: true, exact: true, next: null };
  export const getPermissionsAsync = async () => ({ granted: device.granted, status: device.granted ? 'granted' : 'denied' });
  export const getExactAlarmPermissionsAsync = async () => ({ granted: device.exact, canAskAgain: true });
  export const requestExactAlarmPermissionsAsync = async () => ({ granted: (device.exact = true) });
  export const getNextTriggerDateAsync = async () => device.next;
  export const getAllScheduledNotificationsAsync = async () => [...scheduled.values()];
  export const getPresentedNotificationsAsync = async () => [...displayed].map(identifier => ({request:{identifier}}));
  export const dismissNotificationAsync = async id => displayed.delete(id);
  export const scheduleNotificationAsync = async request => scheduled.set(request.identifier, request);
  export const cancelScheduledNotificationAsync = async id => scheduled.delete(id);
`;
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === './quests' && context.parentURL.endsWith('/reminders.ts'))
      return next('./quests.ts', context);
    if (specifier === 'expo-notifications' || specifier === 'react-native')
      return { shortCircuit: true, url: 'fixture:' + specifier };
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url.startsWith('fixture:')) return {
      format: 'module', shortCircuit: true,
      source: url === 'fixture:expo-notifications' ? mockNotifications
        : "export const Linking = {}; export const Platform = {OS:'android'};",
    };
    return next(url, context);
  },
});
const { syncReminders } = await import('../src/reminders.ts');
const { scheduled, displayed, device } = await import('expo-notifications');
hooks.deregister();

const future = new Date();
future.setDate(future.getDate() + 2);
future.setHours(9, 20, 0, 0);
const quest = {
  id: 'demo', revision: 1, title: 'Focus', frequency: 'one_time',
  reminder_enabled: true, starts_at: future.toISOString(), last_completed_at: null,
};
const first = () => [...scheduled.values()][0];
test.beforeEach(() => {
  scheduled.clear();
  displayed.clear();
  Object.assign(device, {granted: true, exact: true, next: null});
});

test('one notification per occurrence, rescheduled on edit and removed on completion', async () => {
  assert.equal(await syncReminders([quest]), 'ok');
  const previous = first().identifier;
  displayed.add(previous);
  await syncReminders([quest]);
  assert.equal(scheduled.size, 1);
  const updated = { ...quest, revision: 2, starts_at: new Date(+future + 60000).toISOString() };
  await syncReminders([updated]);
  assert.equal(scheduled.size, 1);
  assert.equal(displayed.size, 0);
  assert.equal(scheduled.has(previous), false);
  assert.equal(first().trigger.date.toISOString(), updated.starts_at);
  await syncReminders([{...updated, revision: 3, last_completed_at: new Date().toISOString()}]);
  assert.equal(scheduled.size, 0);
});

test('limited Android permissions are visible, and granting exact access replaces approximate alarms', async () => {
  device.granted = false;
  assert.equal(await syncReminders([quest]), 'blocked');
  assert.equal(scheduled.size, 0);
  device.granted = true;
  device.exact = false;
  assert.equal(await syncReminders([quest]), 'approximate');
  const previous = first().identifier;
  assert.equal(await syncReminders([quest], true), 'ok');
  assert.equal(scheduled.size, 1);
  assert.equal(scheduled.has(previous), false);
});

test('future daily reminders do not start early, then switch to native recurrence when eligible', async () => {
  const daily = { ...quest, frequency: 'daily' };
  device.next = Date.now() + 60000;
  await syncReminders([daily]);
  assert.equal(first().trigger.type, 'date');
  assert.equal(first().trigger.date.getTime(), +future);
  assert.ok([...scheduled.values()].every(item => item.trigger.date >= future));
  device.next = +future;
  await syncReminders([daily]);
  assert.equal(scheduled.size, 1);
  assert.equal(first().trigger.type, 'daily');
  await syncReminders([{...daily, reminder_enabled:false}]);
  assert.equal(scheduled.size, 0);
});

test('a queued logout or deletion cancels only Habit Pull reminders', async () => {
  scheduled.set('unrelated', { identifier: 'unrelated' });
  displayed.add('unrelated');
  await Promise.all([syncReminders([quest]), syncReminders([])]);
  assert.deepEqual([...scheduled.keys()], ['unrelated']);
  assert.deepEqual([...displayed], ['unrelated']);
});
