import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const native = Platform.OS !== 'web';

// Only the public client key belongs in Expo. Session data stays on this device.
export const supabase = url && key
  ? createClient(url, key, {
      auth: {
        storage: native ? {
          getItem: SecureStore.getItemAsync,
          setItem: SecureStore.setItemAsync,
          removeItem: SecureStore.deleteItemAsync,
        } : undefined,
        persistSession: native,
        detectSessionInUrl: false,
        autoRefreshToken: true,
      },
    })
  : null;
