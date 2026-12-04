import test from 'node:test';
import assert from 'node:assert/strict';
import {
  loadCreatorDraft,
  saveCreatorDraft,
  clearCreatorDraft,
} from '../../public/js/creator-drafts.js';
import { restFixture, studioDocument } from '../support/rest-fixture.mjs';

test('drafts create, overwrite, restore and clear without touching published content', async (t) => {
  const { store } = restFixture(t, { 'studios/test-studio': studioDocument() });
  const before = structuredClone(store.snapshot()['studios/test-studio']);
  await saveCreatorDraft('test-studio', 'card-edit', { title: 'First' }, 1, 'owner');
  await saveCreatorDraft(
    'test-studio',
    'card-edit',
    { title: 'Latest', linkUrl: 'incomplete' },
    2,
    'owner'
  );
  assert.deepEqual(await loadCreatorDraft('test-studio', 'card-edit', 'owner'), {
    fields: { title: 'Latest', linkUrl: 'incomplete' },
    step: 2,
  });
  assert.deepEqual(store.snapshot()['studios/test-studio'], before);
  assert.equal(store.snapshot()['studios/test-studio/public/board'], undefined);
  await clearCreatorDraft('test-studio', 'card-edit', 'owner');
  assert.equal(await loadCreatorDraft('test-studio', 'card-edit', 'owner'), null);
});
