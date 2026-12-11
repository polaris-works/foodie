import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { LANGUAGES } from '#i18n';

// sw.js is a classic script: run it with a stub `self` and return its pure functions.
const source = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const { localizeManifest, SHELL } = vm.runInNewContext(`${source}\n;({ localizeManifest, SHELL })`, {
  self: { addEventListener: () => {} },
});

// An object of the vm realm has another Object.prototype: compare a plain copy.
const plain = (value) => JSON.parse(JSON.stringify(value));

const build = () => ({
  name: 'Food roulette - Spinach',
  short_name: 'Food roulette - Spinach',
  description: 'Plantilla',
  lang: 'es',
  id: './',
  icons: [{ src: 'icons/icon-192.png' }],
});

test('localizeManifest takes the language, the name and the description of the text', () => {
  const manifest = localizeManifest(build(), { lang: 'en', name: 'Template app', description: 'Template' });
  assert.equal(manifest.lang, 'en');
  assert.equal(manifest.name, 'Template app');
  assert.equal(manifest.description, 'Template');
});

test('localizeManifest keeps the short name and the other members', () => {
  const manifest = localizeManifest(build(), { lang: 'en', name: 'Template app', description: 'Template' });
  assert.equal(manifest.short_name, 'Food roulette - Spinach');
  assert.equal(manifest.id, './');
  assert.deepEqual(manifest.icons, build().icons);
});

test('localizeManifest with no text returns the manifest as it is', () => {
  assert.deepEqual(plain(localizeManifest(build(), null)), build());
});

test('localizeManifest ignores a member of the text that is not a non-empty string', () => {
  const manifest = localizeManifest(build(), { lang: 'en', name: '', description: 42, short_name: 'Other' });
  assert.equal(manifest.lang, 'en');
  assert.equal(manifest.name, build().name);
  assert.equal(manifest.description, build().description);
  assert.equal(manifest.short_name, 'Food roulette - Spinach');
});

test('localizeManifest does not change its input', () => {
  const input = build();
  localizeManifest(input, { lang: 'en', name: 'Template app', description: 'Template' });
  assert.deepEqual(input, build());
});

test('SHELL has the release notes of each language, so they show offline (VER-21)', () => {
  for (const lang of LANGUAGES) assert.ok(SHELL.includes(`./release-notes/${lang}.md`), lang);
});


// Runs `fill` of sw.js on three files with a stub network and cache. `status` maps a file to its
// HTTP status (0: no network); the cache starts with an old copy of each file.
const FILES = ['./index.html', './src/old.js', './src/app.js'];
const runFill = async (status) => {
  const stored = new Map(FILES.map((url) => [url, 'old']));
  const cache = {
    put: async (url, response) => void stored.set(url, response.body),
    delete: async (url) => void stored.delete(url),
  };
  const fill = vm.runInNewContext(`${source}\n;fill`, {
    self: { addEventListener: () => {} },
    caches: { open: async () => cache },
    Request: class {
      constructor(url) {
        this.url = url;
      }
    },
    fetch: async ({ url }) => {
      const code = status[url] ?? 200;
      if (code === 0) throw new TypeError('offline');
      return { ok: code < 300, status: code, body: 'new' };
    },
  });
  const result = await fill(FILES).then(() => 'ok', () => 'failed');
  return { result, stored: Object.fromEntries(stored) };
};

test('fill skips and drops a file that the deploy removed, so an old worker can update (SW-9)', async () => {
  const { result, stored } = await runFill({ './src/old.js': 404 });
  assert.equal(result, 'ok');
  assert.deepEqual(stored, { './index.html': 'new', './src/app.js': 'new' });
});

test('fill writes nothing when a file fails in another way, so the shell is never a mix (SW-3)', async () => {
  for (const code of [500, 0]) {
    const { result, stored } = await runFill({ './src/app.js': code });
    assert.equal(result, 'failed', String(code));
    assert.deepEqual(stored, { './index.html': 'old', './src/old.js': 'old', './src/app.js': 'old' });
  }
});
