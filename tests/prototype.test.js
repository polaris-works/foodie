import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const dir = new URL('../prototype/', import.meta.url);
const pages = readdirSync(dir).filter((name) => name.endsWith('.html'))
  .map((name) => [name, readFileSync(new URL(name, dir), 'utf8')]);

test('each prototype page starts with a skip link to main (UX NAV-13)', () => {
  for (const [name, html] of pages) {
    const body = html.slice(html.indexOf('<body>') + 6).replace(/<!--[\s\S]*?-->/g, '').trimStart();
    assert.match(body, /^<a class="skip-link" href="#main">Skip to content<\/a>/, name);
    assert.match(html, /<main id="main"[\s>]/, name);
  }
});

test('the not-found page has plain words and a way to Explore (UX NAV-8, NAV-9)', () => {
  const html = readFileSync(new URL('not-found.html', dir), 'utf8');
  const body = html.slice(html.indexOf('<body>')).replace(/<!--[\s\S]*?-->/g, '');
  assert.match(body, />Page not found</);
  assert.match(body, /Check the address, or go to one of the sections\./);
  assert.match(body, /class="button primary"[^>]*>Go to Explore</);
  assert.doesNotMatch(body, /404|oops/i);
});

test('Explore shows the first-load toast once, with no action (UX PWA-3)', () => {
  const html = readFileSync(new URL('explore.html', dir), 'utf8');
  assert.match(html, /<div id="toast" class="toast" role="status" aria-live="polite">\s*<span id="toast-text" class="toast-text">Ready to work offline<\/span>/);
  assert.match(html, /<button id="toast-action"[^>]*hidden=""/);
});

test('Settings shows the offline status and the changes that wait to sync (UX PWA-4)', () => {
  const html = readFileSync(new URL('settings.html', dir), 'utf8');
  assert.match(html, /<p id="subtitle" class="app-header-subtitle offline-status">Offline · your places are on this device · 3 changes wait to sync<\/p>/);
  assert.match(html, /<div id="account-row" class="settings-row">/);
});
