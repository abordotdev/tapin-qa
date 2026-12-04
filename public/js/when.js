// Weekday / time / duration rows that become the "when" sentence on the
// poster, the board and WhatsApp. Stored as a JSON string so Firestore
// rules do not have to describe nested lists.

export const WEEKDAYS = [
  { value: 'poniedzialek', label: 'Poniedziałek' },
  { value: 'wtorek', label: 'Wtorek' },
  { value: 'sroda', label: 'Środa' },
  { value: 'czwartek', label: 'Czwartek' },
  { value: 'piatek', label: 'Piątek' },
  { value: 'sobota', label: 'Sobota' },
  { value: 'niedziela', label: 'Niedziela' },
];

export const DURATIONS = [30, 45, 55, 60, 75, 90, 120];

export function normaliseTime24(raw) {
  let value = String(raw || '')
    .trim()
    .replace('.', ':');
  if (/^\d{1,2}$/.test(value)) value = `${value}:00`;
  if (/^\d{3,4}$/.test(value)) value = `${value.slice(0, -2)}:${value.slice(-2)}`;
  if (/^\d{1,2}:\d{2}$/.test(value)) value = value.padStart(5, '0');
  return value;
}

export function emptySlot() {
  return { day: '', time: '', minutes: '' };
}

export function scheduleDrafts(initialSlots, savedState = '') {
  let current = initialSlots.some((slot) => slot.weekly) ? 'weekly' : 'single';
  const drafts = { single: [emptySlot()], weekly: [] };
  const copy = (slots) => slots.map((slot) => ({ ...slot }));
  drafts[current] = copy(initialSlots);
  try {
    const saved = JSON.parse(savedState);
    if (
      ['single', 'weekly'].includes(saved.mode) &&
      Array.isArray(saved.single) &&
      Array.isArray(saved.weekly)
    ) {
      current = saved.mode;
      drafts.single = copy(saved.single.length ? saved.single : [emptySlot()]);
      drafts.weekly = copy(saved.weekly);
    }
  } catch {
    /* Legacy content has no separate mode drafts. */
  }
  return {
    mode: () => current,
    slots: () => copy(drafts[current]),
    serialize(slots) {
      drafts[current] = copy(slots);
      return JSON.stringify({ mode: current, ...drafts });
    },
    switchTo(mode, slots) {
      drafts[current] = copy(slots);
      current = mode;
      return copy(drafts[mode]);
    },
  };
}

export function weeklyDays(announcement) {
  const slots = filledSlots(assignLessonColours(parseSlots(announcement)));
  // Partial entries use the list layout so none disappear from the poster.
  if (
    !slots.length ||
    completeSlots(slots).length !== slots.length ||
    !slots.every((slot) => slot.weekly)
  )
    return [];
  return WEEKDAYS.map((day) => ({
    label: day.label,
    slots: slots
      .filter((slot) => slot.day === day.value)
      .sort((a, b) => a.time.localeCompare(b.time)),
  })).filter((day) => day.slots.length);
}

export function weeklyTable(announcement) {
  const days = weeklyDays(announcement);
  const times = [...new Set(days.flatMap((day) => day.slots.map((slot) => slot.time)))].sort();
  return {
    days: WEEKDAYS.map((day) => day.label),
    rows: times.map((time) => ({
      time,
      cells: WEEKDAYS.map((day) =>
        (days.find((item) => item.label === day.label)?.slots || []).filter(
          (slot) => slot.time === time
        )
      ),
    })),
  };
}

export function addWeeklyClass(slots, day) {
  const next = slots.map((slot) => ({ ...slot }));
  const last = next.findLastIndex((slot) => slot.day === day);
  next.splice(last + 1, 0, { ...emptySlot(), day, weekly: true });
  return next;
}

export function lessonName(value) {
  return String(value || '')
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('pl');
}

