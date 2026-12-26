import Feather from '@expo/vector-icons/Feather';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { ActivityIndicator, Keyboard, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { baseCoins, baseXp, categories, clockLabel, dateLabel, dayStart, firstUpper, freeCards,
  frequencies, onDay, questTiming, synergyBonus, type Category, type Frequency } from './quests';
import { color, font } from './theme';
import type { QuestController } from './useQuests';

type Picker = 'Category' | 'Linked Card' | 'Repeat';
const icons = { Category: 'grid', 'Linked Card': 'layers', Repeat: 'repeat' } as const;

function SelectField({ name, value, gold, image, select, disabled }: {
  name: Picker; value?: string; gold?: boolean; image?: string | null;
  select: () => void; disabled?: boolean;
}) {
  const tint = gold ? color.gold : color.muted;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={name + (value ? ', ' + value : '')}
      disabled={disabled} onPress={select} style={[s.field, gold && s.glow]}>
      {image ? <Image source={{ uri: image }} style={s.thumb} /> :
        <Feather name={icons[name]} size={18} color={tint} />}
      <View style={s.flex}>
        {value && <Text style={[s.small, { color: tint }]}>{name}</Text>}
        <Text numberOfLines={1} style={[s.text, !value && s.placeholder]}>{value || (name === 'Linked Card' ? 'Linked Card (optional)' : name)}</Text>
      </View>
      {!disabled && <Feather name="chevron-down" color={tint} size={19} />}
    </Pressable>
  );
}

