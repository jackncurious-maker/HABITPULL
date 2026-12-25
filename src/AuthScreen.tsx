import Feather from '@expo/vector-icons/Feather';
import { useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator, Keyboard, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { SupabaseClient } from '@supabase/supabase-js';
import { authenticate, authMessage, validate, type Credentials, type Mode } from './account';
import { color, font } from './theme';

const empty: Credentials = { username: '', email: '', password: '', confirmation: '' };
const labels = {
  username: 'Username', email: 'Email', password: 'Password', confirmation: 'Confirm Password',
};
type Field = keyof Credentials;
const signupFields: Field[] = ['username', 'email', 'password', 'confirmation'];
const loginFields: Field[] = ['email', 'password'];

export function AuthScreen({ client }: { client: SupabaseClient }) {
  const [mode, setMode] = useState<Mode>('signup');
  const [form, setForm] = useState(empty);
  const [focused, setFocused] = useState<Field | null>(null);
  const [shown, setShown] = useState<Partial<Record<Field, boolean>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const inputs = useRef<Partial<Record<Field, ComponentRef<typeof TextInput> | null>>>({});
  const pending = useRef(false);
  const signup = mode === 'signup';
  const fields = signup ? signupFields : loginFields;

  function switchTab(next: Mode) {
    Keyboard.dismiss();
    setFocused(null);
    setForm({ ...empty, email: form.email });
    setShown({});
    setError('');
    setNotice('');
    setMode(next);
  }

  async function submit() {
    if (pending.current) return;
    const message = validate(mode, form);
    setNotice('');
    if (message) {
      setError(message);
      return;
    }
    Keyboard.dismiss();
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await authenticate(client, mode, form);
      if (result === 'confirm-email') {
        switchTab('login');
        setNotice('Check your email to confirm your account, then sign in.');
      }
    } catch (reason) {
      setError(authMessage(reason));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.tabs} accessibilityRole="tablist">
            {(['signup', 'login'] as const).map(tab => (
              <Pressable
                key={tab} accessibilityRole="tab" accessibilityState={{ selected: mode === tab }}
                style={[styles.tab, { flex: tab === 'signup' ? 5 : 3 }, mode === tab && styles.active]}
                disabled={busy} onPress={() => mode !== tab && switchTab(tab)}
              >
                <Text style={[styles.tabText, mode === tab && styles.selected]}>
                  {tab === 'signup' ? 'Create Account' : 'Log In'}
                </Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.form}>
            <Text accessibilityRole="header" style={styles.heading}>
              {signup ? 'Create Account' : 'Welcome Back'}
            </Text>
            <Text style={styles.subtitle}>
              {signup ? "Let's get started by filling out the form below."
                : 'Fill out the information below in order to access your account.'}
            </Text>

            {fields.map((name, i) => {
              const secret = name === 'password' || name === 'confirmation';
              const next = fields[i + 1];
              const floating = focused === name || !!form[name];
              return (
                <View key={name} style={[
                  styles.field, (secret || floating) && styles.outlined, focused === name && styles.focus,
                ]}>
                  {floating && <Text style={styles.label} pointerEvents="none">{labels[name]}</Text>}
                  <TextInput
                    ref={input => { inputs.current[name] = input; }}
                    style={[styles.input, secret && styles.withEye]}
                    value={form[name]}
                    placeholder={floating ? '' : labels[name]}
                    placeholderTextColor={color.muted}
                    selectionColor={color.primary}
                    accessibilityLabel={labels[name]}
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!busy}
                    autoComplete={secret ? (signup ? 'new-password' : 'current-password') : name}
                    keyboardType={name === 'email' ? 'email-address' : 'default'}
                    secureTextEntry={secret && !shown[name]}
                    onFocus={() => setFocused(name)}
                    onBlur={() => setFocused(current => current === name ? null : current)}
                    onChangeText={value => {
                      setForm(current => ({ ...current, [name]: value }));
                      setError('');
                      setNotice('');
                    }}
                    returnKeyType={next ? 'next' : 'done'}
                    submitBehavior={next ? 'submit' : 'blurAndSubmit'}
                    onSubmitEditing={() => next ? inputs.current[next]?.focus() : void submit()}
                  />
                  {secret && (
                    <Pressable
                      style={styles.eye} accessibilityRole="button"
                      accessibilityLabel={(shown[name] ? 'Hide ' : 'Show ') + labels[name].toLowerCase()}
                      onPress={() => setShown(state => ({ ...state, [name]: !state[name] }))}
                    >
                      <Feather name={shown[name] ? 'eye' : 'eye-off'} size={23} color={color.muted} />
                    </Pressable>
                  )}
                </View>
              );
            })}
            {!!(error || notice) && (
              <Text accessibilityLiveRegion="polite" style={[styles.message, !!error && styles.error]}>
                {error || notice}
              </Text>
            )}
            <Pressable
              accessibilityRole="button" disabled={busy} accessibilityState={{ busy }}
              accessibilityLabel={signup ? 'Get Started' : 'Sign In'}
              style={({ pressed }) => [styles.submit, (pressed || busy) && styles.pressed]}
              onPress={submit}
            >
              {busy ? <ActivityIndicator color={color.white} /> :
                <Text style={styles.submitText}>{signup ? 'Get Started' : 'Sign In'}</Text>}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.backdrop },
  fill: { flex: 1 },
  content: { alignSelf: 'center', width: '100%', maxWidth: 520, paddingTop: 19, paddingBottom: 36 },
  tabs: { flexDirection: 'row', width: '81%', alignSelf: 'center' },
  tab: { justifyContent: 'center', alignItems: 'center', minHeight: 55, borderBottomWidth: 3, borderBottomColor: 'transparent' },
  active: { borderBottomColor: color.primary },
  tabText: { fontFamily: font.bold, fontSize: 20, color: color.muted },
  selected: { color: color.white },
  form: { width: '79%', alignSelf: 'center', marginTop: 16 },
  heading: { color: color.white, fontFamily: font.bold, fontSize: 30, lineHeight: 36 },
  subtitle: { color: color.muted, fontFamily: font.regular, fontSize: 15, lineHeight: 18, marginTop: 2, marginBottom: 26 },
  field: { flexDirection: 'row', alignItems: 'center', backgroundColor: color.panel, borderRadius: 40,
    borderWidth: 2, borderColor: 'transparent', marginBottom: 18, minHeight: 70 },
  outlined: { borderColor: color.border },
  focus: { borderColor: color.primary },
  label: { position: 'absolute', top: -10, left: 21, paddingHorizontal: 4, backgroundColor: color.backdrop,
    fontSize: 14, fontFamily: font.regular, color: color.muted, zIndex: 1 },
  input: { flex: 1, paddingHorizontal: 24, paddingVertical: 16, minHeight: 65,
    fontSize: 18, fontFamily: font.regular, color: color.white },
  withEye: { paddingRight: 0 },
  eye: { width: 49, minHeight: 50, marginRight: 1, justifyContent: 'center', alignItems: 'center' },
  message: { marginBottom: 14, textAlign: 'center', fontFamily: font.regular, fontSize: 16, color: color.primary },
  error: { color: color.error },
  submit: { backgroundColor: color.primary, width: '81%', alignSelf: 'center', borderRadius: 34,
    justifyContent: 'center', alignItems: 'center', minHeight: 57, paddingVertical: 10 },
  submitText: { fontFamily: font.bold, fontSize: 18, color: color.white },
  pressed: { opacity: 0.76 },
});
