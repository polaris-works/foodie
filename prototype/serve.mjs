// Static server with live reload for the prototype pages.
// Usage: npm run prototype   (node prototype/serve.mjs [port], 4881 by default).
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { watch } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const app = fileURLToPath(new URL('../', import.meta.url));
const port = Number(process.argv[2] ?? 4881);
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.md': 'text/markdown' };
const reloadSnippet = `<script>new EventSource('/__reload').onmessage=()=>location.reload()</script>`;
const clients = new Set();

let pending;
watch(root, { recursive: true }, () => {
  clearTimeout(pending);
  pending = setTimeout(() => clients.forEach((res) => res.write('data: reload\n\n')), 80);
});

// The design system, fonts, icons and catalogs live once, in the app: a path the prototype lacks is looked up there.
// `/css/<file>` falls back to `/<file>` (the fonts that styles.css names), `/i18n/<lang>.js` to `src/locales/`.
const find = async (rel) => {
  const candidates = [[root, rel], [app, rel.replace(/^\/css\//, '/').replace(/^\/i18n\//, '/src/locales/')]];
  for (const [base, path] of candidates) {
    const file = normalize(join(base, path));
    if (!file.startsWith(base)) continue;
    try { if ((await stat(file)).isFile()) return file; } catch {}
  }
  return null;
};

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  if (pathname === '/__reload') {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
    res.write(': ok\n\n');
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }
  const file = await find(pathname === '/' ? '/explore.html' : decodeURIComponent(pathname));
  if (!file) return res.writeHead(404).end('not found');
  const body = await readFile(file);
  const type = types[extname(file)] ?? 'application/octet-stream';
  res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(type === 'text/html' ? body.toString().replace('</body>', `${reloadSnippet}</body>`) : body);
}).listen(port, () => console.log(`foodie prototype on http://localhost:${port}/`));