export function QuestEditor({ controller: c }: { controller: QuestController }) {
  const editing = c.editor?.quest;
  const [title, setTitle] = useState(editing?.title ?? '');
  const [category, setCategory] = useState<Category | null>(editing?.category ?? null);
  const [cardId, setCardId] = useState<number | null>(editing?.card_id ?? null);
  const [frequency, setFrequency] = useState<Frequency>(editing?.frequency ?? 'one_time');
  const [start, setStart] = useState(() => {
    if (editing) return new Date(editing.starts_at);
    return new Date(Math.ceil((Date.now() + 15 * 60000) / 60000) * 60000);
  });
  const [notify, setNotify] = useState(editing?.reminder_enabled ?? true);
  const [picker, setPicker] = useState<Picker>();
  const [deleting, setDeleting] = useState(false);
  const [invalid, setInvalid] = useState('');
  const insets = useSafeAreaInsets();
  const available = freeCards(c.cards ?? [], c.quests ?? [], editing?.id);
  const card = available.find(item => item.id === cardId);
  const bonus = synergyBonus(category, card);
  const gold = bonus > 0;
  const saving = !!c.busy;
  const preview = questTiming({
    last_completed_at: editing?.last_completed_at ?? null, starts_at: start.toISOString(), frequency,
  }, c.now);
  const caption = picker ?? (deleting ? 'Delete Quest?' : editing ? 'Update Quest' : 'New Quest');

  function back() {
    if (saving) return;
    if (picker) setPicker(undefined);
    else if (deleting) setDeleting(false);
    else c.close();
  }
  function choose(name: Picker) {
    Keyboard.dismiss();
    setInvalid('');
    setPicker(name);
  }
  function schedule(mode: 'date' | 'time') {
    Keyboard.dismiss();
    const today = dayStart(new Date());
    DateTimePickerAndroid.open({
      mode, value: mode === 'date' && start < today ? today : start,
      minimumDate: mode === 'date' ? today : undefined,
      onValueChange: (_, chosen) => {
        setInvalid('');
        setStart(mode === 'date' ? onDay(chosen, start) : onDay(start, chosen));
      },
      onError: () => setInvalid('Could not open the picker. Try again.'),
    });
  }
  function submit() {
    if (!title.trim()) return setInvalid('Enter a quest name.');
    if (!category) return setInvalid('Choose a category.');
    if (cardId != null && !card) return setInvalid('This card is unavailable. Choose a different card.');
    if ((!editing || frequency === 'one_time') && start < dayStart(new Date()))
      return setInvalid('Choose today or a later date.');
    if (notify && frequency === 'one_time' && start.getTime() <= Date.now())
      return setInvalid('Choose a future reminder time or turn off the reminder.');
    void c.save({ title: title.trim(), frequency, category, card_id: cardId,
      starts_at: start.toISOString(), reminder_enabled: notify });
  }
  function option(label: string, active: boolean, apply: () => void, detail?: string, image?: string | null) {
    return (
      <Pressable key={label + (detail ?? '')} accessibilityRole="radio" accessibilityState={{ checked: active }}
        style={[s.field, active && s.picked]} onPress={() => { apply(); setPicker(undefined); }}>
        {image && <Image source={{ uri: image }} style={s.optionImage} contentFit="cover" />}
        <View style={s.flex}>
          <Text style={[s.text, active && s.gold]}>{label}</Text>
          {!!detail && <Text style={s.detail}>{detail}</Text>}
        </View>
        <Feather name={active ? 'check-circle' : 'circle'} size={18} color={active ? color.gold : color.border} />
      </Pressable>
    );
  }
  return (
    <Modal transparent animationType="slide" onRequestClose={back} statusBarTranslucent>
      <View style={[s.overlay, { paddingTop: insets.top + 10 }]}>
        <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={back} />
        <View style={s.sheet}>
          <LinearGradient colors={['#203654', '#121928']} style={s.header}>
            <View style={s.accent} />
            <Text style={s.heading} accessibilityRole="header">{caption}</Text>
            <Pressable accessibilityLabel={picker ? 'Back' : 'Close'} accessibilityRole="button"
              disabled={saving} onPress={back} style={s.close}>
              <Feather name={picker ? 'arrow-left' : 'x'} size={23} color={color.white} />
            </Pressable>
          </LinearGradient>
          <ScrollView key={caption} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
            contentContainerStyle={[s.body, { paddingBottom: insets.bottom + 22 }]}>
            {picker === 'Repeat' ? (Object.keys(frequencies) as Frequency[]).map(f =>
              option(frequencies[f], frequency === f, () => setFrequency(f),
                f === 'daily' ? 'Resets at midnight' : f === 'weekly' ? 'Returns 7 days after completion' : 'Complete once'))
            : picker === 'Category' ? categories.map(cat =>
              option(firstUpper(cat), category === cat, () => setCategory(cat), card?.category === cat ? 'Card synergy' : undefined))
            : picker === 'Linked Card' ? (
              <>
                {option('No card', cardId == null, () => setCardId(null))}
                {!available.length && <Text style={s.detail}>{c.cards?.length ? 'All your cards are already linked.' : 'You have no cards yet. You can still create a quest.'}</Text>}
                {available.map(item => option(item.name, item.id === cardId, () => setCardId(item.id),
                  'Lv.' + item.level + '   ·   ' + firstUpper(item.category) + (item.category === category ? '   ·   +' + synergyBonus(category, item) + ' coins' : ''), item.img_url))}
              </>
            ) : deleting ? (
              <>
                <Text style={s.text}>{'“' + title + '” and its reminders will be removed. You keep your cards and rewards.'}</Text>
                <Pressable accessibilityRole="button" disabled={saving} onPress={c.remove} style={[s.primary, s.danger]}>
                  <Text style={s.action}>{saving ? 'Deleting…' : 'Delete Quest'}</Text>
                </Pressable>
                <Pressable accessibilityRole="button" disabled={saving} onPress={back} style={s.secondary}><Text style={s.text}>Cancel</Text></Pressable>
                {!!c.error && <Text style={s.error}>{c.error}</Text>}
              </>
            ) : (
              <View style={s.form} pointerEvents={saving ? 'none' : 'auto'}>
                <TextInput value={title} onChangeText={value => { setTitle(value); setInvalid(''); }}
                  placeholder="Quest name" placeholderTextColor={color.muted} selectionColor={color.primary}
                  accessibilityLabel="Quest name" style={[s.field, s.text]} returnKeyType="done" />
                <SelectField name="Repeat" value={frequencies[frequency]} disabled={!!editing?.last_completed_at}
                  select={() => choose('Repeat')} />
                <SelectField name="Category" value={category ? firstUpper(category) : undefined}
                  gold={gold} select={() => choose('Category')} />
                <SelectField name="Linked Card" value={card?.name} image={card?.img_url} gold={gold}
                  select={() => choose('Linked Card')} />
                {gold && <LinearGradient colors={['#453620', '#242431']} start={{x:0,y:0}} end={{x:1,y:0}} style={s.bonus}>
                  <Feather name="link" color={color.gold} size={15} />
                  <Text accessibilityLiveRegion="polite" style={[s.synergy, s.flex]}>Synergy · +{bonus} coins · +{baseXp} card XP</Text>
                </LinearGradient>}
                {!!card && category != null && !gold && <Text style={s.detail}>Match the card’s {firstUpper(card.category)} category to activate synergy.</Text>}
                <Text style={s.caption}>Start date and time</Text>
                <View style={s.row}>
                  <Pressable accessibilityRole="button" onPress={() => schedule('date')} style={[s.field, s.flex]}>
                    <Feather name="calendar" color={color.primary} size={17} />
                    <Text style={s.date}>{dateLabel(start, true)}</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" onPress={() => schedule('time')} style={s.field}>
                    <Feather name="clock" color={color.primary} size={17} />
                    <Text style={s.date}>{clockLabel(start)}</Text>
                  </Pressable>
                </View>
                <View style={s.row}>
                  <Feather name="bell" color={color.muted} size={18} />
                  <View style={s.flex}>
                    <Text style={s.text}>Reminder</Text>
                    {notify && preview.reminder && <Text style={s.detail}>Next · {dateLabel(preview.reminder)}, {clockLabel(preview.reminder)}</Text>}
                  </View>
                  <Switch accessibilityLabel="Reminder" value={notify} onValueChange={v => { setNotify(v); setInvalid(''); }}
                    trackColor={{ true: '#2873AC', false: '#34425C' }} thumbColor={notify ? color.primary : color.muted} />
                </View>
                {!!(invalid || c.error) && <Text accessibilityLiveRegion="polite" style={s.error}>{invalid || c.error}</Text>}
                <View style={s.rewards}>
                  <Text style={s.detail}>Reward</Text>
                  <Text style={s.synergy}>+{baseCoins + bonus} coins</Text>
                  <Text style={s.xp}>+{baseXp} XP</Text>
                </View>
                <Pressable accessibilityRole="button" style={s.primary} disabled={saving} onPress={submit}>
                  {saving ? <ActivityIndicator color={color.white} /> : <Text style={s.action}>{editing ? 'Update Quest' : 'Create Quest'}</Text>}
                </Pressable>
                {!!editing && <Pressable accessibilityRole="button" style={s.secondary} onPress={() => setDeleting(true)}>
                  <Text style={s.error}>Delete Quest</Text>
                </Pressable>}
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  overlay: { flex: 1, backgroundColor: '#02050BC2', justifyContent: 'flex-end' },
  sheet: { alignSelf: 'center', width: '100%', maxWidth: 540, maxHeight: '100%', flexShrink: 1,
    backgroundColor: '#121928', borderWidth: 1, borderColor: '#34455C', borderTopLeftRadius: 26, borderTopRightRadius: 26, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: 22, paddingRight: 12, paddingVertical: 12, gap: 12 },
  heading: { flex: 1, color: color.white, fontFamily: font.bold, fontSize: 26 },
  accent: { width: 10, height: 10, backgroundColor: color.gold, transform: [{rotate:'45deg'}] },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 20, paddingTop: 6, gap: 10 },
  form: { gap: 12 },
  field: { minHeight: 55, borderWidth: 1, borderColor: '#33445F', borderRadius: 13, backgroundColor: '#0B1220',
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 8 },
  picked: { borderColor: color.gold },
  glow: { borderColor: '#FFDC81', backgroundColor: '#1C1B22', boxShadow: '0px 2px 12px 1px rgba(238, 181, 73, .52)' },
  gold: { color: color.gold },
  text: { fontFamily: font.regular, fontSize: 18, color: color.white },
  thumb: { height: 37, width: 30, borderRadius: 6 },
  optionImage: { height: 54, width: 43, borderRadius: 8 },
  small: { fontSize: 12, fontFamily: font.regular },
  placeholder: { color: color.muted },
  detail: { color: '#AABAD1', fontFamily: font.regular, fontSize: 15, marginTop: 2 },
  bonus: { paddingVertical: 9, paddingHorizontal: 12, borderRadius: 10, flexDirection: 'row', gap: 8, alignItems: 'center' },
  synergy: { fontFamily: font.bold, color: color.gold, fontSize: 16 },
  caption: { marginTop: 2, color: '#B3C1D3', fontSize: 16, fontFamily: font.regular },
  date: { fontFamily: font.regular, color: color.white, fontSize: 16, flexShrink: 1 },
  rewards: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 },
  xp: { color: '#80D3FF', fontSize: 16, fontFamily: font.bold },
  primary: { alignItems: 'center', justifyContent: 'center', borderRadius: 14, minHeight: 52, backgroundColor: '#359FE9' },
  action: { fontFamily: font.bold, fontSize: 19, color: '#FFFFFF' },
  error: { color: color.error, fontFamily: font.regular, fontSize: 16, textAlign: 'center' },
  secondary: { alignItems: 'center', padding: 10 },
  danger: { backgroundColor: '#A33346' },
});
