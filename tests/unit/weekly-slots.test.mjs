import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseSlots,
  slotsToJson,
  composeWhenText,
  scheduleRows,
  normaliseTime24,
} from '../../public/js/when.js';
import { announcementData, standingData } from '../../public/js/studio.js';

test('weekly days and multiple hours survive saving and reopening', () => {
  const slots = [
    { day: 'poniedzialek', time: '09:00', minutes: '60', weekly: true },
    { day: 'poniedzialek', time: '18:00', minutes: '45', weekly: true },
    { day: 'piatek', time: '10:00', minutes: '60', weekly: true },
  ];
  const restored = parseSlots({ whenSlots: slotsToJson(slots) });
  assert.deepEqual(restored, slots);
  assert.equal(
    composeWhenText(restored),
    'Poniedziałek 09:00 · 60 min\nPoniedziałek 18:00 · 45 min\nPiątek 10:00 · 60 min'
  );
});

test('class names appear with their own day and hour', () => {
  const slots = [
    { day: 'poniedzialek', title: 'Reformer', time: '18:30', minutes: '60', weekly: true },
  ];
  assert.equal(composeWhenText(slots), 'Poniedziałek — Reformer 18:30 · 60 min');
  assert.deepEqual(scheduleRows({ whenSlots: slotsToJson(slots) }), [
    { heading: 'Poniedziałek — Reformer', detail: '18:30 · 60 min' },
  ]);
});

test('a full named schedule remains intact in both data models', () => {
  const slots = Array.from({ length: 14 }, () => ({
    day: 'poniedzialek',
    title: 'Zajęcia z instruktorką',
    time: '18:30',
    minutes: '60',
    weekly: true,
  }));
  const fields = { whenSlots: slotsToJson(slots), whenText: composeWhenText(slots) };
  const announcement = announcementData(fields);
  const standing = standingData(fields);
  assert.deepEqual(JSON.parse(announcement.whenSlots), slots);
  assert.deepEqual(JSON.parse(standing.whenSlots), slots);
  assert.equal(announcement.whenText, fields.whenText);
  assert.equal(standing.whenText, fields.whenText);
});

test('numeric-keyboard hours normalize to a 24-hour clock', () => {
  assert.equal(normaliseTime24('1830'), '18:30');
  assert.equal(normaliseTime24('930'), '09:30');
  assert.equal(normaliseTime24('9.30'), '09:30');
  assert.equal(normaliseTime24('9'), '09:00');
  assert.equal(normaliseTime24('00:00'), '00:00');
});

test('custom background survives both announcement and visiting-card normalization', () => {
  assert.equal(announcementData({ backgroundColour: '#123abc' }).backgroundColour, '#123abc');
  assert.equal(standingData({ backgroundColour: '#123abc' }).backgroundColour, '#123abc');
  assert.equal(announcementData({ backgroundColour: 'invalid' }).backgroundColour, '');
});

test('separate text styles survive saving, including disabled bold', () => {
  const fields = {
    headingColour: '#AA1122',
    inkColour: '#1122AA',
    headingBold: false,
    bodyBold: false,
  };
  const announcement = announcementData(fields);
  const standing = standingData(fields);
  assert.equal(announcement.headingColour, '#AA1122');
  assert.equal(announcement.headingBold, false);
  assert.equal(announcement.bodyBold, false);
  assert.equal(standing.headingColour, '#AA1122');
  assert.equal(standing.headingBold, false);
  assert.equal(standing.bodyBold, false);
});

test('switching schedule modes restores each draft including incomplete fields', async () => {
  const { scheduleDrafts } = await import('../../public/js/when.js');
  const single = [{ day: 'sobota', title: 'Joga', time: '', minutes: '45' }];
  const drafts = scheduleDrafts(single);
  assert.deepEqual(drafts.switchTo('weekly', single), []);
  const weekly = [{ day: 'wtorek', time: '18:00', weekly: true }];
  const restored = drafts.switchTo('single', weekly);
  assert.deepEqual(restored, single);
  restored.push({ day: 'niedziela', time: '12:00' });
  assert.deepEqual(drafts.switchTo('weekly', restored), weekly);
  assert.equal(drafts.switchTo('single', weekly).length, 2);
});

test('opening an existing week gives one blank single appointment', async () => {
  const { scheduleDrafts, emptySlot } = await import('../../public/js/when.js');
  const week = Array.from({ length: 7 }, () => ({ day: 'wtorek', time: '18:00', weekly: true }));
  assert.deepEqual(scheduleDrafts(week).switchTo('single', week), [emptySlot()]);
});

