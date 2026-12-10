// The sync of the places doc with the foodie API (SYN-4 to SYN-9): the outbox of local changes, the
// pull cursor and the user that the device is bound to. `fetch` and the storage are parameters.
import { API_BASE } from '#config';
import { keyOf, loadDoc, saveDoc } from '#storage';
import { PLACES_KEY, normalizePlaces, emptyPlaces } from '#places';
import { toRecords, toCuisineRecords, fromRecords, SCHEMA_VERSION } from '#records';
import { refresh as refreshSession } from '#auth';

export const OUTBOX_KEY = keyOf('outbox');
export const SINCE_KEY = keyOf('since');
export const BOUND_KEY = keyOf('bound');
export const REJECTED_KEY = keyOf('rejected');
export const SYNCED_KEY = keyOf('syncedAt');
// The most changes of one push, as the foodie API accepts.
const MAX_PUSH = 500;
const DONE = ['applied', 'duplicate', 'rejected'];

const read = (storage, key, fallback) => {
  try {
    const text = storage.getItem(key);
    return text === null ? fallback : JSON.parse(text);
  } catch {
    return fallback;
  }
};

const write = (storage, key, value) => {
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
};

const list = (storage, key) => {
  const value = read(storage, key, []);
  return Array.isArray(value) ? value : [];
};

const loadSince = (storage) => {
  const value = read(storage, SINCE_KEY, 0);
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
};

export const boundUser = (storage) => {
  try {
    return storage.getItem(BOUND_KEY);
  } catch {
    return null;
  }
};

const idOf = ({ kind, key }) => `${kind}:${key}`;
const recordsOf = (doc) => [...doc.places.flatMap(toRecords), ...toCuisineRecords(doc)];
const byId = (doc) => new Map(recordsOf(doc).map((record) => [idOf(record), record]));

const changeOf = ({ kind, key, data }, deleted = false) => ({
  changeId: crypto.randomUUID(),
  kind,
  key,
  data: deleted ? null : data,
  deleted,
  schemaVersion: SCHEMA_VERSION,
});

// One change for each record that differs; a removed place, dish or style is a tombstone.
export const diffChanges = (before, after) => {
  const old = byId(before);
  const next = byId(after);
  return [
    ...[...next].filter(([id, record]) => JSON.stringify(old.get(id)?.data) !== JSON.stringify(record.data)).map(([, record]) => changeOf(record)),
    ...[...old].filter(([id]) => !next.has(id)).map(([, record]) => changeOf(record, true)),
  ];
};

const enqueue = (storage, changes) => changes.length === 0 || write(storage, OUTBOX_KEY, [...list(storage, OUTBOX_KEY), ...changes]);

// SYN-5: only a bound device queues; the first bind queues every place.
export const queueChanges = (storage, before, after) => boundUser(storage) !== null && enqueue(storage, diffChanges(before, after));

// SYN-4: the first user of a device binds it. Another user gets `different` and nothing is queued.
export const bindUser = (storage, userId) => {
  const bound = boundUser(storage);
  if (bound === userId) return 'same';
  if (bound !== null) return 'different';
  const doc = loadDoc(storage, { key: PLACES_KEY, normalize: normalizePlaces, empty: emptyPlaces });
  enqueue(storage, recordsOf(doc).map((record) => changeOf(record)));
  storage.setItem(BOUND_KEY, userId);
  return 'first';
};

// SYN-10: the user picked Replace the places. The places and the sync state of the former user go,
// the device binds to `userId`, and the next sync pulls every record from the start.
export const rebindUser = (storage, userId) => {
  for (const key of [OUTBOX_KEY, SINCE_KEY, REJECTED_KEY, SYNCED_KEY]) storage.removeItem(key);
  saveDoc(storage, PLACES_KEY, emptyPlaces());
  storage.setItem(BOUND_KEY, userId);
};

// SYN-11: the sync state of Settings › Account.
export const syncState = (storage) => {
  const last = read(storage, SYNCED_KEY, null);
  return {
    last: Number.isSafeInteger(last) ? last : null,
    waiting: list(storage, OUTBOX_KEY).length,
    refused: list(storage, REJECTED_KEY).length,
  };
};

// SYN-6: a place change that names a photo still in `waiting` (not uploaded) stays in the outbox.
const held = (waiting) => ({ kind, data, deleted }) => kind === 'place' && !deleted && waiting.includes(data?.photo);

// The session ended: the refresh was refused, or the fresh token was refused too.
const ENDED = Symbol('ended');

// SYN-6 to SYN-8: push the outbox, pull every page, then join the local records, the pulled ones and
// the changes still queued. The caller saves the returned doc; the cursor moves only on success.
export const syncOnce = async ({ fetch, storage, session, doc, refresh = refreshSession, waiting = [], now = Date.now }) => {
  let current = session;
  let refreshed = false;
  const send = async (method, path, body) => {
    const request = () =>
      fetch(`${API_BASE}${path}`, {
        method,
        cache: 'no-store',
        headers: { Authorization: `Bearer ${current.accessToken}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
    let response = await request();
    if (response.status === 401 && !refreshed) {
      refreshed = true;
      try {
        current = await refresh({ fetch, session: current });
      } catch (error) {
        if (error?.type === 'auth') throw ENDED;
        throw error;
      }
      response = await request();
    }
    if (response.status === 401) throw ENDED;
    if (!response.ok) throw new Error(`Sync ${method} ${path} (${response.status})`);
    return response.json();
  };

  let pushed = 0;
  try {
    const sent = list(storage, OUTBOX_KEY).filter((change) => !held(waiting)(change));
    for (let start = 0; start < sent.length; start += MAX_PUSH) {
      const { results } = await send('POST', '/sync/push', { changes: sent.slice(start, start + MAX_PUSH) });
      const status = new Map(results.map((result) => [result.changeId, result]));
      const rejected = sent
        .filter(({ changeId }) => status.get(changeId)?.status === 'rejected')
        .map((change) => ({ ...change, fields: status.get(change.changeId).fields }));
      // Read again: a change queued while the request ran stays.
      write(storage, OUTBOX_KEY, list(storage, OUTBOX_KEY).filter(({ changeId }) => !DONE.includes(status.get(changeId)?.status)));
      if (rejected.length > 0) write(storage, REJECTED_KEY, [...list(storage, REJECTED_KEY), ...rejected]);
      pushed += results.filter((result) => result.status === 'applied' || result.status === 'duplicate').length;
    }
    let since = loadSince(storage);
    const pulled = [];
    for (let more = true; more; ) {
      const page = await send('GET', `/sync/pull?since=${since}`);
      pulled.push(...page.records);
      since = page.nextSince;
      more = page.hasMore;
    }
    const joined = fromRecords([...recordsOf(doc), ...pulled, ...list(storage, OUTBOX_KEY)]);
    write(storage, SINCE_KEY, since);
    write(storage, SYNCED_KEY, now());
    return { doc: joined, session: current, pushed, pulled: pulled.length };
  } catch (error) {
    if (error === ENDED) return { doc, session: null, pushed, pulled: 0 };
    throw error;
  }
};
