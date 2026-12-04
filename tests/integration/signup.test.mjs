import test from 'node:test';
import assert from 'node:assert/strict';
import { answer, readLocalAnswer, takeBack } from '../../public/js/signup.js';
import {
  restFixture,
  studioDocument,
  eventDocument,
  localStorageFixture,
} from '../support/rest-fixture.mjs';

const initial = () => ({
  'studios/test-studio': studioDocument(),
  'studios/test-studio/announcements/event': eventDocument(),
});
const count = (store) =>
  Object.entries(store.snapshot()).filter(
    ([path, doc]) => path.includes('/signups/') && doc.fields.status.stringValue === 'yes'
  ).length;

test('failed atomic signup writes neither a name nor a counter; retry reuses the id', async (t) => {
  localStorageFixture(t);
  let fail = true;
  const { store } = restFixture(t, initial(), {
    before: (request) =>
      request.path === ':commit' && fail ? Response.json({}, { status: 503 }) : null,
  });
  await assert.rejects(answer('test-studio', 'event', 'yes', 'Test'));
  const pending = readLocalAnswer('test-studio', 'event');
  assert.equal(pending.pending, true);
  assert.equal(count(store), 0);
  fail = false;
  const confirmed = await answer('test-studio', 'event', 'yes', 'Test');
  assert.equal(confirmed.id, pending.id);
  assert.equal(count(store), 1);
  await answer('test-studio', 'event', 'yes', 'Test');
  assert.equal(count(store), 1);
});
test('lost commit response is reconciled without duplicating a signup', async (t) => {
  localStorageFixture(t);
  let lost = true;
  const { store } = restFixture(t, initial(), {
    after: (request) => {
      if (request.path === ':commit' && lost) {
        lost = false;
        throw new TypeError('Connection dropped');
      }
    },
  });
  await answer('test-studio', 'event', 'yes', 'Test');
  assert.equal(count(store), 1);
  assert.equal(readLocalAnswer('test-studio', 'event').pending, false);
});
test('repeated cancellation decrements once even when its response is lost', async (t) => {
  localStorageFixture(t);
  let lost = false;
  const { store } = restFixture(t, initial(), {
    after: (request) => {
      if (request.path === ':commit' && lost) {
        lost = false;
        throw new TypeError('Connection dropped');
      }
    },
  });
  await answer('test-studio', 'event', 'yes', 'Test');
  lost = true;
  await takeBack('test-studio', 'event');
  await takeBack('test-studio', 'event');
  assert.equal(count(store), 0);
  assert.equal(readLocalAnswer('test-studio', 'event'), null);
});
test('simultaneous participants keep both counter increments', async (t) => {
  const { commitSignup } = await import('../../public/js/rest.js');
  const { store } = restFixture(t, initial());
  await Promise.all([
    commitSignup('test-studio', 'event', { id: 'a', status: 'yes', name: 'A' }, true),
    commitSignup('test-studio', 'event', { id: 'b', status: 'yes', name: 'B' }, true),
  ]);
  assert.equal(count(store), 2);
});
test('blocked browser storage prevents an unrecoverable network signup', async (t) => {
  localStorageFixture(t);
  const { requests } = restFixture(t, initial());
  t.mock.method(globalThis.localStorage, 'setItem', () => {
    throw new Error('Blocked');
  });
  await assert.rejects(answer('test-studio', 'event', 'yes', 'Test'));
  assert.equal(requests.length, 0);
});
