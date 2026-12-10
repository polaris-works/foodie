import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CUISINES, GROUPS, cuisineOf, cuisineName, cuisineSections, isCustomId, isOrphan, wheelIndex } from '#cuisines';
import { CATALOGS } from '#i18n';

const STYLE = { id: `c-${crypto.randomUUID()}`, name: 'Arepas', emoji: '🫓' };

test('the cuisines have unique ids, 45 entries and other last', () => {
  assert.equal(CUISINES.length, 45);
  assert.equal(new Set(CUISINES.map(({ id }) => id)).size, CUISINES.length);
  assert.equal(CUISINES.at(-1).id, 'other');
  assert.equal(CUISINES.at(-1).group, 'other');
  assert.deepEqual(CUISINES.slice(0, 3).map(({ id, emoji }) => `${id} ${emoji}`), ['spanish 🥘', 'tapas 🍤', 'mexican 🌮']);
});

test('the cuisines are ordered by group, in the order of GROUPS', () => {
  assert.deepEqual(GROUPS, ['origin', 'dish', 'diet', 'moment', 'other']);
  const order = CUISINES.map(({ group }) => GROUPS.indexOf(group));
  assert.ok(order.every((index) => index >= 0));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  assert.deepEqual([...new Set(CUISINES.map(({ group }) => group))], GROUPS);
});

test('cuisineOf returns a built-in, then a custom style, else other', () => {
  assert.deepEqual(cuisineOf('pizza'), { id: 'pizza', emoji: '🍕', group: 'dish' });
  assert.equal(cuisineOf(STYLE.id, [STYLE]), STYLE);
  assert.equal(cuisineOf(STYLE.id, []).id, 'other');
  assert.equal(cuisineOf(STYLE.id).id, 'other');
  assert.equal(cuisineOf('nope').id, 'other');
  assert.equal(cuisineOf(undefined).id, 'other');
});

test('isCustomId accepts only c- and a uuid', () => {
  assert.equal(isCustomId(`c-${crypto.randomUUID()}`), true);
  assert.equal(isCustomId('pizza'), false);
  assert.equal(isCustomId('c-x'), false);
  assert.equal(isCustomId(null), false);
});

test('cuisineName gives the name of a style and the catalog text of a built-in', () => {
  const t = (key) => `t:${key}`;
  assert.equal(cuisineName(STYLE, t), 'Arepas');
  assert.equal(cuisineName(cuisineOf('pizza'), t), 't:cuisine.pizza');
});

test('wheelIndex is 1..4 and stable for the same id', () => {
  assert.equal(wheelIndex('spanish'), 1);
  assert.equal(wheelIndex('tapas'), 2);
  const index = wheelIndex(STYLE.id, [STYLE]);
  assert.ok(index >= 1 && index <= 4);
  assert.equal(wheelIndex(STYLE.id, [{ ...STYLE }]), index);
  assert.equal(wheelIndex(STYLE.id, []), wheelIndex('other'));
  for (const { id } of CUISINES) assert.ok([1, 2, 3, 4].includes(wheelIndex(id)), id);
});

test('each cuisine has its text in both catalogs', () => {
  for (const lang of ['es', 'en']) {
    for (const { id } of CUISINES) assert.equal(typeof CATALOGS[lang][`cuisine.${id}`], 'string', `${lang} ${id}`);
  }
});

test('cuisineSections lists My styles first, then the groups, and other alone last', () => {
  const style = { id: `c-${crypto.randomUUID()}`, name: 'Brunch', emoji: '🥞' };
  const sections = cuisineSections([style]);
  assert.deepEqual(sections.map(({ group }) => group), ['mine', 'origin', 'dish', 'diet', 'moment', 'other']);
  assert.deepEqual(sections[0].items, [style]);
  assert.deepEqual(sections.at(-1).items.map(({ id }) => id), ['other']);
  assert.deepEqual(sections.slice(1).flatMap(({ items }) => items), CUISINES);
  assert.deepEqual(cuisineSections([]).map(({ group }) => group), ['origin', 'dish', 'diet', 'moment', 'other']);
});

test('isOrphan is true only for an id that no cuisine or style resolves', () => {
  const style = { id: `c-${crypto.randomUUID()}`, name: 'Brunch', emoji: '🥞' };
  const orphan = `c-${crypto.randomUUID()}`;
  assert.equal(isOrphan(orphan, [style]), true);
  assert.equal(isOrphan(style.id, [style]), false);
  assert.equal(isOrphan('pizza', []), false);
  assert.equal(isOrphan('other', []), false);
});
