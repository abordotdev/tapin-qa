import test from 'node:test';
import assert from 'node:assert/strict';
import { withViewEvents, studioWithViewEvents } from '../../public/js/private-metrics.js';
import { publicProjection } from '../../public/js/public-data.js';

test('private event totals preserve legacy history and use Polish calendar boundaries', () => {
  const legacy = {
    views: 100,
    viewsDay: 8,
    viewsDayKey: '2026-09-15',
    viewsWeek: 20,
    viewsWeekKey: '2026-09-14',
    viewsMonth: 50,
    viewsMonthKey: '2026-09',
    viewsYear: 90,
    viewsYearKey: '2026',
  };
  const events = [
    { target: 'board', recordedAt: '2026-09-15T21:59:59Z' },
    { target: 'board', recordedAt: '2026-09-15T22:00:00Z' },
    { target: 'standing', recordedAt: '2026-09-15T22:00:00Z' },
    { target: 'announcement:event', recordedAt: '2026-09-15T22:00:00Z' },
  ];
  const result = withViewEvents(legacy, events, 'board', '2026-09-16');
  assert.equal(result.views, 102);
  assert.equal(result.viewsDay, 1);
  assert.equal(result.viewsWeek, 22);
  assert.equal(result.viewsMonth, 52);
  assert.equal(result.viewsYear, 92);
  assert.equal(legacy.views, 100);
});

test('visiting card and board statistics remain independent', () => {
  const result = studioWithViewEvents({ views: 10, standingViews: 3 }, [
    { target: 'standing', recordedAt: '2026-09-16T12:00:00Z' },
    { target: 'board', recordedAt: '2026-09-16T12:00:00Z' },
  ]);
  assert.equal(result.views, 11);
  assert.equal(result.standingViews, 4);
});

test('future private fields cannot accidentally become public', () => {
  const data = {
    name: 'Studio',
    ownerUid: 'owner',
    views: 40,
    goingCount: 10,
    standingHistory: 'private',
    email: 'private@example.test',
    futurePrivateField: 'private',
  };
  assert.deepEqual(publicProjection('studios/studio', data).data, { name: 'Studio' });
  assert.equal(
    publicProjection('studios/studio/announcements/draft', { ...data, visibility: 'draft' }).data,
    null
  );
  assert.deepEqual(
    publicProjection('studios/studio/announcements/event', {
      ...data,
      title: 'Public',
      visibility: 'live',
    }).data,
    { title: 'Public', visibility: 'live' }
  );
});
