import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { SignJWT, generateKeyPair, exportJWK } from 'jose';
import { serve } from './helpers.js';
import { createVerifier } from '../src/auth.js';

let jwks;
let key;
let otherKey;
let verify;

before(async () => {
  key = await generateKeyPair('RS256');
  otherKey = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(key.publicKey)), kid: 'bodega-access', alg: 'RS256', use: 'sig' };
  jwks = await serve((req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ keys: [jwk] }));
  });
  verify = createVerifier({ jwksUrl: `${jwks.base}/v1/auth/jwks` });
});

after(async () => {
  await jwks?.close();
});

const token = ({ aud = ['foodie'], access = 'approved', exp = '15m', signWith = key.privateKey, sub = 'user-1' } = {}) =>
  new SignJWT(access === null ? {} : { access })
    .setProtectedHeader({ alg: 'RS256', kid: 'bodega-access' })
    .setSubject(sub)
    .setAudience(aud)
    .setIssuedAt()
    .setExpirationTime(exp)
    .sign(signWith);

const rejectsWith = (promise, status, code) =>
  assert.rejects(promise, (error) => {
    assert.equal(error.status, status);
    assert.equal(error.code, code);
    if (status === 401) assert.equal(error.headers['www-authenticate'], 'Bearer');
    return true;
  });

test('an approved foodie token passes with its sub', async () => {
  assert.deepEqual(await verify(`Bearer ${await token()}`), { userId: 'user-1' });
});

test('a bodega token gets 401', async () => {
  await rejectsWith(verify(`Bearer ${await token({ aud: ['bodega'], access: null })}`), 401, 'unauthorized');
});

test('an expired token gets 401', async () => {
  await rejectsWith(verify(`Bearer ${await token({ exp: Math.floor(Date.now() / 1000) - 60 })}`), 401, 'unauthorized');
});

test('a pending token gets 403 access_pending', async () => {
  await rejectsWith(verify(`Bearer ${await token({ access: 'pending' })}`), 403, 'access_pending');
});

test('a revoked token gets 403 access_revoked', async () => {
  await rejectsWith(verify(`Bearer ${await token({ access: 'revoked' })}`), 403, 'access_revoked');
});

test('a token signed by another key gets 401', async () => {
  await rejectsWith(verify(`Bearer ${await token({ signWith: otherKey.privateKey })}`), 401, 'unauthorized');
});

test('a missing or malformed header, or a token with no access claim, gets 401', async () => {
  for (const header of [undefined, '', 'Bearer', 'Basic abc', 'Bearer not.a.jwt', `Bearer ${await token({ access: null })}`]) {
    await rejectsWith(verify(header), 401, 'unauthorized');
  }
});
