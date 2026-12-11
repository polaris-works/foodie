import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPhotoId, photoKey, photoIds, PHOTO_LIMIT, PHOTO_SIDE } from '#photos';

const ID = 'a'.repeat(64);

test('isPhotoId accepts 64 lowercase hex only', () => {
  assert.equal(isPhotoId(ID), true);
  assert.equal(isPhotoId('0123456789abcdef'.repeat(4)), true);
  for (const bad of ['A'.repeat(64), 'a'.repeat(63), 'a'.repeat(65), 'g'.repeat(64), ` ${'a'.repeat(63)}`, '', null, undefined, 42]) {
    assert.equal(isPhotoId(bad), false, String(bad));
  }
});

test('photoKey is the path of a photo in the foodie API', () => {
  assert.equal(photoKey(ID), `/photos/${ID}`);
});

test('photoIds lists each photo that the doc names, of places and dishes, one time', () => {
  const other = 'b'.repeat(64);
  const dish = 'c'.repeat(64);
  const doc = {
    version: 1,
    places: [
      { photo: ID, dishes: [{ photo: dish }, { photo: null }] },
      { photo: null, dishes: [] },
      { photo: ID, dishes: [{ photo: ID }] },
      { photo: other, dishes: [{ photo: dish }] },
    ],
  };
  assert.deepEqual(photoIds(doc), [ID, dish, other]);
  assert.deepEqual(photoIds({ version: 1, places: [] }), []);
});

test('a photo is at most 300 KB and 1280 px on its longest side', () => {
  assert.equal(PHOTO_LIMIT, 307200);
  assert.equal(PHOTO_SIDE, 1280);
});
