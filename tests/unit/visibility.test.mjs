import test from 'node:test';
import assert from 'node:assert/strict';
import { isOnBoard, isStandingVisible, todayISO, expiryMillis } from '../../public/js/dates.js';
import { standingAsAnnouncement, standingData } from '../../public/js/studio.js';

test('unchecked visiting card returns after the announcement expires', () => {
  const studio = { name: 'Studio', standingOnBoard: false };
  const entries = [{ visibility: 'live', signupsUntil: '2026-09-12' }];
  assert.equal(isStandingVisible(studio, entries, '2026-09-12'), false);
  assert.equal(isStandingVisible(studio, entries, '2026-09-13'), true);
  assert.equal(isOnBoard(entries[0], '2026-09-13'), false);
});
test('empty, hidden and draft announcement lists always show the visiting card', () => {
  const studio = { standingOnBoard: false };
  assert.equal(isStandingVisible(studio, []), true);
  assert.equal(isStandingVisible(studio, [{ visibility: 'draft' }, { visibility: 'off' }]), true);
});
test('checked visiting card stays alongside an announcement without expiry', () => {
  assert.equal(isStandingVisible({ standingOnBoard: true }, [{ visibility: 'live' }]), true);
  assert.equal(isOnBoard({ visibility: 'live', signupsUntil: '' }, '2099-12-31'), true);
});
test('expiry follows midnight in Poland including daylight saving', () => {
  assert.equal(todayISO(new Date('2026-09-12T21:59:59Z')), '2026-09-12');
  assert.equal(todayISO(new Date('2026-09-12T22:00:00Z')), '2026-09-13');
  assert.equal(todayISO(new Date('2026-01-12T23:00:00Z')), '2026-01-13');
});
test('visiting cards ignore legacy signup deadlines and fall back to the studio name', () => {
  assert.equal(standingData({ signupsUntil: '2020-01-01' }).signupsUntil, '');
  const card = standingAsAnnouncement({ name: 'Studio', standingSignupsUntil: '2020-01-01' });
  assert.equal(card.title, 'Studio');
  assert.equal(card.signupsUntil, '');
  assert.equal(card.signupsEnabled, false);
});

test('server expiry uses the same Polish midnight through both clock changes', () => {
  assert.equal(new Date(expiryMillis('2026-09-12')).toISOString(), '2026-09-12T22:00:00.000Z');
  assert.equal(new Date(expiryMillis('2026-03-29')).toISOString(), '2026-03-29T22:00:00.000Z');
  assert.equal(new Date(expiryMillis('2026-10-25')).toISOString(), '2026-10-25T23:00:00.000Z');
  assert.throws(() => expiryMillis('2026-02-30'));
});
