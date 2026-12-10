// Push and pull of the sync records (SYN-1, SYN-2). Last write wins by server revision.
import { validRecord, recordKey, RECORD_KINDS, SCHEMA_VERSION } from '../../src/records.js';
import { problem, readJson } from './app.js';

const MAX_CHANGES = 500;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PHOTO = /^[0-9a-f]{64}$/;

// SYN-13: the oldest client schema each kind accepts. A v1 client knows no cooking styles.
const MIN_SCHEMA = { place: 2, cuisine: 2, dish: 1 };

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const invalid = (field) => ({ ok: false, fields: [{ field, error: 'invalid' }] });

// The clean data of a change, or the fields that refuse it. A tombstone skips validRecord.
const check = ({ changeId, kind, key, data, deleted, schemaVersion }) => {
  if (typeof changeId !== 'string' || !UUID.test(changeId)) return invalid('changeId');
  if (!RECORD_KINDS.includes(kind)) return invalid('kind');
  if (typeof key !== 'string' || key === '') return invalid('key');
  if (typeof deleted !== 'boolean') return invalid('deleted');
  if (!Number.isInteger(schemaVersion) || schemaVersion < MIN_SCHEMA[kind] || schemaVersion > SCHEMA_VERSION) return invalid('schemaVersion');
  if (deleted) return { ok: true, data: {} };
  const result = validRecord(kind, data);
  if (result.ok && recordKey(kind, result.data) !== key) return invalid('key');
  return result;
};

const apply = async (pool, userId, change, data) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // One push at a time per user: its revisions commit in order, so a pull never skips one.
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [userId]);
    const fresh = await client.query(
      'INSERT INTO applied_changes (change_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING change_id',
      [change.changeId, userId],
    );
    if (fresh.rowCount === 0) {
      await client.query('ROLLBACK');
      const { rows } = await pool.query('SELECT revision FROM applied_changes WHERE change_id = $1 AND user_id = $2', [change.changeId, userId]);
      return rows.length > 0
        ? { status: 'duplicate', revision: Number(rows[0].revision) }
        : { status: 'rejected', fields: [{ field: 'changeId', error: 'invalid' }] };
    }
    const { rows } = await client.query(
      `INSERT INTO records (user_id, kind, key, data, deleted, schema_version, revision)
       VALUES ($1, $2, $3, $4, $5, $6, nextval('record_revision'))
       ON CONFLICT (user_id, kind, key) DO UPDATE SET data = excluded.data, deleted = excluded.deleted,
         schema_version = excluded.schema_version, revision = excluded.revision, updated_at = now()
       RETURNING revision`,
      [userId, change.kind, change.key, data, change.deleted, change.schemaVersion],
    );
    const revision = rows[0].revision;
    await client.query('UPDATE applied_changes SET revision = $1 WHERE change_id = $2', [revision, change.changeId]);
    if (change.kind === 'place' && PHOTO.test(data.photo ?? '')) {
      await client.query('UPDATE photos SET last_named_at = now() WHERE user_id = $1 AND id = $2', [userId, data.photo]);
    }
    await client.query('COMMIT');
    return { status: 'applied', revision: Number(revision) };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
};

export const push = async ({ req, pool, userId }) => {
  const { changes } = (await readJson(req)) ?? {};
  if (!Array.isArray(changes) || changes.length > MAX_CHANGES || !changes.every(isObject)) throw problem(400, 'bad_request');
  const results = [];
  for (const change of changes) {
    const result = check(change);
    results.push({ changeId: change.changeId, ...(result.ok ? await apply(pool, userId, change, result.data) : { status: 'rejected', fields: result.fields }) });
  }
  return { results };
};

const intParam = (params, name, fallback, min, max) => {
  const raw = params.get(name);
  if (raw === null) return fallback;
  const value = Number(raw);
  if (!/^\d+$/.test(raw) || value < min || value > max) throw problem(400, 'bad_request');
  return value;
};

export const pull = async ({ url, pool, userId }) => {
  const since = intParam(url.searchParams, 'since', 0, 0, Number.MAX_SAFE_INTEGER);
  const limit = intParam(url.searchParams, 'limit', MAX_CHANGES, 1, MAX_CHANGES);
  const { rows } = await pool.query(
    `SELECT kind, key, data, deleted, schema_version, revision FROM records
     WHERE user_id = $1 AND revision > $2 ORDER BY revision LIMIT $3`,
    [userId, since, limit + 1],
  );
  const records = rows.slice(0, limit).map(({ schema_version, revision, ...record }) => ({
    ...record,
    schemaVersion: schema_version,
    revision: Number(revision),
  }));
  return { records, nextSince: records.at(-1)?.revision ?? since, hasMore: rows.length > limit };
};
