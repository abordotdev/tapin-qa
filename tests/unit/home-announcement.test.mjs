import test from 'node:test';
import assert from 'node:assert/strict';
import { homeAnnouncement } from '../../public/js/dates.js';

test('homeAnnouncement', async (t) => {
  await t.test('prefers the live board item', () => {
    const pick = homeAnnouncement(
      [
        {
          slug: 'old',
          title: 'Old',
          visibility: 'off',
          createdAt: '2026-09-01',
          signupsUntil: '2026-12-01',
        },
        {
          slug: 'live',
          title: 'Live',
          visibility: 'live',
          createdAt: '2026-09-02',
          signupsUntil: '2026-12-01',
        },
      ],
      '2026-09-10'
    );
    assert.equal(pick.slug, 'live');
  });

  await t.test('never fills the home slot with a draft or hidden announcement', () => {
    const pick = homeAnnouncement(
      [
        {
          slug: 'a',
          title: 'A',
          visibility: 'draft',
          createdAt: '2026-09-01',
          signupsUntil: '2026-12-01',
        },
        {
          slug: 'b',
          title: 'B',
          visibility: 'off',
          createdAt: '2026-09-08',
          signupsUntil: '2026-12-01',
        },
      ],
      '2026-09-10'
    );
    assert.equal(pick, null);
  });

  await t.test('returns null when there are no announcements', () => {
    assert.equal(homeAnnouncement([]), null);
  });

  await t.test('an expired live announcement leaves the home slot empty', () => {
    assert.equal(
      homeAnnouncement([{ visibility: 'live', signupsUntil: '2026-09-09' }], '2026-09-10'),
      null
    );
  });
});
