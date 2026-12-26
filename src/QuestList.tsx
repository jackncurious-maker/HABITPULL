import Feather from '@expo/vector-icons/Feather';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { baseCoins, baseXp, clockLabel, dateLabel, firstUpper, frequencies, questTiming, synergyBonus } from './quests';
import type { QuestController } from './useQuests';
import { color, font } from './theme';

const messages = {
  ok: '',
  failed: 'Reminders could not sync. Tap to retry.',
  blocked: 'Allow notifications to receive reminders.',
  approximate: 'Android may delay reminders. Check timing access.',
  limited: 'Reminders are on. Android may delay them on this device.',
};

export function QuestList({ controller: c }: { controller: QuestController }) {
  const [expanded, setExpanded] = useState(false);
  const items = (c.quests ?? []).filter(q => q.frequency !== 'one_time' || !q.last_completed_at)
    .map(q => ({ q, ...questTiming(q, c.now) })).sort((a,b) => +a.date - +b.date);
  const today = items.filter(item => item.available);
  const later = items.filter(item => !item.available);
  function tile({ q, date, available }: typeof items[number]) {
    const card = c.cards?.find(item => item.id === q.card_id);
    const bonus = synergyBonus(q.category, card);
    const gold = bonus > 0;
    return (
      <LinearGradient key={q.id}
        colors={gold ? ['#222433', '#111A2B', '#0E1624'] : ['#141E30', '#0A111D', '#0B1421']}
        style={[s.tile, gold && s.linked]}>
        <Pressable onPress={() => c.open(q)} accessibilityRole="button" disabled={!!c.busy}
          accessibilityLabel={'Edit ' + q.title} style={s.row}>
          {card?.img_url && <Image style={[s.thumb, gold && s.frame]} source={{ uri: card.img_url }} />}
          <View style={s.flex}>
            <Text style={s.title} numberOfLines={2}>{q.title}</Text>
            <View style={s.info}>
              <Feather name={gold ? 'link' : 'grid'} size={12} color={gold ? color.gold : color.muted} />
              <Text numberOfLines={1} style={[s.meta, gold && s.gold]}>
                {firstUpper(q.category)}{card ? ' · ' + card.name : ''}
              </Text>
            </View>
          </View>
          <View style={s.when}>
            <Text style={s.date}>{dateLabel(date)}</Text>
            <View style={s.info}>
              {q.reminder_enabled && <Feather name="bell" color={color.primary} size={12} />}
              <Text style={s.meta}>{clockLabel(date)}</Text>
            </View>
          </View>
          <Feather name="chevron-right" size={16} color={color.muted} />
        </Pressable>
        <View style={s.rule} />
        <View style={s.row}>
          <View style={[s.info, s.flex, s.wrap]}>
            <View style={s.pill}>
              <Image style={s.coin} source={require('../assets/habit/coin.svg')} />
              <Text style={[s.tag, s.gold]}>+{baseCoins + bonus}</Text>
            </View>
            <View style={s.pill}>
              <Feather name="zap" size={12} color="#7BCEFC" />
              <Text style={s.tag}>{baseXp} XP</Text>
            </View>
            <Text style={s.meta}>{frequencies[q.frequency]}</Text>
          </View>
          <Pressable accessibilityRole="button" disabled={!!c.busy}
            onPress={() => available ? c.complete(q) : c.open(q)}
            style={({pressed}) => [s.button, pressed && { opacity: 0.6 }]}>
            {c.busy === q.id && !c.editor ? <ActivityIndicator color={color.primary} /> :
              <Text style={s.action}>{available ? 'Complete' : 'Edit'}</Text>}
          </Pressable>
        </View>
      </LinearGradient>
    );
  }
  return (
    <View style={s.list}>
      {!!c.error && !c.editor && <Pressable accessibilityRole="button" onPress={c.refresh} style={s.notice}>
        <Text style={s.error}>{c.error}   Retry</Text>
      </Pressable>}
      {c.reminderStatus !== 'ok' && <Pressable accessibilityRole={c.reminderStatus === 'limited' ? 'text' : 'button'}
        disabled={c.reminderStatus === 'limited'} style={s.notice} onPress={c.fixReminders}>
        <Feather name="bell" size={16} color={color.gold} />
        <Text style={[s.meta, s.gold, s.flex]}>{messages[c.reminderStatus]}</Text>
        {c.reminderStatus !== 'limited' && <Feather name="chevron-right" size={16} color={color.gold} />}
      </Pressable>}
      {!c.quests && c.loading && <ActivityIndicator color={color.primary} />}
      {today.map(tile)}
      {c.quests && !today.length && <Pressable style={s.empty} onPress={() => c.open()} accessibilityRole="button">
        <Feather name={later.length ? 'check-circle' : 'plus-circle'} color={color.gold} size={23} />
        <Text style={s.title}>{later.length ? 'All clear for today' : 'Create your first quest'}</Text>
        <Text style={s.meta}>Tap + to start a new quest</Text>
      </Pressable>}
      {!!later.length && <>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded }} style={s.notice} onPress={() => setExpanded(!expanded)}>
          <Feather name="calendar" color={color.muted} size={17} />
          <Text style={[s.flex, s.date]}>Other quests · {later.length}</Text>
          <Feather name={expanded ? 'chevron-up' : 'chevron-down'} color={color.muted} size={18} />
        </Pressable>
        {expanded && later.map(tile)}
      </>}
    </View>
  );
}

