import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeValue } from '../../public/js/rest.js';

test('encodeValue keeps logoScale floats as doubles', () => {
  assert.deepEqual(encodeValue(1.25), { doubleValue: 1.25 });
  assert.deepEqual(encodeValue(1), { integerValue: '1' });
  assert.deepEqual(encodeValue(0), { integerValue: '0' });
});

test('invalid numbers cannot reach a Firestore payload', () => {
  assert.throws(() => encodeValue(NaN));
  assert.throws(() => encodeValue(Infinity));
});
