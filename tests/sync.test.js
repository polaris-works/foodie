import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  OUTBOX_KEY, SINCE_KEY, BOUND_KEY, REJECTED_KEY, SYNCED_KEY, diffChanges, queueChanges, bindUser, boundUser, rebindUser, syncOnce, syncState,
} from '#sync';
import { toRecords } from '#records';
import { PLACES_KEY, mergePlaces } from '#places';
import { AuthError } from '#auth';

const dish = (id, extra = {}) => ({ id, name: `Dish ${id}`, price: 350, star: false, rating: null, note: '', photo: null, ...extra });
const place = (id, extra = {}) => ({
  id, name: `Place ${id}`, cuisine: 'other', area: '', tier: 2, location: null, favorite: false, rating: null,
  note: '', photo: null, dishes: [], created: '2026-11-09T12:00:00.000Z', ...extra,
});
const docOf = (...places) => ({ version: 2, places, cuisines: [] });
const SESSION = { accessToken: 'A1', refreshToken: 'R1', user: { id: 'u1', email: 'a@b.c', access: 'approved' } };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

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
const json = (storage, key) => JSON.parse(storage.getItem(key));
const reply = (status, body) => ({ ok: status < 400, status, json: async () => body });

// A fake foodie API: one user, last write wins by revision, as server/src/sync.js.
const server = () => {
  const records = new Map();
  const seen = new Set();
  let revision = 0;
  const calls = [];
  const valid = new Set(['A1', 'A2']);
  const fetch = async (url, init = {}) => {
    const token = init.headers?.Authorization?.split(' ')[1];
    calls.push({ url, method: init.method ?? 'GET', token, body: init.body ? JSON.parse(init.body) : undefined });
    if (url === '/v1/auth/refresh') return reply(200, { accessToken: 'A2', refreshToken: 'R2', user: SESSION.user });
    if (!valid.has(token)) return reply(401, { error: 'unauthorized' });
    if (url === '/v1/sync/push') {
      const results = JSON.parse(init.body).changes.map(({ changeId, kind, key, data, deleted, schemaVersion }) => {
        if (seen.has(changeId)) return { changeId, status: 'duplicate' };
        if (!deleted && !data?.name) return { changeId, status: 'rejected', fields: [{ field: 'name', error: 'required' }] };
        seen.add(changeId);
        revision += 1;
        records.set(`${kind}:${key}`, { kind, key, data: deleted ? {} : data, deleted, schemaVersion, revision });
        return { changeId, status: 'applied', revision };
      });
      return reply(200, { results });
    }
    const params = new URL(url, 'http://x').searchParams;
    const since = Number(params.get('since'));
    const limit = Number(params.get('limit') ?? 500);
    const newer = [...records.values()].filter((record) => record.revision > since).sort((a, b) => a.revision - b.revision);
    const page = newer.slice(0, limit);
    return reply(200, { records: page, nextSince: page.at(-1)?.revision ?? since, hasMore: newer.length > limit });
  };
  return { fetch, calls, records, valid };
};

test('diffChanges emits one change for an edited dish', () => {
  const before = docOf(place('p1', { dishes: [dish('d1'), dish('d2')] }));
  const after = docOf(place('p1', { dishes: [dish('d1', { price: 400 }), dish('d2')] }));
  const changes = diffChanges(before, after);
  assert.equal(changes.length, 1);
  const [change] = changes;
  assert.match(change.changeId, UUID);
  assert.deepEqual({ ...change, changeId: null }, {
    changeId: null, kind: 'dish', key: 'p1/d1', data: { ...dish('d1', { price: 400 }), placeId: 'p1' }, deleted: false, schemaVersion: 2,
  });
  assert.deepEqual(diffChanges(before, before), []);
});

test('diffChanges tombstones the dishes of a deleted place', () => {
  const before = docOf(place('p1', { dishes: [dish('d1'), dish('d2')] }), place('p2'));
  const changes = diffChanges(before, docOf(place('p2')));
  assert.deepEqual(
    changes.map(({ kind, key, deleted, data }) => ({ kind, key, deleted, data })),
    [
      { kind: 'place', key: 'p1', deleted: true, data: null },
      { kind: 'dish', key: 'p1/d1', deleted: true, data: null },
      { kind: 'dish', key: 'p1/d2', deleted: true, data: null },
    ],
  );
});

