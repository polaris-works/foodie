import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { startDb, serve } from './helpers.js';
import { createApp } from '../src/app.js';
import { prunePhotos } from '../src/photos.js';

let db;
let server;

const verify = async (header) => ({ userId: header.split(' ')[1] });

before(async () => {
  db = await startDb();
  server = await serve(createApp({ pool: db.appPool, verify, config: {} }));
});

after(async () => {
  await server?.close();
  await db?.close();
});

const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const jpeg = (size = 64, fill = 1) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(size - 4, fill)]);
const webp = () => Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPVP8 '), Buffer.alloc(20, 7)]);
const png = () => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(20)]);

const put = (user, id, bytes, type = 'image/jpeg') =>
  fetch(`${server.base}/v1/photos/${id}`, { method: 'PUT', headers: { authorization: `Bearer ${user}`, 'content-type': type }, body: bytes });
const get = (user, id) => fetch(`${server.base}/v1/photos/${id}`, { headers: { authorization: `Bearer ${user}` } });
const code = async (response) => (await response.json()).code;

test('put stores a jpeg and get returns it', async () => {
  const bytes = jpeg();
  assert.equal((await put('u1', sha(bytes), bytes)).status, 201);
  assert.equal((await put('u1', sha(bytes), bytes)).status, 200);
  const response = await get('u1', sha(bytes));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'image/jpeg');
  assert.equal(response.headers.get('cache-control'), 'private, max-age=31536000, immutable');
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes);
});

test('put stores a webp by its magic bytes', async () => {
  const bytes = webp();
  assert.equal((await put('u1', sha(bytes), bytes, 'image/webp')).status, 201);
  assert.equal((await get('u1', sha(bytes))).headers.get('content-type'), 'image/webp');
});

test('put of 307201 bytes is 413', async () => {
  const bytes = jpeg(307201);
  const response = await put('u1', sha(bytes), bytes);
  assert.equal(response.status, 413);
  assert.equal(await code(response), 'too_large');
  const fits = jpeg(307200);
  assert.equal((await put('u1', sha(fits), fits)).status, 201);
});

test('put of a png is 415', async () => {
  const bytes = png();
  const response = await put('u1', sha(bytes), bytes, 'image/png');
  assert.equal(response.status, 415);
  assert.equal(await code(response), 'unsupported_type');
});

test('put whose bytes do not hash to the id is 422', async () => {
  const response = await put('u1', sha(jpeg(64, 2)), jpeg(64, 3));
  assert.equal(response.status, 422);
  assert.equal(await code(response), 'hash_mismatch');
});

test('an id that is not 64 lowercase hex is 400', async () => {
  const bytes = jpeg();
  assert.equal((await put('u1', sha(bytes).toUpperCase(), bytes)).status, 400);
  assert.equal((await get('u1', 'abc')).status, 400);
});

test("get of another user's photo is 404", async () => {
  const bytes = jpeg(64, 9);
  assert.equal((await put('u1', sha(bytes), bytes)).status, 201);
  const response = await get('u2', sha(bytes));
  assert.equal(response.status, 404);
  assert.equal(await code(response), 'not_found');
});

test('prunePhotos keeps a photo that a place or a dish names and deletes one unnamed for 31 days', async () => {
  const named = jpeg(64, 20);
  const unnamed = jpeg(64, 21);
  const fresh = jpeg(64, 22);
  const dishNamed = jpeg(64, 23);
  for (const bytes of [named, unnamed, fresh, dishNamed]) assert.equal((await put('u-prune', sha(bytes), bytes)).status, 201);
  const pushed = await fetch(`${server.base}/v1/sync/push`, {
    method: 'POST',
    headers: { authorization: 'Bearer u-prune', 'content-type': 'application/json' },
    body: JSON.stringify({ changes: [
      { changeId: crypto.randomUUID(), kind: 'place', key: 'p1', data: { id: 'p1', name: 'Bar', photo: sha(named) }, deleted: false, schemaVersion: 2 },
      { changeId: crypto.randomUUID(), kind: 'dish', key: 'p1/d1', data: { id: 'd1', name: 'Tacos', price: null, placeId: 'p1', photo: sha(dishNamed) }, deleted: false, schemaVersion: 2 },
    ] }),
  });
  assert.deepEqual((await pushed.json()).results.map((result) => result.status), ['applied', 'applied']);
  await db.ownerPool.query(
    "UPDATE photos SET last_named_at = now() - interval '31 days' WHERE user_id = 'u-prune' AND id = ANY($1)",
    [[sha(named), sha(unnamed), sha(dishNamed)]],
  );

  await prunePhotos(db.appPool, new Date());
  const { rows } = await db.appPool.query("SELECT id FROM photos WHERE user_id = 'u-prune' ORDER BY id");
  assert.deepEqual(rows.map((row) => row.id).sort(), [sha(named), sha(fresh), sha(dishNamed)].sort());
});

test('a push of a place that names a photo marks it as named now', async () => {
  const bytes = jpeg(64, 30);
  await put('u-mark', sha(bytes), bytes);
  await db.ownerPool.query("UPDATE photos SET last_named_at = now() - interval '40 days' WHERE user_id = 'u-mark'");
  await fetch(`${server.base}/v1/sync/push`, {
    method: 'POST',
    headers: { authorization: 'Bearer u-mark', 'content-type': 'application/json' },
    body: JSON.stringify({ changes: [{ changeId: crypto.randomUUID(), kind: 'place', key: 'p1', data: { id: 'p1', name: 'Bar', photo: sha(bytes) }, deleted: false, schemaVersion: 2 }] }),
  });
  const { rows } = await db.appPool.query("SELECT last_named_at > now() - interval '1 minute' AS recent FROM photos WHERE user_id = 'u-mark'");
  assert.deepEqual(rows, [{ recent: true }]);
});
