import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { authenticate, authMessage, validate, loadProfile } from '../src/account.ts';

const fields = {
  username: '  Coral  ', email: '  test@example.invalid ', password: 'pass phrase ', confirmation: 'pass phrase ',
};

// Keep the actual SDK and replace only the HTTP transport. Never contact the live project.
function fixture(request) {
  return createClient('https://habit-pull.invalid', 'test-key', {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: async (url, init) => {
        const { status = 200, body } = request(new URL(url), init.method, init.body && JSON.parse(init.body));
        return new Response(body == null ? null : JSON.stringify(body), {
          status, headers: { 'Content-Type': 'application/json', 'X-Supabase-Api-Version': '2024-01-01' },
        });
      },
    },
  });
}

test('signup validates username, email and password confirmation before submitting', () => {
  assert.equal(validate('signup', fields), null);
  assert.match(validate('signup', { ...fields, username: '   ' }), /username/);
  assert.match(validate('signup', { ...fields, confirmation: 'different' }), /match/);
  assert.match(validate('login', { ...fields, email: 'invalid' }), /email/);
  assert.match(validate('login', { ...fields, password: '' }), /password/);
  assert.equal(validate('login', { ...fields, username: '', confirmation: '' }), null);
});

test('signup sends only the trimmed name as metadata, preserves password and handles confirmation', async () => {
  const client = fixture((url, method, data) => {
    assert.equal(url.pathname, '/auth/v1/signup');
    assert.equal(method, 'POST');
    assert.equal(data.email, fields.email.trim());
    assert.equal(data.password, fields.password);
    assert.deepEqual(data.data, { habit_pull_username: 'Coral' });
    return { body: { id: 'test', email: data.email } };
  });
  assert.equal(await authenticate(client, 'signup', fields), 'confirm-email');
});

test('login maps invalid credentials to an English message without displaying backend details', async () => {
  const client = fixture((url, method, data) => {
    assert.equal(url.searchParams.get('grant_type'), 'password');
    assert.equal(data.email, fields.email.trim());
    assert.equal(data.password, fields.password);
    return { status: 400, body: { code: 'invalid_credentials', message: 'Backend detail' } };
  });
  await assert.rejects(authenticate(client, 'login', fields), err =>
    authMessage(err) === 'Incorrect email or password.');
});

const user = { id: 'player', user_metadata: { habit_pull_username: 'Coral' } };
const profile = { username: 'unknown', total_xp: 0, level: 1, coins: 0, gems: 0, Main_card: null };
test('an existing name, main card and balance survive login without any write', async () => {
  const existing = { ...profile, username: 'Existing', coins: 1359, Main_card: 6 };
  const methods = [];
  const client = fixture((url, method) => {
    methods.push(method);
    assert.equal(url.pathname, '/rest/v1/profiles');
    assert.equal(url.searchParams.get('user_id'), 'eq.player');
    return { body: existing };
  });
  assert.deepEqual(await loadProfile(client, user), existing);
  assert.deepEqual(methods, ['GET']);
});

test('older accounts without Habit Pull metadata are never modified', async () => {
  const methods = [];
  const client = fixture((url, method) => { methods.push(method); return { body: profile }; });
  assert.deepEqual(await loadProfile(client, { id: 'legacy', user_metadata: {} }), profile);
  assert.deepEqual(methods, ['GET']);
});

test('only fill the authenticated player’s default name, without inserting a second profile', async () => {
  const methods = [];
  const client = fixture((url, method, data) => {
    methods.push(method);
    assert.equal(url.searchParams.get('user_id'), 'eq.player');
    if (method === 'GET') return { body: profile };
    assert.equal(url.searchParams.get('username'), 'eq.unknown');
    assert.deepEqual(data, { username: 'Coral' });
    return { body: [{ ...profile, ...data }] };
  });
  assert.deepEqual(await loadProfile(client, user), { ...profile, username: 'Coral' });
  assert.deepEqual(methods, ['GET', 'PATCH']);
});

test('respect a concurrent profile update', async () => {
  let n = 0;
  const client = fixture((url, method) => {
    if (method === 'PATCH') return { body: [] };
    return { body: ++n === 1 ? profile : { ...profile, username: 'Changed' } };
  });
  assert.equal((await loadProfile(client, user)).username, 'Changed');
});

test('a missing profile surfaces the error, with no unsolicited insert', async () => {
  const methods = [];
  const client = fixture((url, method) => {
    methods.push(method);
    return { status: 406, body: { code: 'PGRST116', message: 'no rows' } };
  });
  await assert.rejects(loadProfile(client, user));
  assert.deepEqual(methods, ['GET']);
});