export function Reward({ award }: { award: NonNullable<QuestController['award']> }) {
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const animation = Animated.sequence([
      Animated.timing(progress, { toValue: 1, duration: 230, useNativeDriver: true }),
      Animated.delay(1430),
      Animated.timing(progress, { toValue: 0, duration: 370, useNativeDriver: true }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [progress]);
  return (
    <Animated.View pointerEvents="none" style={[s.overlay, { opacity: progress }]}>
      <Animated.View accessibilityLiveRegion="polite" style={[s.reward, { transform: [
        { translateY: progress.interpolate({ inputRange: [0,1], outputRange: [22,0] }) },
      ] }]}>
        <Feather name="check-circle" size={30} color={color.gold} />
        <Text style={s.title} numberOfLines={1}>{award.title}</Text>
        <Text style={s.gains}>+{baseXp} XP    ·    +{baseCoins + award.bonus} coins</Text>
        {award.cardName && award.card_xp !== null &&
          <Text style={s.action}>{award.cardName}   +{baseXp} XP   ·   Lv.{award.card_level}</Text>}
      </Animated.View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  list: { marginTop: 24, gap: 16 },
  tile: { padding: 16, borderRadius: 18, borderWidth: 1, borderColor: '#25354B', gap: 13 },
  linked: { borderColor: '#977445', boxShadow: '0px 2px 12px rgba(238, 181, 73, .13)' },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  info: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  wrap: { flexWrap: 'wrap' },
  when: { alignItems: 'flex-end', gap: 4 },
  title: { color: color.white, fontFamily: font.bold, fontSize: 18, marginBottom: 4 },
  date: { color: '#D5E0F1', fontFamily: font.regular, fontSize: 15 },
  meta: { color: '#A7B7CF', fontFamily: font.regular, fontSize: 14, flexShrink: 1 },
  thumb: { width: 39, height: 49, borderRadius: 8, borderWidth: 1, borderColor: color.border },
  frame: { borderColor: color.gold },
  rule: { height: 1, backgroundColor: '#2A364B' },
  coin: { height: 14, width: 14 },
  pill: { flexDirection: 'row', gap: 3, alignItems: 'center', paddingVertical: 5, paddingHorizontal: 7,
    borderRadius: 20, backgroundColor: '#1C293E' },
  tag: { color: '#C4DBF6', fontFamily: font.bold, fontSize: 13 },
  gold: { color: color.gold },
  button: { minHeight: 44, minWidth: 87, borderRadius: 25, borderWidth: 1, borderColor: '#395A7E',
    alignItems: 'center', justifyContent: 'center', backgroundColor: '#1E3552', paddingHorizontal: 10 },
  action: { color: '#81CCFF', fontFamily: font.bold, fontSize: 16 },
  empty: { backgroundColor: '#0A1526CB', gap: 6, padding: 24, alignItems: 'center', borderRadius: 20 },
  notice: { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: '#101B2EED',
    borderRadius: 14, gap: 10 },
  error: { color: color.error, fontFamily: font.regular, fontSize: 15, flexShrink: 1 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: '#00081488', justifyContent: 'center', alignItems: 'center' },
  reward: { backgroundColor: '#0A1426F7', borderWidth: 1, borderColor: '#B18A49', borderRadius: 22,
    alignItems: 'center', padding: 26, gap: 8, maxWidth: '90%', boxShadow: '0px 0px 28px rgba(239, 191, 81, .33)' },
  gains: { color: color.gold, fontSize: 24, fontFamily: font.bold },
});
