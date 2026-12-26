import Feather from '@expo/vector-icons/Feather';
import type { SupabaseClient } from '@supabase/supabase-js';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { BackHandler, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Profile } from './account';
import { color, font } from './theme';
import { Shop } from './Shop';
import { QuestEditor } from './QuestEditor';
import { QuestList, Reward } from './QuestList';
import { useQuests } from './useQuests';
import { levelProgress } from './quests';
import type { Completion } from './questStore';

const tabs = [
  { title: 'Profile', icon: 'user' },
  { title: 'Quests', icon: 'check-circle' },
  { title: 'Shop', icon: 'shopping-bag' },
  { title: 'Config', icon: 'settings' },
] as const;
type Page = (typeof tabs)[number]['title'];

type HomeProps = {
  userId: string;
  onAward: (result: Completion) => void;
  profile: Profile;
  client: SupabaseClient;
  logout: () => void;
  loggingOut: boolean;
  logoutError: boolean;
};

function Wallet({ profile }: Pick<HomeProps, 'profile'>) {
  return (
    <View style={styles.wallet}>
      <Image source={require('../assets/habit/coin.svg')} style={styles.currency} />
      <Text style={styles.coins} accessibilityLabel={(profile.coins ?? 0) + ' coins'}>
        {profile.coins ?? 0}
      </Text>
      <View style={styles.divider} />
      <Image source={require('../assets/habit/gem.svg')} style={styles.currency} />
      <Text style={styles.gems} accessibilityLabel={(profile.gems ?? 0) + ' gems'}>
        {profile.gems ?? 0}
      </Text>
    </View>
  );
}

function Progression({ xp }: { xp: number }) {
  const { level, percent: progress } = levelProgress(xp);
  return (
    <View style={styles.panel}>
      <View style={styles.row}>
        <Text style={styles.label}>Progression</Text>
        <Text style={styles.value}>{progress}%</Text>
      </View>
      <View accessibilityRole="progressbar" accessibilityValue={{ now: progress, min: 0, max: 100 }}
        style={styles.track}>
        <View style={[styles.fill, { width: `${progress}%` }]} />
      </View>
      <Text style={styles.value}>Level {level}</Text>
    </View>
  );
}

type MainCard = { name: string; img_url: string; stars: string };

function PlayerCard({ client, profile }: Pick<HomeProps, 'profile' | 'client'>) {
  const [card, setCard] = useState<MainCard | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    if (profile.Main_card == null) return;
    let active = true;
    client.from('characters_cards').select('name, img_url, stars').eq('id', profile.Main_card)
      .maybeSingle<MainCard>().then(({ data }) => {
        if (active) setCard(data);
      });
    return () => { active = false; };
  }, [profile.Main_card, client]);
  const hasCard = card && !unavailable && card.img_url?.startsWith('https://');
  return (
    <View style={styles.profile}>
      {hasCard ? (
        <View style={styles.card}>
          <Image source={{ uri: card.img_url }} style={StyleSheet.absoluteFill} contentFit="cover"
            accessibilityLabel={card.name} onError={() => setUnavailable(true)} />
          <View style={styles.caption}>
            <Text style={styles.label}>{card.name}</Text>
            <Text style={styles.stars}>{card.stars}</Text>
          </View>
        </View>
      ) : (
        <Image source={require('../assets/habit/mascot.png')} style={styles.mascot} contentFit="contain" />
      )}
      <Text style={styles.username}>{profile.username || 'Player'}</Text>
    </View>
  );
}

function Navigation({ page, onChange, onCreate }: {
  page: Page; onChange: (page: Page) => void; onCreate: () => void;
}) {
  const insets = useSafeAreaInsets();
  function tab({ title, icon }: (typeof tabs)[number]) {
    const active = page === title;
    return (
      <Pressable key={title} accessibilityLabel={title} accessibilityRole="tab"
        accessibilityState={{ selected: active }} onPress={() => onChange(title)}
        style={({ pressed }) => [styles.tab, pressed && styles.pressed]}>
        <Feather name={icon} size={24} color={active ? color.gold : color.muted} />
      </Pressable>
    );
  }
  return (
    <View style={[styles.nav, { paddingBottom: insets.bottom }]} pointerEvents="box-none">
      <View pointerEvents="none" style={styles.navBackground} />
      {tabs.slice(0, 2).map(tab)}
      <Pressable accessibilityLabel="New Quest" accessibilityRole="button"
        style={({ pressed }) => [styles.tab, styles.new, pressed && styles.pressed]} onPress={onCreate}>
        <View style={styles.diamond} />
        <Feather name="plus" color="#110F11" size={33} />
      </Pressable>
      {tabs.slice(2).map(tab)}
    </View>
  );
}

