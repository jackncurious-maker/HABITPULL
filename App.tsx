import Feather from '@expo/vector-icons/Feather';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { loadProfile, type Profile } from './src/account';
import { AuthScreen } from './src/AuthScreen';
import { Home } from './src/Home';
import { supabase } from './src/supabase';
import { syncReminders } from './src/reminders';
import { color, font } from './src/theme';

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    DIN: require('./assets/fonts/D-DIN.otf'),
    'DIN-Bold': require('./assets/fonts/D-DIN-Bold.otf'),
    ...Feather.font,
  });
  return (
    <SafeAreaProvider style={styles.root}>
      <StatusBar style="light" />
      {fontError || !supabase ? (
        <View style={styles.center}>
          <Text style={{ color: color.white }}>
            {fontError ? 'Could not load fonts.' : 'Missing Supabase configuration. Check .env.local.'}
          </Text>
        </View>
      ) : fontsLoaded ? <SessionGate client={supabase} /> : <Loading />}
    </SafeAreaProvider>
  );
}

function Loading() {
  return <View style={styles.center}><ActivityIndicator color={color.primary} size="large" /></View>;
}

function SessionGate({ client }: { client: SupabaseClient }) {
  const [user, setUser] = useState<User | null>();
  useEffect(() => {
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (!session) void syncReminders([]);
    });
    const onState = (state: string) => {
      if (state === 'active') void client.auth.startAutoRefresh();
      else void client.auth.stopAutoRefresh();
    };
    const listener = Platform.OS === 'web' ? null : AppState.addEventListener('change', onState);
    return () => {
      listener?.remove();
      subscription.unsubscribe();
    };
  }, [client]);

  if (user === undefined) return <Loading />;
  if (!user) return <AuthScreen client={client} />;
  return <Player key={user.id} user={user} client={client} />;
}

function Player({ client, user }: { client: SupabaseClient; user: User }) {
  const [profile, setProfile] = useState<Profile>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState(false);

  useEffect(() => {
    let current = true;
    setFailed(false);
    loadProfile(client, user).then(
      result => { if (current) setProfile(result); },
      () => { if (current) setFailed(true); },
    );
    return () => { current = false; };
  }, [attempt, client, user]);

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    setLogoutError(false);
    try {
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error) throw error;
    } catch {
      setLogoutError(true);
    } finally {
      setLoggingOut(false);
    }
  }

  if (failed) {
    return (
      <View style={styles.center}>
        <Text style={styles.status}>Could not load your profile. Check your connection.</Text>
        <Pressable accessibilityRole="button" onPress={() => setAttempt(n => n + 1)}>
          <Text style={styles.action}>Try Again</Text>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={loggingOut} onPress={logout}>
          <Text style={styles.action}>Logout</Text>
        </Pressable>
        {logoutError && <Text style={styles.status}>Could not sign out. Please try again.</Text>}
      </View>
    );
  }
  if (!profile) return <Loading />;
  return (
    <Home profile={profile} client={client} userId={user.id} logout={logout}
      onAward={({ total_xp, coins, level }) => setProfile(current => current && { ...current, total_xp, coins, level })}
      loggingOut={loggingOut} logoutError={logoutError} />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.backdrop },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 },
  status: { textAlign: 'center', fontFamily: font.regular, fontSize: 17, color: color.white },
  action: { fontFamily: font.bold, padding: 16, fontSize: 18, color: color.primary },
});
