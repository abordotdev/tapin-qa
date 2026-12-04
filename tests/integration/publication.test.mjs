import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createAnnouncement,
  setAnnouncementVisibility,
  deleteAnnouncement,
} from '../../public/js/studio.js';
import { restFixture, studioDocument, eventDocument, document } from '../support/rest-fixture.mjs';

test('failed replacement leaves the old announcement live', async (t) => {
  const { store } = restFixture(
    t,
    {
      'studios/test-studio': studioDocument(),
      'studios/test-studio/announcements/old': eventDocument('old'),
    },
    { before: (r) => (r.path === ':commit' ? Response.json({}, { status: 503 }) : null) }
  );
  await assert.rejects(
    createAnnouncement('test-studio', { title: 'New', visibility: 'live' }, 'owner', {
      replaceSlug: 'old',
    })
  );
  assert.equal(
    store.snapshot()['studios/test-studio/announcements/old'].fields.visibility.stringValue,
    'live'
  );
  assert.equal(Object.keys(store.snapshot()).length, 2);
});
test('replacement publishes the new item and hides the old one in one commit', async (t) => {
  const { store, requests } = restFixture(t, {
    'studios/test-studio': studioDocument(),
    'studios/test-studio/announcements/old': eventDocument('old'),
  });
  const created = await createAnnouncement(
    'test-studio',
    { title: 'New', visibility: 'live' },
    'owner',
    { replaceSlug: 'old' }
  );
  assert.equal(
    store.snapshot()['studios/test-studio/announcements/old'].fields.visibility.stringValue,
    'off'
  );
  assert.equal(
    store.snapshot()['studios/test-studio/announcements/' + created.slug].fields.visibility
      .stringValue,
    'live'
  );
  assert.equal(requests.filter((r) => r.path === ':commit').length, 1);
});
test('simultaneous publications permit at most one winner', async (t) => {
  const { store } = restFixture(t, { 'studios/test-studio': studioDocument() });
  const results = await Promise.allSettled([
    createAnnouncement('test-studio', { title: 'One', visibility: 'live' }, 'owner'),
    createAnnouncement('test-studio', { title: 'Two', visibility: 'live' }, 'owner'),
  ]);
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
  assert.equal(
    Object.entries(store.snapshot()).filter(
      ([path, doc]) =>
        path.includes('/announcements/') && doc.fields.visibility?.stringValue === 'live'
    ).length,
    1
  );
});
test('restoring a draft uses the same replacement transaction', async (t) => {
  const { store } = restFixture(t, {
    'studios/test-studio': studioDocument(),
    'studios/test-studio/announcements/old': eventDocument('old'),
    'studios/test-studio/announcements/new': eventDocument('new', { visibility: 'draft' }),
  });
  await setAnnouncementVisibility('test-studio', 'new', 'live', 'owner', { replaceSlug: 'old' });
  assert.equal(
    store.snapshot()['studios/test-studio/announcements/new'].fields.visibility.stringValue,
    'live'
  );
  assert.equal(
    store.snapshot()['studios/test-studio/announcements/old'].fields.visibility.stringValue,
    'off'
  );
});

test('deleting an announcement also removes its names and cancellation receipts', async (t) => {
  const root = 'studios/test-studio/announcements/event';
  const { store } = restFixture(t, {
    'studios/test-studio': studioDocument(),
    [root]: eventDocument(),
    [root + '/signups/a']: document(root + '/signups/a', { name: 'Test', status: 'yes' }),
    [root + '/receipts/a']: document(root + '/receipts/a', { active: true, status: 'yes' }),
  });
  await deleteAnnouncement('test-studio', 'event', 'owner');
  assert.deepEqual(Object.keys(store.snapshot()), ['studios/test-studio']);
});

test('publishing a deleted draft does not recreate it or hide the current announcement', async (t) => {
  const { store, requests } = restFixture(t, {
    'studios/test-studio': studioDocument(),
    'studios/test-studio/announcements/old': eventDocument('old'),
  });
  await assert.rejects(
    setAnnouncementVisibility('test-studio', 'deleted', 'live', 'owner', { replaceSlug: 'old' })
  );
  assert.equal(requests.filter((request) => request.path === ':commit').length, 0);
  assert.equal(
    store.snapshot()['studios/test-studio/announcements/old'].fields.visibility.stringValue,
    'live'
  );
  assert.equal(Object.keys(store.snapshot()).length, 2);
});
