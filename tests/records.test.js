import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RECORD_KINDS, SCHEMA_VERSION, toRecords, fromRecords, validRecord } from '#records';
import { normalizePlaces, cleanPlace } from '#places';

const HASH = 'a'.repeat(64);
const dish = (id, extra = {}) => ({ id, name: `Dish ${id}`, price: 350, star: false, rating: null, note: '', ...extra });
const place = (id, extra = {}) => ({
  id, name: `Place ${id}`, cuisine: 'other', area: '', tier: 2, location: null, favorite: false, rating: null,
  note: '', photo: null, dishes: [], created: '2026-11-09T12:00:00.000Z', ...extra,
});
const withoutDishes = ({ dishes, ...rest }) => rest;

test('the record kinds and the schema version', () => {
  assert.deepEqual(RECORD_KINDS, ['place', 'dish']);
  assert.equal(SCHEMA_VERSION, 1);
});

test('toRecords splits a place and its dishes', () => {
  const input = place('p1', { dishes: [dish('d1'), dish('d2')] });
  const copy = structuredClone(input);
  assert.deepEqual(toRecords(input), [
    { kind: 'place', key: 'p1', data: withoutDishes(input) },
    { kind: 'dish', key: 'p1/d1', data: { ...dish('d1'), placeId: 'p1' } },
    { kind: 'dish', key: 'p1/d2', data: { ...dish('d2'), placeId: 'p1' } },
  ]);
  assert.deepEqual(input, copy);
});

test('fromRecords joins them again', () => {
  const p1 = place('p1', { dishes: [dish('d2'), dish('d1')] });
  const p2 = place('p2');
  assert.deepEqual(fromRecords([...toRecords(p1), ...toRecords(p2)]), { version: 2, places: [p1, p2], cuisines: [] });
});

test('fromRecords drops a dish whose place is missing or deleted', () => {
  const records = [
    { kind: 'place', key: 'p1', data: withoutDishes(place('p1')), deleted: true },
    { kind: 'dish', key: 'p1/d1', data: { ...dish('d1'), placeId: 'p1' } },
    { kind: 'dish', key: 'nope/d2', data: { ...dish('d2'), placeId: 'nope' } },
    { kind: 'place', key: 'p2', data: withoutDishes(place('p2')) },
    { kind: 'dish', key: 'p2/d3', data: { ...dish('d3'), placeId: 'p2' }, deleted: true },
  ];
  assert.deepEqual(fromRecords(records), { version: 2, places: [place('p2')], cuisines: [] });
});

test('validRecord rejects a place with no name and reports the field', () => {
  assert.deepEqual(validRecord('place', withoutDishes(place('p1', { name: ' ' }))), {
    ok: false, fields: [{ field: 'name', error: 'required' }],
  });
  assert.deepEqual(validRecord('place', withoutDishes(place('p1', { name: ' A ' }))), {
    ok: true, data: withoutDishes(place('p1', { name: 'A' })),
  });
});

test('validRecord rejects a dish with no placeId', () => {
  assert.deepEqual(validRecord('dish', dish('d1')), { ok: false, fields: [{ field: 'placeId', error: 'required' }] });
  assert.deepEqual(validRecord('dish', { ...dish('d1', { price: -1 }), placeId: 'p1' }), {
    ok: false, fields: [{ field: 'price', error: 'invalid' }],
  });
  assert.deepEqual(validRecord('dish', { ...dish('d1'), placeId: 'p1' }), { ok: true, data: { ...dish('d1'), placeId: 'p1' } });
});

test('validRecord rejects an unknown kind and data that is not an object', () => {
  assert.deepEqual(validRecord('photo', {}), { ok: false, fields: [{ field: 'kind', error: 'invalid' }] });
  assert.deepEqual(validRecord('place', null), { ok: false, fields: [{ field: 'data', error: 'invalid' }] });
});

test('cleanPlace keeps a 64-hex photo and drops any other value', () => {
  assert.equal(cleanPlace(place('p1', { photo: HASH })).photo, HASH);
  for (const photo of [undefined, null, 'A'.repeat(64), 'a'.repeat(63), `${HASH}0`, 42]) {
    assert.equal(cleanPlace(place('p1', { photo })).photo, null, String(photo));
  }
});

test('a round trip through toRecords and fromRecords equals normalizePlaces', () => {
  const doc = {
    version: 1,
    places: [
      { ...place('a', { name: ' A ', tier: 9, photo: HASH, dishes: [dish('d1', { name: ' T ', more: 1 }), dish('d2')] }), more: 1 },
      place('b', { photo: 'bad' }),
    ],
  };
  assert.deepEqual(fromRecords(doc.places.flatMap(toRecords)), normalizePlaces(doc));
});

test('the same dish id in two places gives two records that join again', () => {
  const doc = { version: 1, places: [place('p1', { dishes: [dish('d1')] }), place('p2', { dishes: [dish('d1')] })] };
  const records = doc.places.flatMap(toRecords);
  assert.deepEqual(records.filter((r) => r.kind === 'dish').map((r) => r.key), ['p1/d1', 'p2/d1']);
  assert.deepEqual(fromRecords(records).places.map((p) => p.dishes.length), [1, 1]);
});
