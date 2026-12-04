import test from 'node:test';
import assert from 'node:assert/strict';
import {
  currentPeriods,
  nextView,
  nextStandingView,
  standingStatistics,
} from '../../public/js/statistics.js';
test('first visitor rolls over the day while retaining same-week visits', () => {
  const next = nextView(
    { views: 8, viewsDay: 5, viewsDayKey: '2026-09-11', viewsWeek: 8, viewsWeekKey: '2026-09-07' },
    '2026-09-12'
  );
  assert.equal(next.views, 9);
  assert.equal(next.viewsDay, 1);
  assert.equal(next.viewsWeek, 9);
});
test('opening owner statistics neither resets nor mutates recorded visits', () => {
  const source = { viewsDay: 5, viewsDayKey: '2026-09-11' };
  assert.equal(currentPeriods(source, '2026-09-12').viewsDay, 0);
  assert.equal(source.viewsDay, 5);
});

test('visiting-card metrics never inherit historical board visits', () => {
  const studio = {
    views: 42,
    standingViews: 3,
    standingViewsDay: 3,
    standingViewsDayKey: '2026-09-11',
  };
  const next = nextStandingView(studio, '2026-09-12');
  assert.equal(next.standingViews, 4);
  assert.equal(next.standingViewsDay, 1);
  assert.equal(next.views, undefined);
  assert.equal(studio.views, 42);
  assert.equal(standingStatistics({ views: 42 }).views, undefined);
});
