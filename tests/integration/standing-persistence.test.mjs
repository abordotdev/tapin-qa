import test from 'node:test';
import assert from 'node:assert/strict';
import { restFixture, studioDocument } from '../support/rest-fixture.mjs';
import { saveStandingBoard, saveStudioName } from '../../public/js/studio.js';

test('saving and later profile updates retain long schedules and independent styles', async (t) => {
  const { store } = restFixture(t, { 'studios/test-studio': studioDocument() });
  const whenSlots = JSON.stringify(
    Array.from({ length: 18 }, (_, i) => ({
      day: 'poniedzialek',
      time: '10:00',
      minutes: 60,
      title: 'Class ' + i,
      weekly: true,
    }))
  );
  const whenText = 'Monday 10:00 Pilates\n'.repeat(30);
  const saved = await saveStandingBoard(
    'test-studio',
    {
      title: 'Schedule',
      body: 'Description',
      whenText,
      whenSlots,
      layout: 'plants',
      backgroundColour: '#e8e9ec',
      headingColour: '#335566',
      headingBold: false,
      bodyBold: false,
      scheduleStyle: 'calendar',
    },
    {},
    'owner-token'
  );
  assert.equal(saved.standingWhenSlots, whenSlots);
  assert.equal(saved.standingWhenText, whenText.trim());
  assert.equal(saved.standingBackgroundColour, '#e8e9ec');
  assert.equal(saved.standingHeadingColour, '#335566');
  assert.equal(saved.standingHeadingBold, false);
  assert.equal(saved.standingBodyBold, false);
  assert.equal(saved.standingScheduleStyle, 'calendar');
  await saveStudioName('test-studio', 'Renamed studio', {}, 'owner-token');
  const document = store.snapshot()['studios/test-studio'];
  assert.equal(document.fields.standingWhenSlots.stringValue, whenSlots);
  assert.equal(document.fields.standingHeadingBold.booleanValue, false);
  assert.equal(document.fields.standingScheduleStyle.stringValue, 'calendar');
});