test('diffChanges queues a create, an edit and a tombstone of a style', () => {
  const style = (n, name = `Style ${n}`) => ({ id: `c-0000000${n}-0000-4000-8000-000000000000`, name, emoji: '🍜' });
  const before = { ...docOf(), cuisines: [style(1), style(2)] };
  const after = { ...docOf(), cuisines: [style(1, 'New'), style(3)] };
  assert.deepEqual(
    diffChanges(before, after).map(({ changeId, ...change }) => change),
    [
      { kind: 'cuisine', key: style(1).id, data: style(1, 'New'), deleted: false, schemaVersion: 2 },
      { kind: 'cuisine', key: style(3).id, data: style(3), deleted: false, schemaVersion: 2 },
      { kind: 'cuisine', key: style(2).id, data: null, deleted: true, schemaVersion: 2 },
    ],
  );
});

test('bindUser queues every place the first time', () => {
  const p1 = place('p1', { dishes: [dish('d1')] });
  const storage = memory({ [PLACES_KEY]: JSON.stringify(docOf(p1, place('p2'))) });
  assert.equal(bindUser(storage, 'u1'), 'first');
  assert.equal(storage.getItem(BOUND_KEY), 'u1');
  const outbox = json(storage, OUTBOX_KEY);
  assert.deepEqual(
    outbox.map(({ kind, key, data, deleted }) => ({ kind, key, data, deleted })),
    [...toRecords(p1), ...toRecords(place('p2'))].map((record) => ({ ...record, deleted: false })),
  );
  assert.equal(bindUser(storage, 'u1'), 'same');
  assert.equal(json(storage, OUTBOX_KEY).length, 3);
});

test('bindUser refuses a different user', () => {
  const storage = memory({ [PLACES_KEY]: JSON.stringify(docOf(place('p1'))), [BOUND_KEY]: 'u1' });
  assert.equal(bindUser(storage, 'u2'), 'different');
  assert.equal(storage.getItem(BOUND_KEY), 'u1');
  assert.equal(storage.getItem(OUTBOX_KEY), null);
});

test('queueChanges queues only on a bound device', () => {
  const storage = memory();
  queueChanges(storage, docOf(), docOf(place('p1')));
  assert.equal(storage.getItem(OUTBOX_KEY), null);
  storage.setItem(BOUND_KEY, 'u1');
  queueChanges(storage, docOf(), docOf(place('p1')));
  queueChanges(storage, docOf(place('p1')), docOf());
  assert.deepEqual(json(storage, OUTBOX_KEY).map(({ key, deleted }) => ({ key, deleted })), [
    { key: 'p1', deleted: false },
    { key: 'p1', deleted: true },
  ]);
});

test('syncOnce applies pulled records and keeps local changes still in the outbox', async () => {
  const api = server();
  // Another device wrote p1 and p2.
  const other = memory({ [BOUND_KEY]: 'u1' });
  queueChanges(other, docOf(), docOf(place('p1'), place('p2')));
  await syncOnce({ fetch: api.fetch, storage: other, session: SESSION, doc: docOf(place('p1'), place('p2')) });
  // This device renamed p1 offline; the change waits in its outbox and the push fails.
  const local = docOf(place('p1', { name: 'Mine' }));
  const storage = memory({ [BOUND_KEY]: 'u1' });
  queueChanges(storage, docOf(place('p1')), local);
  const offline = async (url, init) => (url === '/v1/sync/push' ? reply(503, {}) : api.fetch(url, init));
  await assert.rejects(syncOnce({ fetch: offline, storage, session: SESSION, doc: local }));
  assert.equal(json(storage, OUTBOX_KEY).length, 1);
  assert.equal(storage.getItem(SINCE_KEY), null);
  // A pull with the change still queued: the pulled p2 comes in, the local name of p1 stays.
  const pullOnly = async (url, init) => (url === '/v1/sync/push' ? reply(200, { results: [] }) : api.fetch(url, init));
  const result = await syncOnce({ fetch: pullOnly, storage, session: SESSION, doc: local });
  assert.deepEqual(result.doc.places.map(({ id, name }) => ({ id, name })), [
    { id: 'p1', name: 'Mine' },
    { id: 'p2', name: 'Place p2' },
  ]);
  assert.equal(result.pulled, 2);
  assert.equal(result.session, SESSION);
  assert.equal(json(storage, OUTBOX_KEY).length, 1);
  assert.equal(json(storage, SINCE_KEY), 2);
  // The next sync pushes it; the pull brings it back and the outbox is empty.
  const next = await syncOnce({ fetch: api.fetch, storage, session: SESSION, doc: result.doc });
  assert.equal(next.pushed, 1);
  assert.deepEqual(json(storage, OUTBOX_KEY), []);
  assert.equal(api.records.get('place:p1').data.name, 'Mine');
});

