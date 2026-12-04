import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { dateSuffixForSlug } from '../../public/js/dates.js';

describe('dateSuffixForSlug', () => {
  it('turns ISO date into day-month for slugs', () => {
    assert.equal(dateSuffixForSlug('2026-09-10'), '10-09');
    assert.equal(dateSuffixForSlug('2026-01-05'), '05-01');
  });
});
