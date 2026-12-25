import type { SupabaseClient, User } from '@supabase/supabase-js';

export type Mode = 'signup' | 'login';
export type Credentials = {
  username: string;
  email: string;
  password: string;
  confirmation: string;
};

export function validate(mode: Mode, fields: Credentials): string | null {
  if (mode === 'signup' && !fields.username.trim()) return 'Enter your username.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email.trim())) return 'Enter a valid email address.';
  if (!fields.password) return 'Enter your password.';
  if (mode === 'signup' && fields.password !== fields.confirmation) return 'Your passwords do not match.';
  return null;
}

export function authMessage(error: unknown) {
  const code = error && typeof error === 'object' && 'code' in error ? error.code : null;
  switch (code) {
    case 'invalid_credentials': return 'Incorrect email or password.';
    case 'email_not_confirmed': return 'Confirm your email before signing in.';
    case 'user_already_exists':
    case 'email_exists': return 'This email is already registered. Try Log In.';
    case 'weak_password': return 'Try a longer password with a mix of letters, numbers and symbols.';
    case 'email_address_invalid': return 'Enter a valid email address.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit': return 'Too many attempts. Please wait a moment and try again.';
    case 'signup_disabled': return 'Account creation is currently unavailable.';
    default: return 'Could not connect. Check your connection and try again.';
  }
}

export async function authenticate(client: SupabaseClient, mode: Mode, fields: Credentials) {
  const credentials = { email: fields.email.trim(), password: fields.password };
  if (mode === 'login') {
    const { error } = await client.auth.signInWithPassword(credentials);
    if (error) throw error;
    return 'signed-in';
  }
  const { data, error } = await client.auth.signUp({
    ...credentials,
    options: { data: { habit_pull_username: fields.username.trim() } },
  });
  if (error) throw error;
  return data.session ? 'signed-in' : 'confirm-email';
}

export type Profile = {
  username: string | null;
  coins: number;
  gems: number;
  total_xp: number;
  level: number;
  Main_card: number | null;
};

const columns = 'username, coins, gems, total_xp, level, Main_card';

export async function loadProfile(client: SupabaseClient, user: User): Promise<Profile> {
  // Supabase's create_profile trigger inserts the row. Never insert a duplicate
  // or replace the name or progress of a returning FlutterFlow player.
  const read = () => client.from('profiles').select(columns).eq('user_id', user.id).single<Profile>();
  const { data, error } = await read();
  if (error) throw error;
  const username = user.user_metadata?.habit_pull_username;
  if ((data.username === 'unknown' || data.username === null) &&
      typeof username === 'string' && username.trim() && username.trim() !== data.username) {
    const query = client.from('profiles').update({ username: username.trim() }).eq('user_id', user.id);
    const guarded = data.username === null ? query.is('username', null) : query.eq('username', 'unknown');
    const saved = await guarded.select(columns).maybeSingle<Profile>();
    if (saved.error) throw saved.error;
    if (saved.data) return saved.data;
    // Another session may have filled the name between the read and update.
    const latest = await read();
    if (latest.error) throw latest.error;
    return latest.data;
  }
  return data;
}
