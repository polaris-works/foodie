import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRoute, formatRoute, routeFor } from '#router';

test('parseRoute reads each route', () => {
  assert.deepEqual(parseRoute(''), { view: 'explore', placeId: null });
  assert.deepEqual(parseRoute('#/settings'), { view: 'settings', placeId: null });
  assert.deepEqual(parseRoute('#/place/p1'), { view: 'explore', placeId: 'p1' });
  assert.deepEqual(parseRoute('#/nope'), { view: 'not-found', placeId: null });
});

test('parseRoute decodes a place id and sends a bad one to not-found', () => {
  assert.deepEqual(parseRoute('#/place/a%2Fb'), { view: 'explore', placeId: 'a/b' });
  assert.deepEqual(parseRoute('#/place/%E0'), { view: 'not-found', placeId: null });
  assert.deepEqual(parseRoute('#/place/'), { view: 'not-found', placeId: null });
  assert.deepEqual(parseRoute('#/settings/x'), { view: 'not-found', placeId: null });
});

test('formatRoute is the inverse of parseRoute', () => {
  for (const hash of ['#/explore', '#/roulette', '#/settings', '#/place/p1', '#/place/a%2Fb', '#/not-found']) assert.equal(formatRoute(parseRoute(hash)), hash);
});

test('routeFor falls back with replace for an off section or an unknown place', () => {
  assert.deepEqual(routeFor({ view: 'roulette', placeId: null }, { sections: ['explore', 'settings'], placeIds: [] }), { route: { view: 'explore', placeId: null }, replace: true });
  assert.deepEqual(routeFor({ view: 'explore', placeId: 'gone' }, { sections: ['explore'], placeIds: ['p1'] }), { route: { view: 'explore', placeId: null }, replace: true });
});

test('routeFor keeps a valid route and the not-found view', () => {
  const lists = { sections: ['explore', 'roulette', 'settings'], placeIds: ['p1'] };
  for (const route of [{ view: 'explore', placeId: 'p1' }, { view: 'settings', placeId: null }, { view: 'not-found', placeId: null }]) {
    assert.deepEqual(routeFor(route, lists), { route, replace: false });
  }
});
