import type { SupabaseClient } from '@supabase/supabase-js';
import type { Quest, QuestCard, QuestInput } from './quests';

const columns = 'id, title, frequency, category, card_id, starts_at, reminder_enabled, last_completed_at, revision';
type CatalogCard = Pick<QuestCard, 'name' | 'img_url' | 'category' | 'bonus_value'>;

export async function fetchQuests(client: SupabaseClient, userId: string) {
  const [tasks, owned] = await Promise.all([
    client.from('habit_quests').select(columns).eq('user_id', userId).order('starts_at'),
    client.from('user_cards')
      .select('id, level, current_xp, card:characters_cards!avatar_id(name, img_url, category, bonus_value)')
      .eq('user_id', userId)
      .returns<{ id: number; level: number | null; current_xp: number; card: CatalogCard | null }[]>(),
  ]);
  if (tasks.error) throw tasks.error;
  if (owned.error) throw owned.error;
  const cards: QuestCard[] = owned.data.flatMap(({ id, level, current_xp, card }) =>
    card ? [{ ...card, id, level: level ?? 1, current_xp }] : []);
  return { quests: tasks.data as Quest[], cards };
}

export async function saveQuest(client: SupabaseClient, input: QuestInput, editing?: Quest) {
  const table = client.from('habit_quests');
  // Postgres supplies the owner from auth.uid(). Reject stale forms from other devices.
  const mutation = editing
    ? table.update({ ...input, revision: editing.revision + 1 }).eq('id', editing.id).eq('revision', editing.revision)
    : table.insert(input);
  const { data, error } = await mutation.select(columns).single<Quest>();
  if (error) throw error;
  return data;
}

export async function deleteQuest(client: SupabaseClient, quest: Quest) {
  const { error } = await client.from('habit_quests').delete()
    .eq('id', quest.id).eq('revision', quest.revision).select('id').single();
  if (error) throw error;
}

export type Completion = {
  total_xp: number;
  coins: number;
  level: number;
  bonus: number;
  card_xp: number | null;
  card_level: number | null;
  completed_at: string;
};

export async function completeQuest(client: SupabaseClient, quest: Quest) {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const { data, error } = await client.rpc('complete_habit_quest', {
    p_id: quest.id, p_revision: quest.revision, p_zone: zone || 'UTC',
  });
  if (error) throw error;
  return data as Completion;
}

export function questError(error: unknown) {
  const { code, message } = (error || {}) as {code?: string; message?: string};
  if (code === '23505') return 'This card is already linked to another quest.';
  if (code === 'PGRST116' || message === 'quest_changed' || message === 'quest_unavailable')
    return 'This quest has changed. Check the latest list.';
  return 'Could not sync your quests. Check your connection and try again.';
}
