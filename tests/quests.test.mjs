import test from 'node:test';
import assert from 'node:assert/strict';
import { freeCards, levelProgress, questTiming, reminderDates, synergyBonus } from '../src/quests.ts';

process.env.TZ = 'Europe/Lisbon';
const at = value => new Date(value);
const iso = value => at(value).toISOString();
const daily = {
  id: 'a', title: 'Read', starts_at: iso('2026-03-26T09:30'), frequency: 'daily',
  reminder_enabled: true, card_id: 1, category: 'discipline', last_completed_at: null,
};
const card = { id: 1, level: 1, bonus_value: 15, category: 'discipline' };

test('only matching, non-empty categories give a bonus and each extra level adds one coin', () => {
  assert.equal(synergyBonus(null), 0);
  assert.equal(synergyBonus('discipline'), 0);
  assert.equal(synergyBonus('body', card), 0);
  assert.equal(synergyBonus('discipline', card), 15);
  assert.equal(synergyBonus('discipline', { ...card, level: 2 }), 16);
  assert.deepEqual(levelProgress(100), { level: 2, percent: 0 });
  assert.deepEqual(levelProgress(250), { level: 2, percent: 50 });
});

test('one owned card can be linked once, including while its recurring quest is resting', () => {
  assert.deepEqual(freeCards([card], [daily]), []);
  assert.deepEqual(freeCards([card], [daily], 'a'), [card]);
  assert.deepEqual(freeCards([card], [{ ...daily, card_id: null }]), [card]);
});

test('one-time quests show until their local day ends and notify only once', () => {
  const q = { ...daily, frequency: 'one_time' };
  const now = at('2026-03-25T09:30');
  assert.equal(questTiming(q, now).available, true);
  assert.deepEqual(reminderDates(q, now, 12), [at(q.starts_at)]);
  assert.deepEqual(reminderDates(q, at('2026-03-26T12:00'), 5), []);
  assert.equal(questTiming(q, at('2026-03-27T00:00')).available, false);
  assert.deepEqual(reminderDates({ ...q, last_completed_at: now.toISOString() }, now, 5), []);
});

test('daily quests never ring before the start day and reset at local midnight', () => {
  const now = at('2026-03-24T11:00');
  assert.equal(questTiming(daily, now).available, false);
  assert.equal(reminderDates(daily, now, 3)[0].toISOString(), daily.starts_at);
  const completed = { ...daily, last_completed_at: iso('2026-03-26T07:15') };
  assert.equal(questTiming(completed, at('2026-03-26T23:59')).available, false);
  assert.equal(questTiming(completed, at('2026-03-27T00:00')).available, true);
  assert.equal(questTiming(completed, at('2026-03-26T08:30')).reminder.toISOString(), iso('2026-03-27T09:30'));
});

test('local reminders retain their hour when daylight saving time changes', () => {
  const dates = reminderDates(daily, at('2026-03-28T07:00'), 3);
  assert.deepEqual(dates.map(d => d.getHours()), [9, 9, 9]);
  assert.equal(dates[1].getTime() - dates[0].getTime(), 23 * 3600000);
  const later = reminderDates(daily, at('2026-10-24T07:00'), 2);
  assert.equal(later[1].getTime() - later[0].getTime(), 25 * 3600000);
});

test('weekly follows the actual completion day plus seven local calendar days', () => {
  const weekly = { ...daily, frequency: 'weekly', last_completed_at: iso('2026-03-28T19:00') };
  const now = at('2026-04-03T23:59');
  assert.equal(questTiming(weekly, now).available, false);
  assert.equal(questTiming(weekly, at('2026-04-04T00:00')).available, true);
  assert.deepEqual(reminderDates(weekly, now, 2), [at('2026-04-04T09:30'), at('2026-04-11T09:30')]);
  assert.equal(questTiming(weekly, at('2026-04-06T15:00')).reminder.toISOString(), iso('2026-04-11T09:30'));
});

test('editing moves the reminder, opting out removes it', () => {
  const edited = { ...daily, starts_at: iso('2026-04-10T18:45') };
  const now = at('2026-03-28T11:00');
  assert.deepEqual(reminderDates(edited, now, 1), [at('2026-04-10T18:45')]);
  assert.deepEqual(reminderDates({ ...edited, reminder_enabled: false }, now, 1), []);
});
