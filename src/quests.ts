export const categories = ['discipline', 'intelligence', 'body', 'social', 'business', 'creativity'] as const;
export type Category = typeof categories[number];
export const frequencies = { one_time: 'One-time', daily: 'Daily', weekly: 'Weekly' } as const;
export type Frequency = keyof typeof frequencies;

export type QuestCard = {
  id: number;
  name: string;
  img_url: string | null;
  category: Category;
  level: number;
  current_xp: number | null;
  bonus_value: number;
};

export type QuestInput = {
  title: string;
  frequency: Frequency;
  category: Category;
  card_id: number | null;
  starts_at: string;
  reminder_enabled: boolean;
};

export type Quest = QuestInput & {
  id: string;
  revision: number;
  last_completed_at: string | null;
};

export const baseXp = 50;
export const baseCoins = 50;

export function synergyBonus(category: Category | null, card?: QuestCard) {
  if (!card || !category || card.category !== category) return 0;
  return card.bonus_value + Math.max(0, card.level - 1);
}

export function levelProgress(xp: number) {
  const level = Math.floor(Math.sqrt(Math.max(0, xp)) / 10) + 1;
  const min = ((level - 1) * 10) ** 2;
  const max = (level * 10) ** 2;
  return { level, percent: Math.floor(100 * (Math.max(0, xp) - min) / (max - min)) };
}

export function firstUpper(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function clockLabel(time: Date) {
  return time.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

export function dateLabel(time: Date, year = false) {
  return time.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: year ? 'numeric' : undefined });
}

export function dayStart(time: Date) {
  return new Date(time.getFullYear(), time.getMonth(), time.getDate());
}

// Calendar days, not 24-hour timers. The chosen local clock time survives DST.
export function onDay(day: Date, clock: Date, offset = 0) {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() + offset,
    clock.getHours(), clock.getMinutes());
}

export function questTiming(quest: Pick<Quest, 'starts_at' | 'frequency' | 'last_completed_at'>, now: Date) {
  const start = new Date(quest.starts_at);
  const completed = quest.last_completed_at ? new Date(quest.last_completed_at) : null;
  const today = dayStart(now);
  if (quest.frequency === 'one_time') {
    return { available: !completed && start >= today, date: start,
      reminder: !completed && start > now ? start : null };
  }

  const interval = quest.frequency === 'daily' ? 1 : 7;
  const reset = completed ? onDay(completed, start, interval) : start;
  const first = reset > start ? reset : start;
  const available = dayStart(first) <= today;
  if (!available) return { available, date: first, reminder: first };

  // A missed weekly occurrence stays available. Keep reminders on its original weekday.
  const behind = (today.getDay() - first.getDay() + 7) % interval;
  const date = onDay(today, start, -behind);
  const reminder = date > now ? date : onDay(today, start, interval - behind);
  return { available, date, reminder };
}

export function freeCards(cards: QuestCard[], quests: Quest[], editingId?: string) {
  const busy = new Set(quests.filter(q => q.id !== editingId).map(q => q.card_id));
  return cards.filter(card => !busy.has(card.id));
}

// Native daily/weekly triggers have no start date. Use dated reminders when
// the OS would otherwise ring before the quest starts or after it was completed.
export function reminderDates(quest: Quest, now: Date, count: number) {
  const first = questTiming(quest, now).reminder;
  if (!quest.reminder_enabled || !first) return [];
  if (quest.frequency === 'one_time') return [first];
  const clock = new Date(quest.starts_at);
  const step = quest.frequency === 'daily' ? 1 : 7;
  return Array.from({ length: count }, (_, n) => onDay(first, clock, step * n));
}