test('weekly plan groups repeated days and sorts their hours', async () => {
  const { weeklyDays } = await import('../../public/js/when.js');
  const slots = [
    { day: 'wtorek', time: '18:00', weekly: true },
    { day: 'poniedzialek', time: '12:00', weekly: true },
    { day: 'wtorek', time: '09:00', weekly: true },
  ];
  const days = weeklyDays({ whenSlots: JSON.stringify(slots) });
  assert.deepEqual(
    days.map((day) => day.label),
    ['Poniedziałek', 'Wtorek']
  );
  assert.deepEqual(
    days[1].slots.map((slot) => slot.time),
    ['09:00', '18:00']
  );
});

test('table cells preserve simultaneous classes and leave unselected days empty', async () => {
  const { weeklyTable } = await import('../../public/js/when.js');
  const table = weeklyTable({
    whenSlots: JSON.stringify([
      { day: 'wtorek', time: '18:00', title: 'A', weekly: true },
      { day: 'wtorek', time: '18:00', title: 'B', weekly: true },
      { day: 'poniedzialek', time: '09:00', title: 'C', weekly: true },
    ]),
  });
  assert.equal(table.days.length, 7);
  assert.deepEqual(
    table.rows.map((row) => row.time),
    ['09:00', '18:00']
  );
  assert.deepEqual(
    table.rows[1].cells[1].map((slot) => slot.title),
    ['A', 'B']
  );
  assert.deepEqual(table.rows[1].cells[6], []);
});

test('both models retain the weekly template and default invalid preferences', () => {
  for (const normalise of [announcementData, standingData]) {
    assert.equal(normalise({ scheduleStyle: 'table' }).scheduleStyle, 'table');
    assert.equal(normalise({ scheduleStyle: 'invalid' }).scheduleStyle, 'agenda');
  }
});

test('adding a class keeps the day and leaves its fields blank without changing other entries', async () => {
  const { addWeeklyClass, lessonColours } = await import('../../public/js/when.js');
  const slots = [
    { day: 'poniedzialek', time: '09:00', title: 'Reformer', weekly: true },
    { day: 'wtorek', time: '12:00', title: 'Joga', weekly: true },
  ];
  const result = addWeeklyClass(slots, 'poniedzialek');
  assert.deepEqual(result[1], { day: 'poniedzialek', time: '', minutes: '', weekly: true });
  assert.deepEqual(result[0], slots[0]);
  assert.deepEqual(result[2], slots[1]);
  assert.equal(slots.length, 2);
  assert.deepEqual(
    lessonColours({ title: 'Reformer', day: 'wtorek' }),
    lessonColours({ title: ' Reformer ', day: 'piatek' })
  );
});

test('standalone calendar preference survives both models', () => {
  assert.equal(announcementData({ scheduleStyle: 'calendar' }).scheduleStyle, 'calendar');
  assert.equal(standingData({ scheduleStyle: 'calendar' }).scheduleStyle, 'calendar');
});

test('class colours match normalized names and remain distinct beyond the first five names', async () => {
  const { assignLessonColours, lessonColours } = await import('../../public/js/when.js');
  const slots = assignLessonColours([
    { title: 'Joga', day: 'poniedzialek', time: '09:00', weekly: true },
    { title: ' joga ', day: 'wtorek', time: '10:00', weekly: true },
    ...Array.from({ length: 12 }, (_, index) => ({
      title: `Zajęcia ${index}`,
      day: 'sroda',
      time: '12:00',
      weekly: true,
    })),
  ]);
  assert.deepEqual(lessonColours(slots[0]), lessonColours(slots[1]));
  assert.equal(
    new Set([slots[0], ...slots.slice(2)].map((slot) => lessonColours(slot).fill)).size,
    13
  );
  const restored = assignLessonColours(parseSlots({ whenSlots: slotsToJson(slots) }));
  assert.deepEqual(restored.map(lessonColours), slots.map(lessonColours));
  const extended = assignLessonColours([{ title: 'Nowy rodzaj zajęć' }, ...restored]);
  assert.deepEqual(extended.slice(1).map(lessonColours), restored.map(lessonColours));
  assert.ok(!restored.some((slot) => lessonColours(slot).fill === lessonColours(extended[0]).fill));
});

test("renaming a class to an existing phrase adopts that phrase's colour", async () => {
  const { assignLessonColours } = await import('../../public/js/when.js');
  const slots = assignLessonColours([{ title: 'Joga' }, { title: 'Pilates' }]);
  const changed = assignLessonColours([{ ...slots[0], title: ' PILATES ' }, slots[1]]);
  assert.equal(changed[0].colourIndex, changed[1].colourIndex);
  const spaces = assignLessonColours([{ title: 'Joga  relaks' }, { title: 'joga relaks' }]);
  assert.equal(spaces[0].colourIndex, spaces[1].colourIndex);
});
