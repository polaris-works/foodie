// Test database: a throwaway postgres:17-alpine container (the digest of pwa-server's
// docker-compose.yml) with the roles that scripts/db/create-app.sh makes, migrated as the owner.
// Call close() in after(): it ends the pools and removes the container.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import pg from 'pg';
import { migrate } from '../src/migrate.js';

const IMAGE = 'postgres:17-alpine@sha256:cdef2be34fbbd163d0d633177c02d228c6c47937b95fdffe1eefb91914dfd47f';
export const MIGRATIONS = fileURLToPath(new URL('../migrations/', import.meta.url));

const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8' }).trim();

const connect = async (url) => {
  for (let tries = 0; ; tries += 1) {
    const client = new pg.Client(url);
    try {
      await client.connect();
      return client;
    } catch (error) {
      await client.end().catch(() => {});
      if (tries > 120) throw error;
      await sleep(250);
    }
  }
};

// Same grants as create-app.sh: the owner owns the database, the app role gets DML only.
const ROLES = [
  "CREATE ROLE foodie_owner LOGIN PASSWORD 'owner'",
  "CREATE ROLE foodie_app LOGIN PASSWORD 'app'",
  'CREATE DATABASE foodie OWNER foodie_owner',
  'REVOKE ALL ON DATABASE foodie FROM PUBLIC',
  'GRANT CONNECT ON DATABASE foodie TO foodie_owner, foodie_app',
];
const DEFAULTS = [
  'ALTER DEFAULT PRIVILEGES FOR ROLE foodie_owner IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO foodie_app',
  'ALTER DEFAULT PRIVILEGES FOR ROLE foodie_owner IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO foodie_app',
];

export const startDb = async () => {
  const id = docker('run', '--rm', '-d', '-e', 'POSTGRES_PASSWORD=admin', '-p', '127.0.0.1:0:5432', IMAGE);
  const stop = () => docker('rm', '-f', id);
  try {
    const port = docker('port', id, '5432/tcp').split('\n')[0].split(':').pop();
    const url = (user, password, db) => `postgres://${user}:${password}@127.0.0.1:${port}/${db}`;
    const admin = await connect(url('postgres', 'admin', 'postgres'));
    for (const sql of ROLES) await admin.query(sql);
    await admin.end();
    const adminFoodie = await connect(url('postgres', 'admin', 'foodie'));
    for (const sql of DEFAULTS) await adminFoodie.query(sql);
    await adminFoodie.end();

    const ownerPool = new pg.Pool({ connectionString: url('foodie_owner', 'owner', 'foodie') });
    const appPool = new pg.Pool({ connectionString: url('foodie_app', 'app', 'foodie') });
    await migrate(ownerPool, MIGRATIONS);
    const close = async () => {
      await Promise.all([ownerPool.end(), appPool.end()]);
      stop();
    };
    return { ownerPool, appPool, url, close };
  } catch (error) {
    stop();
    throw error;
  }
};

// Serves a request listener on a random port.
export const serve = async (listener) => {
  const { createServer } = await import('node:http');
  const server = createServer(listener);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const close = () => new Promise((resolve) => server.close(resolve));
  return { base: `http://127.0.0.1:${server.address().port}`, close };
};