export function Home({ userId, onAward, profile, client, logout, loggingOut, logoutError }: HomeProps) {
  const [page, setPage] = useState<Page>('Quests');
  const quests = useQuests(client, userId, onAward);
  const insets = useSafeAreaInsets();
  const xp = Math.max(0, profile.total_xp ?? 0);
  const { level } = levelProgress(xp);
  const date = quests.now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (page === 'Quests') return false;
      setPage('Quests');
      return true;
    });
    return () => back.remove();
  }, [page]);

  return (
    <View style={styles.root}>
      <Image source={require('../assets/habit/sky.png')} style={StyleSheet.absoluteFill} contentFit="cover" />
      <View style={styles.shade} />
      <View style={[styles.content, { paddingTop: insets.top + 16 }]}>
        <View style={styles.header}>
          {page === 'Quests' ? (
            <View style={styles.title}>
              <Text style={styles.date}>{date}</Text>
              <Text style={styles.heading} accessibilityRole="header">Quests</Text>
            </View>
          ) : (
            <View style={styles.badge}><Text style={styles.level}>Lv.{level}</Text></View>
          )}
          <Wallet profile={profile} />
        </View>
        <ScrollView key={page} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}
          refreshControl={page === 'Quests' ? <RefreshControl refreshing={!!quests.quests && quests.loading}
            onRefresh={quests.refresh} colors={[color.primary]} progressBackgroundColor={color.panel} /> : undefined}>
          {page === 'Quests' && <><Progression xp={xp} /><QuestList controller={quests} /></>}
          {page === 'Profile' && <PlayerCard profile={profile} client={client} />}
          {page === 'Shop' && <Shop />}
          {page === 'Config' && (
            <View style={styles.panel}>
              <Text style={styles.heading} accessibilityRole="header">Config</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Logout" disabled={loggingOut || !!quests.busy}
                style={({ pressed }) => [styles.logout, pressed && styles.pressed]} onPress={logout}>
                <Feather name="log-out" size={18} color={color.white} />
                <Text style={styles.label}>{loggingOut ? 'Signing out…' : 'Logout'}</Text>
              </Pressable>
              {logoutError && <Text style={styles.error}>Could not sign out. Please try again.</Text>}
            </View>
          )}
        </ScrollView>
      </View>
      <Navigation page={page} onChange={setPage} onCreate={() => {
        if (quests.quests) quests.open();
        else { setPage('Quests'); void quests.refresh(); }
      }} />
      {quests.editor && <QuestEditor controller={quests} />}
      {quests.award && <Reward key={quests.award.id} award={quests.award} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.backdrop },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0, 3, 14, 0.20)' },
  content: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: '6%', paddingBottom: 22, gap: 8 },
  title: { flex: 1 },
  date: { fontFamily: font.bold, color: color.gold, fontSize: 15, marginBottom: 3 },
  heading: { color: color.white, fontFamily: font.bold, fontSize: 28 },
  badge: { borderWidth: 1, borderColor: '#36445C', borderRadius: 28, padding: 8, backgroundColor: color.panel },
  level: { fontFamily: font.bold, color: color.white, fontSize: 14 },
  wallet: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly', gap: 6,
    minWidth: '46%', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 30, backgroundColor: '#111A2AED' },
  currency: { width: 18, height: 18 },
  divider: { height: 13, width: 1, marginHorizontal: 5, backgroundColor: '#253148' },
  coins: { fontSize: 15, color: color.gold, fontFamily: font.bold },
  gems: { fontSize: 15, color: color.primary, fontFamily: font.bold },
  body: { paddingHorizontal: '6%', paddingTop: 6, paddingBottom: 58 },
  panel: { padding: 24, borderRadius: 20, backgroundColor: '#101622F5', borderWidth: 1, borderColor: '#222E45' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontFamily: font.bold, color: color.white, fontSize: 19 },
  value: { fontFamily: font.regular, color: '#B3C0D0', fontSize: 16 },
  track: { height: 9, backgroundColor: '#050A11', borderRadius: 10, marginVertical: 14, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: color.primary, borderRadius: 10 },
  profile: { alignItems: 'center', paddingVertical: 36, borderRadius: 21, backgroundColor: '#060D20BF',
    borderColor: '#2A374A', borderWidth: 1, gap: 28 },
  card: { width: '60%', aspectRatio: 0.76, overflow: 'hidden', borderRadius: 18, borderWidth: 1, borderColor: color.primary },
  caption: { marginTop: 'auto', backgroundColor: '#060D2099', padding: 10 },
  stars: { color: color.gold, fontSize: 16 },
  mascot: { width: '78%', aspectRatio: 1 },
  username: { fontFamily: font.bold, color: color.white, fontSize: 27, textAlign: 'center', paddingHorizontal: 15 },
  logout: { backgroundColor: '#20314B', borderRadius: 14, gap: 10, marginTop: 24,
    padding: 17, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  error: { fontFamily: font.regular, color: color.error, marginTop: 12, fontSize: 16 },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly',
    paddingTop: 36, marginTop: -36 },
  navBackground: { position: 'absolute', top: 36, left: 0, right: 0, bottom: 0,
    borderTopLeftRadius: 20, borderTopRightRadius: 20, backgroundColor: '#080B13F7' },
  tab: { flex: 1, minHeight: 65, justifyContent: 'center', alignItems: 'center' },
  pressed: { opacity: 0.6 },
  new: { top: -25 },
  diamond: { width: 58, height: 58, borderRadius: 11, backgroundColor: color.gold,
    borderWidth: 1, borderColor: '#FFE7AC', position: 'absolute', transform: [{ rotate: '45deg' }],
    boxShadow: '0px 0px 24px 4px rgba(248, 192, 78, 0.64)' },
});
