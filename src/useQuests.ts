import type { SupabaseClient } from '@supabase/supabase-js';
import { useAudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { Quest, QuestCard, QuestInput } from './quests';
import { dayStart } from './quests';
import { completeQuest, deleteQuest, fetchQuests, questError, saveQuest, type Completion } from './questStore';
import { syncReminders, type ReminderStatus } from './reminders';

type Library = { quests: Quest[]; cards: QuestCard[] };
type Award = Completion & { id: string; cardName?: string; title: string };

export function useQuests(client: SupabaseClient, userId: string, onAward: (result: Completion) => void) {
  const [library, setLibrary] = useState<Library>();
  const [now, setNow] = useState(() => new Date());
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [editor, setEditor] = useState<{ quest?: Quest }>();
  const [award, setAward] = useState<Award>();
  const [reminderStatus, setReminderStatus] = useState<ReminderStatus>('ok');
  const player = useAudioPlayer(require('../assets/habit/complete.wav'));
  const request = useRef(0);
  const locked = useRef(false);
  const reminderGeneration = useRef(0);
  const refreshReminders = useCallback((quests: Quest[], settings = false) => {
    const current = ++reminderGeneration.current;
    void syncReminders(quests, settings).then(result => {
      if (current === reminderGeneration.current) setReminderStatus(result);
    });
  }, []);

  const refresh = useCallback(async () => {
    if (locked.current) return;
    const generation = ++request.current;
    setLoading(true);
    try {
      const result = await fetchQuests(client, userId);
      if (generation !== request.current) return;
      setLibrary(result);
      setError('');
      refreshReminders(result.quests);
    } catch (reason) {
      if (generation === request.current) setError(questError(reason));
    } finally {
      if (generation === request.current) setLoading(false);
    }
  }, [client, userId, refreshReminders]);

  useEffect(() => {
    void refresh();
    let day = dayStart(new Date()).getTime();
    const tick = (force: boolean) => {
      const date = new Date();
      const next = dayStart(date).getTime();
      setNow(date);
      if (force || next !== day) void refresh();
      day = next;
    };
    const timer = setInterval(() => tick(false), 15000);
    const sub = AppState.addEventListener('change', state => { if (state === 'active') tick(true); });
    return () => { request.current++; clearInterval(timer); sub.remove(); };
  }, [refresh]);

  useEffect(() => {
    if (!award) return;
    const timer = setTimeout(() => setAward(undefined), 2200);
    return () => clearTimeout(timer);
  }, [award]);

  function open(quest?: Quest) {
    if (!library || locked.current) return;
    setError('');
    setEditor({ quest });
  }
  function close() {
    if (locked.current) return;
    setEditor(undefined);
    setError('');
  }

  async function mutate(action: 'save' | 'delete' | 'complete', target?: Quest, input?: QuestInput) {
    if (!library || locked.current) return;
    locked.current = true;
    const generation = ++request.current;
    setBusy(target?.id ?? 'new');
    setLoading(false);
    setError('');
    let updated = library;
    try {
      if (action === 'save' && input) {
        const saved = await saveQuest(client, input, target);
        updated = { ...library, quests: [...library.quests.filter(q => q.id !== saved.id), saved] };
      } else if (action === 'delete' && target) {
        await deleteQuest(client, target);
        updated = { ...library, quests: library.quests.filter(q => q.id !== target.id) };
      } else if (action === 'complete' && target) {
        const result = await completeQuest(client, target);
        if (generation !== request.current) return;
        const card = library.cards.find(c => c.id === target.card_id);
        updated = {
          quests: library.quests.map(q => q.id !== target.id ? q : {
            ...q, revision: q.revision + 1, last_completed_at: result.completed_at,
            card_id: q.frequency === 'one_time' ? null : q.card_id,
          }),
          cards: library.cards.map(c => c.id === target.card_id && result.card_level != null
            ? { ...c, level: result.card_level, current_xp: result.card_xp } : c),
        };
        onAward(result);
        setAward({ ...result, id: target.id, title: target.title, cardName: card?.name });
        void player.seekTo(0).then(() => player.play()).catch(() => undefined);
      }
      if (generation !== request.current) return;
      setEditor(undefined);
      setNow(new Date());
      setLibrary(updated);
      refreshReminders(updated.quests);
    } catch (reason) {
      if (generation !== request.current) return;
      setError(questError(reason));
      // A network interruption can happen after the transaction was committed.
      // Refresh before the player retries. The revision is also checked in SQL.
      try {
        const fresh = await fetchQuests(client, userId);
        if (generation !== request.current) return;
        setLibrary(fresh);
        refreshReminders(fresh.quests);
        if (target && !fresh.quests.some(q => q.id === target.id && q.revision === target.revision)) {
          setEditor(undefined);
        }
      } catch { /* Keep the retry message visible. */ }
    } finally {
      locked.current = false;
      setBusy('');
    }
  }

  return {
    ...library, now, busy, loading, error, editor, open, close, refresh, award, reminderStatus,
    fixReminders: () => library && refreshReminders(library.quests, true),
    save: (input: QuestInput) => mutate('save', editor?.quest, input),
    remove: () => mutate('delete', editor?.quest),
    complete: (quest: Quest) => mutate('complete', quest),
  };
}
export type QuestController = ReturnType<typeof useQuests>;
