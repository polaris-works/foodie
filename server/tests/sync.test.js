import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { startDb, serve } from './helpers.js';
import { createApp } from '../src/app.js';

let db;
let server;

// The fake verifier takes the user id straight from the header: "Bearer <userId>".
const verify = async (header) => ({ userId: header.split(' ')[1] });

before(async () => {
  db = await startDb();
  server = await serve(createApp({ pool: db.appPool, verify, config: {} }));
});

after(async () => {
  await server?.close();
  await db?.close();
});

const call = async (user, method, path, body) => {
  const response = await fetch(`${server.base}${path}`, {
    method,
    headers: { authorization: `Bearer ${user}`, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
};

const push = (user, changes) => call(user, 'POST', '/v1/sync/push', { changes });
const pull = (user, query = '') => call(user, 'GET', `/v1/sync/pull${query}`);

const place = (id, extra = {}) => ({ id, name: `Place ${id}`, cuisine: 'other', area: '', tier: 2, location: null, favorite: false, rating: null, note: '', photo: null, created: '2026-12-10T00:00:00.000Z', ...extra });
const change = (kind, key, data, deleted = false, schemaVersion = 2) => ({ changeId: randomUUID(), kind, key, data, deleted, schemaVersion });

test('push applies a place and pull returns it with its revision', async () => {
  const sent = change('place', 'p1', place('p1'));
  const pushed = await push('u-apply', [sent]);
  assert.equal(pushed.status, 200);
  const [result] = pushed.body.results;
  assert.equal(result.changeId, sent.changeId);
  assert.equal(result.status, 'applied');
  assert.equal(typeof result.revision, 'number');

  const pulled = await pull('u-apply');
  assert.equal(pulled.status, 200);
  assert.deepEqual(pulled.body, {
    records: [{ kind: 'place', key: 'p1', data: place('p1'), deleted: false, schemaVersion: 2, revision: result.revision }],
    nextSince: result.revision,
    hasMore: false,
  });
});

test('the same changeId twice is duplicate', async () => {
  const sent = change('place', 'p1', place('p1'));
  const first = await push('u-dup', [sent]);
  const second = await push('u-dup', [sent]);
  assert.deepEqual(second.body.results, [{ changeId: sent.changeId, status: 'duplicate', revision: first.body.results[0].revision }]);
  assert.equal((await pull('u-dup')).body.records.length, 1);
});

test('an invalid place is rejected with its fields', async () => {
  const sent = change('place', 'p1', { id: 'p1', name: ' ' });
  const { body } = await push('u-invalid', [sent, change('dish', 'd1', { id: 'd1', name: 'Soup', price: null })]);
  assert.deepEqual(body.results[0], { changeId: sent.changeId, status: 'rejected', fields: [{ field: 'name', error: 'required' }] });
  assert.deepEqual(body.results[1].fields, [{ field: 'placeId', error: 'required' }]);
  assert.deepEqual((await pull('u-invalid')).body.records, []);
});

test('a change with a bad changeId, kind, key or schemaVersion is rejected', async () => {
  const { body } = await push('u-bad', [
    { ...change('place', 'p1', place('p1')), changeId: 'not-a-uuid' },
    change('photo', 'p1', place('p1'), true),
    change('place', 'p2', place('p1')),
    { ...change('place', 'p1', place('p1')), schemaVersion: 3 },
  ]);
  assert.deepEqual(body.results.map((result) => result.fields), [
    [{ field: 'changeId', error: 'invalid' }],
    [{ field: 'kind', error: 'invalid' }],
    [{ field: 'key', error: 'invalid' }],
    [{ field: 'schemaVersion', error: 'invalid' }],
  ]);
});

test('a place or cuisine change below schema version 2 is refused; a dish of version 1 is applied', async () => {
  const { body } = await push('u-gate', [
    change('place', 'p1', place('p1'), false, 1),
    change('dish', 'p1/d1', { id: 'd1', name: 'Soup', price: null, star: false, rating: null, note: '', placeId: 'p1' }, false, 1),
    change('cuisine', 'c-x', null, true, 1),
  ]);
  assert.deepEqual(body.results.map((result) => result.fields ?? result.status), [
    [{ field: 'schemaVersion', error: 'invalid' }],
    'applied',
    [{ field: 'schemaVersion', error: 'invalid' }],
  ]);
});

test('a cuisine change is stored and pulled back', async () => {
  const style = { id: 'c-00000001-0000-4000-8000-000000000000', name: 'Ramen', emoji: '🍜' };
  const sent = change('cuisine', style.id, style);
  const { body } = await push('u-style', [sent]);
  assert.equal(body.results[0].status, 'applied');
  assert.deepEqual((await pull('u-style')).body.records, [
    { kind: 'cuisine', key: style.id, data: style, deleted: false, schemaVersion: 2, revision: body.results[0].revision },
  ]);
});

test('a push with no changes array or more than 500 changes is 400', async () => {
  assert.equal((await call('u-400', 'POST', '/v1/sync/push', {})).status, 400);
  const many = Array.from({ length: 501 }, (_, index) => change('place', `p${index}`, place(`p${index}`)));
  assert.equal((await push('u-400', many)).status, 400);
});

test('a tombstone is applied and pulled as deleted', async () => {
  const created = await push('u-tomb', [change('place', 'p1', place('p1'))]);
  const deleted = await push('u-tomb', [change('place', 'p1', null, true)]);
  assert.equal(deleted.body.results[0].status, 'applied');
  assert.ok(deleted.body.results[0].revision > created.body.results[0].revision);
  const { body } = await pull('u-tomb');
  assert.equal(body.records.length, 1);
  assert.equal(body.records[0].deleted, true);
  assert.equal(body.records[0].revision, deleted.body.results[0].revision);
});

test('pull pages by limit with hasMore', async () => {
  await push('u-page', ['a', 'b', 'c'].map((id) => change('place', id, place(id))));
  const first = await pull('u-page', '?limit=2');
  assert.deepEqual(first.body.records.map((record) => record.key), ['a', 'b']);
  assert.equal(first.body.hasMore, true);
  const second = await pull('u-page', `?since=${first.body.nextSince}&limit=2`);
  assert.deepEqual(second.body.records.map((record) => record.key), ['c']);
  assert.equal(second.body.hasMore, false);
  const empty = await pull('u-page', `?since=${second.body.nextSince}`);
  assert.deepEqual(empty.body, { records: [], nextSince: second.body.nextSince, hasMore: false });
  for (const query of ['?limit=0', '?limit=501', '?since=-1', '?since=x']) assert.equal((await pull('u-page', query)).status, 400, query);
});

test("a user never pulls another user's records", async () => {
  await push('u-alice', [change('place', 'shared', place('shared', { name: 'Alice' }))]);
  await push('u-bob', [change('place', 'shared', place('shared', { name: 'Bob' }))]);
  const { body } = await pull('u-alice');
  assert.deepEqual(body.records.map((record) => record.data.name), ['Alice']);
});

test('sync needs a valid token', async () => {
  const app = createApp({ pool: db.appPool, verify: async () => { throw Object.assign(new Error(), { status: 401, code: 'unauthorized', headers: {} }); }, config: {} });
  const closed = await serve(app);
  try {
    const response = await fetch(`${closed.base}/v1/sync/pull`);
    assert.equal(response.status, 401);
  } finally {
    await closed.close();
  }
});