test('syncOnce keeps a rejected change aside and pulls a tombstone', async () => {
  const api = server();
  const storage = memory({ [BOUND_KEY]: 'u1' });
  const bad = { changeId: crypto.randomUUID(), kind: 'place', key: 'p9', data: { id: 'p9' }, deleted: false, schemaVersion: 1 };
  queueChanges(storage, docOf(), docOf(place('p1')));
  storage.setItem(OUTBOX_KEY, JSON.stringify([...json(storage, OUTBOX_KEY), bad]));
  await syncOnce({ fetch: api.fetch, storage, session: SESSION, doc: docOf(place('p1')) });
  assert.deepEqual(json(storage, OUTBOX_KEY), []);
  assert.deepEqual(json(storage, REJECTED_KEY), [{ ...bad, fields: [{ field: 'name', error: 'required' }] }]);
  queueChanges(storage, docOf(place('p1')), docOf());
  const result = await syncOnce({ fetch: api.fetch, storage, session: SESSION, doc: docOf() });
  assert.deepEqual(result.doc.places, []);
  assert.equal(api.records.get('place:p1').deleted, true);
});

test('syncOnce pulls every page', async () => {
  const api = server();
  const storage = memory({ [BOUND_KEY]: 'u1' });
  const places = Array.from({ length: 501 }, (_, index) => place(`p${index}`));
  queueChanges(storage, docOf(), docOf(...places));
  const result = await syncOnce({ fetch: api.fetch, storage, session: SESSION, doc: docOf() });
  assert.equal(result.pushed, 501);
  assert.equal(result.pulled, 501);
  assert.equal(result.doc.places.length, 501);
  assert.equal(api.calls.filter(({ url }) => url === '/v1/sync/push').length, 2);
  assert.equal(api.calls.filter(({ url }) => url.startsWith('/v1/sync/pull')).length, 2);
});

test('pushes after a refresh when the first push gets 401', async () => {
  const api = server();
  api.valid.delete('A1');
  const storage = memory({ [BOUND_KEY]: 'u1' });
  queueChanges(storage, docOf(), docOf(place('p1')));
  const result = await syncOnce({ fetch: api.fetch, storage, session: SESSION, doc: docOf(place('p1')) });
  assert.deepEqual(api.calls.slice(0, 3).map(({ url, token }) => [url, token]), [
    ['/v1/sync/push', 'A1'],
    ['/v1/auth/refresh', undefined],
    ['/v1/sync/push', 'A2'],
  ]);
  assert.equal(result.session.accessToken, 'A2');
  assert.equal(result.pushed, 1);
  assert.deepEqual(json(storage, OUTBOX_KEY), []);
});

test('a refused refresh keeps the outbox and ends the session', async () => {
  const api = server();
  api.valid.clear();
  const storage = memory({ [BOUND_KEY]: 'u1' });
  queueChanges(storage, docOf(), docOf(place('p1')));
  const doc = docOf(place('p1'));
  const refresh = async () => {
    throw new AuthError('auth', 401);
  };
  const result = await syncOnce({ fetch: api.fetch, storage, session: SESSION, doc, refresh });
  assert.equal(result.session, null);
  assert.equal(result.doc, doc);
  assert.equal(json(storage, OUTBOX_KEY).length, 1);
  assert.equal(api.records.size, 0);
});

test('two devices that each add a dish to one place both keep both dishes', async () => {
  const api = server();
  const a = memory({ [BOUND_KEY]: 'u1' });
  const b = memory({ [BOUND_KEY]: 'u1' });
  queueChanges(a, docOf(), docOf(place('p1')));
  let docA = (await syncOnce({ fetch: api.fetch, storage: a, session: SESSION, doc: docOf(place('p1')) })).doc;
  let docB = (await syncOnce({ fetch: api.fetch, storage: b, session: SESSION, doc: docOf() })).doc;
  assert.deepEqual(docB, docA);
  const addDish = (doc, id) => docOf({ ...doc.places[0], dishes: [...doc.places[0].dishes, dish(id)] });
  const nextA = addDish(docA, 'dA');
  queueChanges(a, docA, nextA);
  const nextB = addDish(docB, 'dB');
  queueChanges(b, docB, nextB);
  docA = (await syncOnce({ fetch: api.fetch, storage: a, session: SESSION, doc: nextA })).doc;
  docB = (await syncOnce({ fetch: api.fetch, storage: b, session: SESSION, doc: nextB })).doc;
  docA = (await syncOnce({ fetch: api.fetch, storage: a, session: SESSION, doc: docA })).doc;
  assert.deepEqual(docA.places[0].dishes.map(({ id }) => id).sort(), ['dA', 'dB']);
  assert.deepEqual(docB.places[0].dishes.map(({ id }) => id).sort(), ['dA', 'dB']);
});