export function assignLessonColours(slots) {
  const names = new Map();
  const used = new Set();
  for (const slot of slots) {
    const name = lessonName(slot.title);
    if (
      name &&
      slot.colourKey === name &&
      Number.isInteger(slot.colourIndex) &&
      slot.colourIndex >= 0 &&
      slot.colourIndex < 1000 &&
      !names.has(name) &&
      !used.has(slot.colourIndex)
    ) {
      names.set(name, slot.colourIndex);
      used.add(slot.colourIndex);
    }
  }
  return slots.map((slot) => {
    const name = lessonName(slot.title);
    if (!name) {
      const { colourKey, colourIndex, ...rest } = slot;
      return rest;
    }
    if (!names.has(name)) {
      let index = 0;
      while (used.has(index)) index++;
      names.set(name, index);
      used.add(index);
    }
    return { ...slot, colourKey: name, colourIndex: names.get(name) };
  });
}

export function lessonColours(slot) {
  const palettes = [
    { fill: '#E9E2F5', accent: '#8970AF', ink: '#352A48' },
    { fill: '#DDEEE9', accent: '#568F7D', ink: '#203F35' },
    { fill: '#F8E5DA', accent: '#B77A59', ink: '#523528' },
    { fill: '#E0EBF7', accent: '#6488B2', ink: '#293C55' },
    { fill: '#F4E0E9', accent: '#AC6F8B', ink: '#503143' },
  ];
  const key = lessonName(slot.title || slot.day);
  let hash = 0;
  for (const char of key) hash = (hash * 31 + char.codePointAt(0)) >>> 0;
  const index =
    Number.isInteger(slot.colourIndex) && slot.colourIndex >= 0
      ? slot.colourIndex
      : hash % palettes.length;
  if (index < palettes.length) return palettes[index];
  const hue = ((index - palettes.length) * 137.508 + 48) % 360;
  return { fill: `hsl(${hue} 55% 90%)`, accent: `hsl(${hue} 35% 47%)`, ink: '#293447' };
}

export function parseSlots(announcement) {
  const raw = announcement?.whenSlots;
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length) return parsed;
    } catch {
      // Old or broken JSON: fall through.
    }
  }
  // Keep the old free-text "when" until the owner picks a real slot.
  if (announcement?.whenText) return [emptySlot()];
  return [emptySlot()];
}

export function dayLabel(value) {
  return WEEKDAYS.find((day) => day.value === value)?.label ?? value;
}

export function completeSlots(slots) {
  return (slots ?? []).filter((slot) => slot.day && /^([01]\d|2[0-3]):[0-5]\d$/.test(slot.time));
}

function filledSlots(slots) {
  return (slots ?? []).filter((slot) =>
    [slot.day, slot.time, slot.minutes, slot.title].some((value) => String(value ?? '').trim())
  );
}

function timeLabel(time) {
  return String(time || '')
    .replace(/^:/, '—:')
    .replace(/:$/, ':—');
}

export function composeWhenText(slots) {
  return filledSlots(slots)
    .map((slot) => {
      const minutes = String(slot.minutes ?? '').trim();
      const duration = minutes ? `${minutes} min` : '';
      const title = String(slot.title || '').trim();
      const heading = [dayLabel(slot.day), title].filter(Boolean).join(' — ');
      const when = [heading, timeLabel(slot.time)].filter(Boolean).join(' ');
      return [when, duration].filter(Boolean).join(' · ');
    })
    .join('\n');
}

export function scheduleRows(announcement) {
  if (!announcement?.whenSlots) return [];
  try {
    const slots = JSON.parse(announcement.whenSlots);
    if (!Array.isArray(slots)) return [];
    return filledSlots(slots).map((slot) => ({
      heading: [dayLabel(slot.day), String(slot.title || '').trim()].filter(Boolean).join(' — '),
      detail: [timeLabel(slot.time), slot.minutes ? `${slot.minutes} min` : '']
        .filter(Boolean)
        .join(' · '),
    }));
  } catch {
    return [];
  }
}

export function slotsToJson(slots) {
  return JSON.stringify(filledSlots(slots));
}
