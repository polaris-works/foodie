import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startDb, serve, MIGRATIONS } from './helpers.js';
import { migrate } from '../src/migrate.js';
import { createApp, readJson } from '../src/app.js';
import { Readable } from 'node:stream';

let db;
let base;
let server;

before(async () => {
  db = await startDb();
  const app = createApp({ pool: db.appPool, verify: async () => ({ userId: 'u1' }), config: { googleClientId: 'client-1', version: '9.9.9' } });
  server = await serve(app);
  base = server.base;
});

after(async () => {
  await server?.close();
  await db?.close();
});

test('migrate applies each file once', async () => {
  const applied = await db.ownerPool.query('SELECT version FROM schema_migrations ORDER BY version');
  const files = readdirSync(MIGRATIONS).filter((file) => /^\d{3}_.*\.sql$/.test(file));
  assert.deepEqual(applied.rows.map((row) => row.version), files.map((file) => Number(file.slice(0, 3))));

  const dir = mkdtempSync(join(tmpdir(), 'foodie-migrations-'));
  writeFileSync(join(dir, '900_counter.sql'), 'CREATE TABLE counter (n int); INSERT INTO counter VALUES (1);');
  writeFileSync(join(dir, '901_more.sql'), 'INSERT INTO counter VALUES (2);');
  writeFileSync(join(dir, 'notes.txt'), 'not a migration');
  await migrate(db.ownerPool, dir);
  await migrate(db.ownerPool, dir);
  const counter = await db.ownerPool.query('SELECT n FROM counter ORDER BY n');
  assert.deepEqual(counter.rows.map((row) => row.n), [1, 2]);
  await db.ownerPool.query('DROP TABLE counter; DELETE FROM schema_migrations WHERE version >= 900');
});

test('migrate rolls back a failing file and records nothing of it', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'foodie-migrations-'));
  writeFileSync(join(dir, '950_bad.sql'), 'CREATE TABLE half (n int); SELECT no_such_function();');
  await assert.rejects(migrate(db.ownerPool, dir));
  const left = await db.ownerPool.query("SELECT to_regclass('half') AS half, (SELECT count(*) FROM schema_migrations WHERE version = 950)::int AS n");
  assert.deepEqual(left.rows[0], { half: null, n: 0 });
});

test('the app role cannot create a table', async () => {
  await assert.rejects(db.appPool.query('CREATE TABLE intruder (n int)'), /permission denied/);
});

test('the app role reads and writes the records and uses the revision sequence', async () => {
  const { rows } = await db.appPool.query(
    "INSERT INTO records (user_id, kind, key, data, deleted, schema_version, revision) VALUES ('u1', 'place', 'p1', '{}', false, 1, nextval('record_revision')) RETURNING revision",
  );
  assert.equal(typeof rows[0].revision, 'string');
  await db.appPool.query("DELETE FROM records WHERE user_id = 'u1'");
});

test('GET /v1/meta answers the client id', async () => {
  const response = await fetch(`${base}/v1/meta`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^application\/json/);
  assert.deepEqual(await response.json(), { googleClientId: 'client-1', version: '9.9.9' });
});

test('an unknown route answers 404 not_found as a problem', async () => {
  for (const [method, path] of [['GET', '/v1/nothing'], ['POST', '/v1/meta'], ['GET', '/']]) {
    const response = await fetch(`${base}${path}`, { method });
    assert.equal(response.status, 404, `${method} ${path}`);
    assert.match(response.headers.get('content-type'), /^application\/problem\+json/);
    assert.deepEqual(await response.json(), { type: 'urn:foodie:problem:not_found', status: 404, code: 'not_found' });
  }
});

test('readJson parses a body and refuses one over 1 MB or not JSON', async () => {
  assert.deepEqual(await readJson(Readable.from([Buffer.from('{"a":1}')])), { a: 1 });
  await assert.rejects(readJson(Readable.from([Buffer.alloc(1024 * 1024 + 1, 32)])), { status: 413, code: 'too_large' });
  await assert.rejects(readJson(Readable.from([Buffer.from('{nope')])), { status: 400, code: 'bad_request' });
});
