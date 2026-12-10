import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const text = readFileSync(new URL('../../deploy/caddy/foodie.caddy', import.meta.url), 'utf8');
// The body of a site block: from its address line to the closing brace at column zero.
const site = (address) => {
  const start = text.indexOf(`\n${address} {`);
  assert.notEqual(start, -1, `no site block for ${address}`);
  return text.slice(start, text.indexOf('\n}', start));
};

test('foodie.caddy sends auth to bodega, v1 to foodie and the rest to pages', () => {
  const body = site('spinach.{$APPS_DOMAIN}');
  const order = [
    'handle /v1/auth/* {',
    'reverse_proxy {$BODEGA_API:bodega-api:8080}',
    'handle /v1/* {',
    'reverse_proxy {$FOODIE_API:foodie-api:8080}',
    'handle {',
    'import foodie_pages',
  ].map((needle) => body.indexOf(needle));
  assert.ok(order.every((at) => at !== -1), `missing a handle: ${order}`);
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
});

test('the legacy domain serves only the pages, with no /v1', () => {
  const body = site('spinach.{$LEGACY_APPS_DOMAIN}');
  assert.match(body, /import foodie_pages/);
  assert.doesNotMatch(body, /\/v1/);
});

test('the pages are the app snippet body for foodie on polaris-works', () => {
  assert.match(text, /rewrite \* \/foodie\{uri\}/);
  assert.match(text, /reverse_proxy https:\/\/polaris-works\.github\.io/);
});