const PHOTO = 'c'.repeat(64);

test('a place change that names an unuploaded photo stays in the outbox', async () => {
  const api = server();
  const storage = memory({ [BOUND_KEY]: 'u1' });
  const doc = docOf(place('p1', { photo: PHOTO, dishes: [dish('d1')] }), place('p2'));
  queueChanges(storage, docOf(), doc);
  const result = await syncOnce({ fetch: api.fetch, storage, session: SESSION, doc, waiting: [PHOTO] });
  assert.deepEqual(json(storage, OUTBOX_KEY).map(({ kind, key }) => `${kind}:${key}`), ['place:p1']);
  assert.deepEqual([...api.records.keys()].sort(), ['dish:p1/d1', 'place:p2']);
  // The change still queued keeps the place in the joined doc.
  assert.equal(result.doc.places.find(({ id }) => id === 'p1').photo, PHOTO);
  const after = await syncOnce({ fetch: api.fetch, storage, session: SESSION, doc: result.doc, waiting: [] });
  assert.equal(after.pushed, 1);
  assert.equal(api.records.get('place:p1').data.photo, PHOTO);
});

test('a dish change that names an unuploaded photo stays in the outbox', async () => {
  const api = server();
  const storage = memory({ [BOUND_KEY]: 'u1' });
  const doc = docOf(place('p1', { dishes: [dish('d1', { photo: PHOTO }), dish('d2')] }));
  queueChanges(storage, docOf(), doc);
  await syncOnce({ fetch: api.fetch, storage, session: SESSION, doc, waiting: [PHOTO] });
  assert.deepEqual(json(storage, OUTBOX_KEY).map(({ kind, key }) => `${kind}:${key}`), ['dish:p1/d1']);
  assert.deepEqual([...api.records.keys()].sort(), ['dish:p1/d2', 'place:p1']);
});

test('import while signed in queues no tombstone', () => {
  const storage = memory({ [BOUND_KEY]: 'u1' });
  const local = docOf(place('p1', { dishes: [dish('d1'), dish('d2')] }), place('p2'));
  const backup = docOf(place('p3'), place('p1', { name: 'Renamed', dishes: [dish('d1', { price: 900 })] }));
  const { state } = mergePlaces(local, backup);
  queueChanges(storage, local, state);
  const changes = json(storage, OUTBOX_KEY);
  assert.deepEqual(changes.filter(({ deleted }) => deleted), []);
  assert.deepEqual(changes.map(({ kind, key }) => `${kind}:${key}`).sort(), ['dish:p1/d1', 'place:p1', 'place:p3']);
});

test('a sync that succeeds keeps its time; syncState counts the outbox and the refused changes', async () => {
  const api = server();
  const storage = memory({ [BOUND_KEY]: 'u1' });
  assert.deepEqual(syncState(storage), { last: null, waiting: 0, refused: 0 });
  queueChanges(storage, docOf(), docOf(place('p1')));
  assert.deepEqual(syncState(storage), { last: null, waiting: 1, refused: 0 });
  const failing = async () => reply(503, {});
  await assert.rejects(syncOnce({ fetch: failing, storage, session: SESSION, doc: docOf(place('p1')), now: () => 5 }));
  assert.equal(storage.getItem(SYNCED_KEY), null);
  storage.setItem(REJECTED_KEY, JSON.stringify([{ changeId: 'x' }]));
  await syncOnce({ fetch: api.fetch, storage, session: SESSION, doc: docOf(place('p1')), now: () => 1765400000000 });
  assert.deepEqual(syncState(storage), { last: 1765400000000, waiting: 0, refused: 1 });
});

test('rebindUser drops the places and the sync state of the former user and binds the new one', async () => {
  const storage = memory({ [BOUND_KEY]: 'u1', [PLACES_KEY]: JSON.stringify(docOf(place('p1'))), [SINCE_KEY]: '7', [SYNCED_KEY]: '5' });
  queueChanges(storage, docOf(), docOf(place('p1')));
  storage.setItem(REJECTED_KEY, JSON.stringify([{ changeId: 'x' }]));
  assert.equal(boundUser(storage), 'u1');
  rebindUser(storage, 'u2');
  assert.equal(boundUser(storage), 'u2');
  assert.deepEqual(json(storage, PLACES_KEY), { version: 2, places: [], cuisines: [] });
  for (const key of [OUTBOX_KEY, SINCE_KEY, REJECTED_KEY, SYNCED_KEY]) assert.equal(storage.getItem(key), null, key);
  assert.equal(bindUser(storage, 'u2'), 'same');
});
