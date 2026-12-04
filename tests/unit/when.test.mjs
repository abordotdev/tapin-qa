import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  composeWhenText,
  completeSlots,
  parseSlots,
  slotsToJson,
  scheduleRows,
  weeklyDays,
} from '../../public/js/when.js';
import { formatPrice, priceAmount } from '../../public/js/price.js';
import { isCurrent, isOnBoard } from '../../public/js/dates.js';

describe('when slots', () => {
  it('preserves optional schedule fields without inventing missing values', () => {
    const slots = [
      { day: 'sobota', time: '', minutes: '', weekly: true },
      { day: '', time: '', minutes: '', title: 'Class' },
      { day: '', time: ':30', minutes: '' },
      { day: '', time: '', minutes: '45' },
    ];
    const stored = { whenSlots: slotsToJson([...slots, { day: '', time: '', minutes: '' }]) };
    assert.deepEqual(parseSlots(stored), slots);
    assert.equal(composeWhenText(slots), 'Sobota\nClass\n—:30\n45 min');
    assert.deepEqual(scheduleRows(stored), [
      { heading: 'Sobota', detail: '' },
      { heading: 'Class', detail: '' },
      { heading: '', detail: '—:30' },
      { heading: '', detail: '45 min' },
    ]);
    assert.deepEqual(
      weeklyDays({
        whenSlots: slotsToJson([
          { day: 'sobota', time: '09:00', weekly: true },
          { day: 'sobota', time: '', title: 'Without hour', weekly: true },
        ]),
      }),
      []
    );
  });
  it('composes two weekly slots into Polish lines', () => {
    const text = composeWhenText([
      { day: 'sobota', time: '11:00', minutes: '90' },
      { day: 'sroda', time: '18:00', minutes: '60' },
    ]);
    assert.equal(text, 'Sobota 11:00 · 90 min\nŚroda 18:00 · 60 min');
  });

  it('drops incomplete rows', () => {
    assert.deepEqual(
      completeSlots([
        { day: 'sobota', time: '' },
        { day: 'wtorek', time: '09:00', minutes: '45' },
      ]),
      [{ day: 'wtorek', time: '09:00', minutes: '45' }]
    );
  });

  it('round-trips through JSON', () => {
    const slots = [{ day: 'piatek', time: '17:30', minutes: '75' }];
    const parsed = JSON.parse(slotsToJson(slots));
    assert.equal(composeWhenText(parsed), 'Piątek 17:30 · 75 min');
  });

  it('falls back to one empty slot when nothing is stored', () => {
    const slots = parseSlots({});
    assert.equal(slots.length, 1);
    assert.deepEqual(slots[0], { day: '', time: '', minutes: '' });
    assert.equal(composeWhenText(slots), '');
  });
});

describe('price', () => {
  it('strips zł the owner typed anyway', () => {
    assert.equal(priceAmount('80 zł'), '80');
    assert.equal(formatPrice('80 zł'), '80 zł');
    assert.equal(formatPrice('80'), '80 zł');
    assert.equal(formatPrice(''), '');
  });
});

describe('board visibility', () => {
  it('hides drafts and taken-down announcements from the board', () => {
    const live = { signupsUntil: '2099-01-01', visibility: 'live' };
    const off = { signupsUntil: '2099-01-01', visibility: 'off' };
    const draft = { signupsUntil: '2099-01-01', visibility: 'draft' };
    assert.equal(isCurrent(off, '2026-09-09'), true);
    assert.equal(isOnBoard(live, '2026-09-09'), true);
    assert.equal(isOnBoard(off, '2026-09-09'), false);
    assert.equal(isOnBoard(draft, '2026-09-09'), false);
  });
});

describe('board capacity', () => {
  it('allows at most one live announcement', async () => {
    const { canPutOnBoard, MAX_ON_BOARD } = await import('../../public/js/dates.js');
    assert.equal(MAX_ON_BOARD, 1);
    const a = { signupsUntil: '2099-01-01', visibility: 'live', slug: 'a' };
    const b = { signupsUntil: '2099-01-01', visibility: 'live', slug: 'b' };
    const c = { signupsUntil: '2099-01-01', visibility: 'draft', slug: 'c' };
    assert.equal(canPutOnBoard([], null, '2026-09-09'), true);
    assert.equal(canPutOnBoard([a], null, '2026-09-09'), false);
    assert.equal(canPutOnBoard([a], a, '2026-09-09'), true);
    assert.equal(canPutOnBoard([a, b], a, '2026-09-09'), true);
    assert.equal(canPutOnBoard([a], c, '2026-09-09'), false);
  });
});
