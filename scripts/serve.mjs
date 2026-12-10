// The app on http://localhost:8080 with the API on the same origin, as Caddy serves it in production:
// `/v1/auth/*` goes to bodega (`BODEGA_URL`, the `API_PORT` of bodega's `make up`), the rest of `/v1/*`
// to the foodie API (`FOODIE_API_URL`, `http://localhost:8090` by default). Usage: npm run serve [-- port].
import { createServer, request } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const port = Number(process.argv[2] ?? 8080);
const BODEGA_URL = process.env.BODEGA_URL;
const FOODIE_API_URL = process.env.FOODIE_API_URL ?? 'http://localhost:8090';
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.md': 'text/markdown' };

const problem = (res, status, code) => res.writeHead(status, { 'content-type': 'application/problem+json' }).end(JSON.stringify({ type: 'about:blank', status, code }));

const proxy = (req, res, target) => {
  const url = new URL(req.url, target);
  const upstream = request(url, { method: req.method, headers: { ...req.headers, host: url.host } }, (answer) => {
    res.writeHead(answer.statusCode, answer.headers);
    answer.pipe(res);
  });
  upstream.on('error', () => problem(res, 502, 'upstream_unreachable'));
  req.pipe(upstream);
};

const serveFile = async (req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  const file = normalize(join(root, decodeURIComponent(pathname === '/' ? '/index.html' : pathname)));
  if (!file.startsWith(root) || file.split(sep).includes('node_modules')) return res.writeHead(404).end('not found');
  try {
    if (!(await stat(file)).isFile()) throw new Error('not a file');
  } catch {
    return res.writeHead(404).end('not found');
  }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  res.end(await readFile(file));
};

createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  if (pathname.startsWith('/v1/auth/')) return BODEGA_URL ? proxy(req, res, BODEGA_URL) : problem(res, 503, 'bodega_not_configured');
  if (pathname.startsWith('/v1/')) return proxy(req, res, FOODIE_API_URL);
  return serveFile(req, res);
}).listen(port, () => console.log(`foodie on http://localhost:${port}/ (bodega: ${BODEGA_URL ?? 'not set, /v1/auth answers 503'}, foodie API: ${FOODIE_API_URL})`));
