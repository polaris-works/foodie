import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { startSignIn, finishSignIn, refresh, logout, AuthError } from '#auth';
import { canSignIn, SYNC_HOSTS, API_BASE } from '#config';
import { OAUTH_KEY, routeAtStart } from '#session';

const reply = (status, body) => ({ ok: status < 400, status, json: async () => body });
const USER = { id: 'u1', email: 'a@b.c', name: 'Ana', access: 'pending' };
const auth = (user = USER) => reply(200, { accessToken: 'A2', refreshToken: 'R2', user });

// A fake Storage over a Map.
const memory = (entries = {}) => {
  const map = new Map(Object.entries(entries));
  return {
    map,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
};

// A fake fetch that records each request and answers from a list of replies, in order.
const fake = (...replies) => {
  const calls = [];
  const fetch = async (url, init = {}) => {
    calls.push({ url, method: init.method ?? 'GET', body: init.body ? JSON.parse(init.body) : undefined });
    const next = replies.shift();
    if (next instanceof Error) throw next;
    return next;
  };
  return { calls, fetch };
};

const b64url = (buffer) => buffer.toString('base64').replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');

test('canSignIn is true only on the sync hosts', () => {
  for (const host of SYNC_HOSTS) assert.equal(canSignIn(host), true, host);
  assert.deepEqual(SYNC_HOSTS, ['spinach.polarisworks.duckdns.org', 'localhost', '127.0.0.1']);
  for (const host of ['polaris-works.github.io', 'spinach.artisandevs.duckdns.org', '', 'evil.localhost']) assert.equal(canSignIn(host), false, host);
  assert.equal(API_BASE, '/v1');
});

test('startSignIn stores state and verifier and builds the Google URL with S256', async () => {
  const storage = memory();
  const { calls, fetch } = fake(reply(200, { googleClientId: 'CID', version: '1' }));
  let went = null;
  const location = { origin: 'https://app.test', pathname: '/x/', assign: (url) => { went = url; } };
  await startSignIn({ fetch, storage, location });
  assert.equal(calls[0].url, '/v1/meta');
  const pending = JSON.parse(storage.map.get(OAUTH_KEY));
  assert.match(pending.state, /^[\w-]{16,}$/);
  assert.match(pending.verifier, /^[\w-]{43,128}$/);
  assert.equal(pending.redirectUri, 'https://app.test/x/');
  const url = new URL(went);
  assert.equal(url.origin + url.pathname, 'https://accounts.google.com/o/oauth2/v2/auth');
  const params = Object.fromEntries(url.searchParams);
  assert.deepEqual(params, {
    client_id: 'CID',
    redirect_uri: 'https://app.test/x/',
    response_type: 'code',
    scope: 'openid email profile',
    code_challenge: b64url(createHash('sha256').update(pending.verifier).digest()),
    code_challenge_method: 'S256',
    state: pending.state,
  });
});

test('startSignIn with no client id is an invalid error and goes nowhere', async () => {
  const { fetch } = fake(reply(200, { googleClientId: '' }));
  await assert.rejects(startSignIn({ fetch, storage: memory(), location: { origin: 'o', pathname: '/', assign: () => assert.fail() } }), { type: 'invalid' });
});

const PENDING = JSON.stringify({ state: 'S', verifier: 'V', redirectUri: 'https://app.test/' });

test('finishSignIn sends app foodie and stores the session', async () => {
  const storage = memory({ [OAUTH_KEY]: PENDING });
  const { calls, fetch } = fake(auth());
  const session = await finishSignIn({ fetch, storage, url: new URL('https://app.test/?code=C&state=S') });
  assert.equal(calls[0].url, '/v1/auth/google/code');
  assert.equal(calls[0].method, 'POST');
  assert.deepEqual(calls[0].body, { code: 'C', codeVerifier: 'V', redirectUri: 'https://app.test/', app: 'foodie' });
  assert.deepEqual(session, { accessToken: 'A2', refreshToken: 'R2', user: { id: 'u1', email: 'a@b.c', access: 'pending' } });
  assert.equal(storage.map.has(OAUTH_KEY), false);
});

test('finishSignIn refuses a state that does not match', async () => {
  for (const url of ['https://app.test/?code=C&state=other', 'https://app.test/?error=access_denied&state=S']) {
    const storage = memory({ [OAUTH_KEY]: PENDING });
    const { calls, fetch } = fake();
    await assert.rejects(finishSignIn({ fetch, storage, url: new URL(url) }), { type: 'state' }, url);
    assert.equal(calls.length, 0);
    assert.equal(storage.map.has(OAUTH_KEY), false);
  }
  const { fetch } = fake();
  await assert.rejects(finishSignIn({ fetch, storage: memory(), url: new URL('https://app.test/?code=C&state=S') }), { type: 'state' });
});

test('refresh keeps the user and replaces both tokens', async () => {
  const session = { accessToken: 'A1', refreshToken: 'R1', user: { id: 'u1', email: 'a@b.c', access: 'pending' } };
  const { calls, fetch } = fake(auth({ ...USER, access: 'approved' }));
  const fresh = await refresh({ fetch, session });
  assert.equal(calls[0].url, '/v1/auth/refresh');
  assert.deepEqual(calls[0].body, { refreshToken: 'R1' });
  assert.deepEqual(fresh, { accessToken: 'A2', refreshToken: 'R2', user: { id: 'u1', email: 'a@b.c', access: 'approved' } });
});

test('logout revokes the refresh family', async () => {
  const { calls, fetch } = fake(reply(204, null));
  await logout({ fetch, session: { accessToken: 'A', refreshToken: 'R' } });
  assert.equal(calls[0].url, '/v1/auth/logout');
  assert.deepEqual(calls[0].body, { refreshToken: 'R' });
});

test('the errors have a type: network, auth, invalid, rate, server', async () => {
  const session = { accessToken: 'A', refreshToken: 'R', user: USER };
  const cases = [
    [new TypeError('offline'), 'network'],
    [reply(401, {}), 'auth'],
    [reply(403, {}), 'auth'],
    [reply(400, {}), 'invalid'],
    [reply(429, {}), 'rate'],
    [reply(500, {}), 'server'],
    [reply(503, {}), 'server'],
    [{ ok: true, status: 200, json: async () => { throw new SyntaxError('x'); } }, 'server'],
  ];
  for (const [answer, type] of cases) {
    const { fetch } = fake(answer);
    await assert.rejects(refresh({ fetch, session }), (error) => error instanceof AuthError && error.type === type, type);
  }
});

test('a pending session routes to waiting', () => {
  const session = (access) => ({ accessToken: 'A', refreshToken: 'R', user: { id: 'u1', email: 'a@b.c', access } });
  assert.equal(routeAtStart(session('pending')), 'waiting');
  assert.equal(routeAtStart(session('revoked'), true), 'waiting');
  assert.equal(routeAtStart(session('approved')), 'app');
});
