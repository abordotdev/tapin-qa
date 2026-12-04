import test from 'node:test';
import assert from 'node:assert/strict';
import {
  saveStandingBoard,
  restoreStandingHistory,
  loadStandingHistory,
} from '../../public/js/studio.js';
import { restFixture, document, studioDocument } from '../support/rest-fixture.mjs';

test('long history remains complete and private and restores full styles', async (t) => {
  const old = {
    ownerUid: 'owner',
    name: 'Studio',
    standingText: 'x'.repeat(1000),
    standingWhenText: 'x'.repeat(4000),
    standingWhenSlots: JSON.stringify(
      Array.from({ length: 40 }, () => ({
        day: 'poniedzialek',
        time: '10:00',
        title: 'Class',
        weekly: true,
      }))
    ),
    standingInkColour: '#112233',
    standingPriceMode: 'text',
    standingCustomArt: 'data:image/png;base64,example',
    standingHeadingBold: false,
    standingTitleSize: 'large',
    standingBodySize: 'small',
    standingTitleItalic: true,
    standingBodyItalic: true,
    standingLinkUrl: 'https://example.test/map',
    standingLinkLabel: 'Location',
    standingOnBoard: false,
  };
  const { store } = restFixture(t, { 'studios/test-studio': document('studios/test-studio', old) });
  await saveStandingBoard(
    'test-studio',
    { title: 'New', body: 'New body', customArt: '' },
    {},
    'owner'
  );
  const history = JSON.parse(
    store.snapshot()['studios/test-studio/private/history'].fields.entries.stringValue
  );
  assert.equal(history[0].standingWhenText, old.standingWhenText);
  assert.equal(history[0].standingWhenSlots, old.standingWhenSlots);
  assert.equal(store.snapshot()['studios/test-studio'].fields.standingHistory, undefined);
  const restored = await restoreStandingHistory('test-studio', {}, 'owner');
  assert.equal(restored.standingInkColour, '#112233');
  assert.equal(restored.standingPriceMode, 'text');
  assert.equal(restored.standingCustomArt, old.standingCustomArt);
  assert.equal(restored.standingHeadingBold, false);
  for (const key of [
    'standingTitleSize',
    'standingBodySize',
    'standingTitleItalic',
    'standingBodyItalic',
    'standingLinkUrl',
    'standingLinkLabel',
  ]) {
    assert.equal(restored[key], old[key]);
  }
  assert.equal(store.snapshot()['studios/test-studio'].fields.standingOnBoard.booleanValue, false);
});
test('legacy public history moves to the private document without discarding entries', async (t) => {
  const studio = studioDocument();
  studio.fields.standingHistory = { stringValue: JSON.stringify([{ standingText: 'Previous' }]) };
  const { store } = restFixture(t, { 'studios/test-studio': studio });
  assert.equal(
    JSON.parse(await loadStandingHistory('test-studio', 'owner'))[0].standingText,
    'Previous'
  );
  assert.equal(store.snapshot()['studios/test-studio'].fields.standingHistory, undefined);
});
test('oversized schedule is rejected before any write instead of truncated', async (t) => {
  const { requests } = restFixture(t, { 'studios/test-studio': studioDocument() });
  await assert.rejects(
    saveStandingBoard(
      'test-studio',
      {
        whenSlots: JSON.stringify(Array.from({ length: 100 }, () => ({ title: 'x'.repeat(100) }))),
      },
      {},
      'owner'
    )
  );
  assert.equal(requests.filter((request) => request.method !== 'GET').length, 0);
});
