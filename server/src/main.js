import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createPool } from './db.js';
import { migrate } from './migrate.js';
import { createApp } from './app.js';

const need = (name) => process.env[name] || (console.error(`foodie-api: ${name} is not set`), process.exit(2));

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const config = { googleClientId: need('GOOGLE_CLIENT_ID'), jwksUrl: need('BODEGA_JWKS_URL'), version };

const owner = createPool(need('DATABASE_OWNER_URL'), 1);
await migrate(owner, fileURLToPath(new URL('../migrations/', import.meta.url)));
await owner.end();

const pool = createPool(need('DATABASE_URL'));
// The token check comes with auth.js; until then every route that needs a user refuses.
const verify = async () => {
  throw Object.assign(new Error('unauthorized'), { status: 401, code: 'unauthorized' });
};
const server = createServer(createApp({ pool, verify, config }));
server.listen(Number(process.env.PORT) || 8080, () => console.log(`foodie-api ${version} on :${server.address().port}`));

const stop = () => server.close(() => pool.end().then(() => process.exit(0)));
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
