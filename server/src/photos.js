// Photos of each user, named by the lowercase hex SHA-256 of their bytes. JPEG or WebP, at most 300 KB.
import { createHash } from 'node:crypto';
import { problem } from './app.js';

export const PHOTO_LIMIT = 307200;
const ID = /^[0-9a-f]{64}$/;
const UNNAMED_DAYS = 30;

const checkId = (id) => {
  if (!ID.test(id)) throw problem(400, 'bad_request');
  return id;
};

const readBytes = async (req) => {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > PHOTO_LIMIT) throw problem(413, 'too_large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
};

// The type comes from the magic bytes, never from the Content-Type header.
const mimeOf = (bytes) => {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.length >= 12 && bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
};

export const putPhoto = async ({ req, res, pool, userId, id }) => {
  checkId(id);
  const bytes = await readBytes(req);
  const mime = mimeOf(bytes);
  if (!mime) throw problem(415, 'unsupported_type');
  if (createHash('sha256').update(bytes).digest('hex') !== id) throw problem(422, 'hash_mismatch');
  const { rowCount } = await pool.query(
    'INSERT INTO photos (user_id, id, mime, bytes) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING',
    [userId, id, mime, bytes],
  );
  res.statusCode = rowCount === 1 ? 201 : 200;
  return { id };
};

export const getPhoto = async ({ res, pool, userId, id }) => {
  checkId(id);
  const { rows } = await pool.query('SELECT mime, bytes FROM photos WHERE user_id = $1 AND id = $2', [userId, id]);
  if (rows.length === 0) throw problem(404, 'not_found');
  res.writeHead(200, { 'content-type': rows[0].mime, 'cache-control': 'private, max-age=31536000, immutable' });
  res.end(rows[0].bytes);
};

// Deletes the photos that no live place or dish names and that nothing named for 30 days.
export const prunePhotos = async (pool, now) => {
  const { rowCount } = await pool.query(
    `DELETE FROM photos p WHERE p.last_named_at < $1::timestamptz - make_interval(days => $2)
     AND NOT EXISTS (SELECT 1 FROM records r WHERE r.user_id = p.user_id AND r.kind IN ('place', 'dish')
       AND NOT r.deleted AND r.data->>'photo' = p.id::text)`,
    [now, UNNAMED_DAYS],
  );
  return rowCount;
};
