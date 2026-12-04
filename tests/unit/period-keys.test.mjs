import test from 'node:test';
import assert from 'node:assert/strict';
import { monthKeyISO, weekStartISO, yearKeyISO } from '../../public/js/dates.js';

test('period keys', async (t) => {
  await t.test('weekStartISO maps Wednesday to Monday', () => {
    assert.equal(weekStartISO('2026-09-10'), '2026-09-07');
  });
  await t.test('monthKeyISO', () => {
    assert.equal(monthKeyISO('2026-09-10'), '2026-09');
  });
  await t.test('yearKeyISO', () => {
    assert.equal(yearKeyISO('2026-09-10'), '2026');
  });
});
