import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { signupsSoon, signupsSoonLabel, weekStripLines } from '../../public/js/week.js';
import { sortOnBoard } from '../../public/js/dates.js';

describe('signups soon', () => {
  it('flags today and tomorrow only', () => {
    const today = '2026-09-09';
    assert.equal(signupsSoon({ signupsUntil: '2026-09-09' }, today), true);
    assert.equal(signupsSoon({ signupsUntil: '2026-09-10' }, today), true);
    assert.equal(signupsSoon({ signupsUntil: '2026-09-11' }, today), false);
    assert.equal(signupsSoon({ signupsUntil: '2026-09-09', signupsEnabled: false }, today), true);
  });

  it('labels today vs tomorrow', () => {
    const today = '2026-09-09';
    assert.match(signupsSoonLabel({ signupsUntil: '2026-09-09' }, today), /dziś/i);
    assert.match(signupsSoonLabel({ signupsUntil: '2026-09-10' }, today), /jutro/i);
    assert.equal(signupsSoonLabel({ signupsUntil: '2026-09-11' }, today), '');
  });
});

describe('week strip', () => {
  it('builds short lines from standing and announcements', () => {
    const lines = weekStripLines({ title: 'Co u nas teraz', whenText: 'Sobota 10:00 · 60 min' }, [
      { title: 'Warsztat', whenText: 'Niedziela 11:00 · 90 min\ndrugi wiersz' },
    ]);
    assert.deepEqual(lines, [
      'Sobota 10:00 · 60 min — Co u nas teraz',
      'Niedziela 11:00 · 90 min — Warsztat',
    ]);
  });
});

describe('sort on board', () => {
  it('orders by sortOrder descending then createdAt', () => {
    const today = '2026-09-09';
    const sorted = sortOnBoard(
      [
        { slug: 'a', sortOrder: 1, createdAt: '2026-01-01', signupsUntil: '2026-09-20' },
        { slug: 'b', sortOrder: 3, createdAt: '2026-01-02', signupsUntil: '2026-09-20' },
        { slug: 'c', sortOrder: 3, createdAt: '2026-01-03', signupsUntil: '2026-09-20' },
        { slug: 'draft', visibility: 'draft', sortOrder: 9, signupsUntil: '2026-09-20' },
      ],
      today
    );
    assert.deepEqual(
      sorted.map((entry) => entry.slug),
      ['c', 'b', 'a']
    );
  });
});
