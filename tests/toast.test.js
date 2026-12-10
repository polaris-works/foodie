import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MESSAGE_MS, toastTimeout } from '#toast';

test('toastTimeout hides a message with no action after 3 seconds', () => {
  assert.equal(MESSAGE_MS, 3000);
  assert.equal(toastTimeout(), MESSAGE_MS);
  assert.equal(toastTimeout({ undo: null, action: null }), MESSAGE_MS);
});

test('toastTimeout gives a toast with Undo or an action no timer', () => {
  assert.equal(toastTimeout({ undo: { places: [] } }), null);
  assert.equal(toastTimeout({ action: { label: 'Update', run: () => {} } }), null);
});
