import test from 'node:test';
import assert from 'node:assert/strict';
import {
  listAnnouncements,
  listSignups,
  listPublicAnnouncements,
  recordView,
  updateFields,
  getStudioBySlug,
  getAnnouncement,
} from '../../public/js/rest.js';
import { restFixture, document, studioDocument, eventDocument } from '../support/rest-fixture.mjs';

test('all pages of announcements and signups are retained', async (t) => {
  const data = { 'studios/test-studio': studioDocument() };
  for (let i = 0; i < 205; i++)
    data['studios/test-studio/announcements/event-' + i] = eventDocument('event-' + i);
  for (let i = 0; i < 305; i++)
    data['studios/test-studio/announcements/event/signups/' + i] = document(
      'studios/test-studio/announcements/event/signups/' + i,
      { name: 'Test', status: 'yes', createdAt: '2026-09-12' }
    );
  restFixture(t, data);
  assert.equal((await listAnnouncements('test-studio', 'owner')).length, 205);
  assert.equal((await listSignups('test-studio', 'event', 'owner')).length, 305);
});
test('public query requests only live announcements', async (t) => {
  const { requests } = restFixture(t, {
    'studios/test-studio/publicIndex/live': document('studios/test-studio/publicIndex/live', {
      visibility: 'live',
    }),
    'studios/test-studio/publicAnnouncements/live': document(
      'studios/test-studio/publicAnnouncements/live',
      { visibility: 'live' }
    ),
    'studios/test-studio/publicAnnouncements/draft': document(
      'studios/test-studio/publicAnnouncements/draft',
      { visibility: 'draft' }
    ),
  });
  assert.deepEqual(
    (await listPublicAnnouncements('test-studio')).map((x) => x.slug),
    ['live']
  );
  assert.equal(requests[0].body.structuredQuery.where.fieldFilter.value.stringValue, 'live');
});
test('concurrent views retry a stale document version and keep both visits', async (t) => {
  const { store } = restFixture(t, { 'studios/test-studio': studioDocument() });
  await Promise.all([recordView('studios/test-studio'), recordView('studios/test-studio')]);
  const studio = await getStudioBySlug('test-studio', 'owner');
  assert.equal(studio.views, 2);
  assert.equal(studio.viewsDay, 2);
  assert.equal(
    Object.keys(store.snapshot()).filter((path) => path.includes('/viewEvents/')).length,
    2
  );
});

test('saving a deleted document reports a failure', async (t) => {
  restFixture(t, {});
  await assert.rejects(updateFields('studios/deleted', { name: 'Changed' }, 'owner'));
});

test('board and visiting-card views update independently even when recorded together', async (t) => {
  const { store } = restFixture(t, { 'studios/test-studio': studioDocument() });
  await Promise.all([
    recordView('studios/test-studio'),
    recordView('studios/test-studio', { standing: true }),
  ]);
  const studio = await getStudioBySlug('test-studio', 'owner');
  assert.equal(studio.views, 1);
  assert.equal(studio.standingViews, 1);
  assert.equal(studio.standingViewsDay, 1);
  assert.equal(store.snapshot()['studios/test-studio'].fields.views, undefined);
});

test('public reads use projections while metrics stay with the visited studio', async (t) => {
  const { requests } = restFixture(t, {
    'studios/test-studio': studioDocument(),
    'studios/another': document('studios/another', { ownerUid: 'another', name: 'Other' }),
    'studios/test-studio/public/board': document('studios/test-studio/public/board', {
      name: 'Studio',
    }),
    'studios/test-studio/publicAnnouncements/event': document(
      'studios/test-studio/publicAnnouncements/event',
      { title: 'Published' }
    ),
  });
  await recordView('studios/test-studio');
  await recordView('studios/test-studio');
  assert.equal((await getStudioBySlug('test-studio', 'owner')).views, 2);
  assert.equal((await getStudioBySlug('another', 'another')).views, 0);
  const start = requests.length;
  assert.deepEqual(Object.keys(await getStudioBySlug('test-studio')).sort(), [
    'name',
    'slug',
    'updateTime',
  ]);
  assert.equal((await getAnnouncement('test-studio', 'event')).title, 'Published');
  assert.ok(requests.slice(start).every((request) => request.path.includes('/public')));
});

test('a lost view response retries one private event without reading its statistics', async (t) => {
  let lost = true;
  const { store, requests } = restFixture(
    t,
    { 'studios/test-studio': studioDocument() },
    {
      after: (request) => {
        if (request.path === ':commit' && lost) {
          lost = false;
          throw new TypeError('Lost');
        }
      },
    }
  );
  await recordView('studios/test-studio');
  assert.equal(
    Object.keys(store.snapshot()).filter((path) => path.includes('/viewEvents/')).length,
    1
  );
  assert.ok(requests.every((request) => request.method === 'POST' && request.path === ':commit'));
});
