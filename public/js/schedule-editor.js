const version = new URL(import.meta.url).search;
const { el } = await import(`./dom.js${version}`);
const {
  DURATIONS,
  WEEKDAYS,
  normaliseTime24,
  scheduleDrafts,
  addWeeklyClass,
  assignLessonColours,
  emptySlot,
  dayLabel,
} = await import(`./when.js${version}`);

function selectField(id, label, value, options) {
  const select = el('select', { id, className: 'fld' });
  for (const option of options) {
    const node = el('option', { value: option.value }, option.label);
    if (String(option.value) === String(value)) node.selected = true;
    select.append(node);
  }
  return [el('label', { className: 'lbl', htmlFor: id }, label), select];
}

function schedulePicker(getSlots, setSlots, lookEditor, savedState) {
  const drafts = scheduleDrafts(getSlots(), savedState);
  const box = el('div', { className: 'schedule-picker' });
  const mode = { value: drafts.mode() };
  const modeButtons = ['single', 'weekly'].map((value, index) =>
    el(
      'button',
      {
        className: 'mode-btn',
        type: 'button',
        onClick: () => {
          if (mode.value === value) return;
          mode.value = value;
          setSlots(drafts.switchTo(value, getSlots()));
          refresh();
        },
      },
      ['Terminy', 'Grafik tygodniowy'][index]
    )
  );
  const modes = el(
    'div',
    { className: 'schedule-mode', role: 'group', 'aria-label': 'Rodzaj terminów' },
    modeButtons
  );
  const style = el(
    'select',
    { className: 'fld', 'aria-label': 'Szablon tygodnia' },
    el('option', { value: 'agenda' }, 'Lista dni'),
    el('option', { value: 'table' }, 'Tabela na plakacie'),
    el('option', { value: 'calendar' }, 'Osobny grafik · kolorowa tabela')
  );
  style.value = lookEditor.getLook().scheduleStyle;
  const styleBox = el('label', { className: 'lbl schedule-style' }, 'Szablon tygodnia', style);
  style.addEventListener('change', () => {
    lookEditor.setLook({ scheduleStyle: style.value });
    refresh();
  });
  const days = el(
    'fieldset',
    { className: 'schedule-days' },
    el('legend', {}, 'Wybierz dni zajęć')
  );
  const dayInputs = WEEKDAYS.map((day) => {
    const input = el('input', {
      type: 'checkbox',
      onChange: (event) => {
        const slots = event.target.checked
          ? [...getSlots(), { day: day.value, time: '', minutes: '', weekly: true }]
          : getSlots().filter((slot) => slot.day !== day.value);
        slots.sort(
          (a, b) =>
            WEEKDAYS.findIndex((item) => item.value === a.day) -
            WEEKDAYS.findIndex((item) => item.value === b.day)
        );
        setSlots(slots);
      },
    });
    days.append(el('label', { className: 'check' }, input, day.label));
    return input;
  });
  const refresh = () => {
    modeButtons.forEach((button, index) => {
      const active = mode.value === ['single', 'weekly'][index];
      button.classList.toggle('on', active);
      button.setAttribute('aria-pressed', String(active));
    });
    styleBox.hidden = mode.value !== 'weekly';
    days.hidden = mode.value !== 'weekly';
    dayInputs.forEach((input, index) => {
      input.checked = getSlots().some((slot) => slot.day === WEEKDAYS[index].value);
    });
  };
  box.append(modes, days, styleBox);
  refresh();
  return {
    node: box,
    refresh,
    isWeekly: () => mode.value === 'weekly',
    getState: () => drafts.serialize(getSlots()),
  };
}

function revealSlot(container, index) {
  const card = container.querySelectorAll('.slot')[index];
  if (!card) return;
  card.classList.add('slot-new');
  card.querySelector('.slot-title').textContent += ' · Nowe zajęcia';
  const input = card.querySelector('input');
  input.focus({ preventScroll: true });
  input.scrollIntoView({ block: 'center', behavior: 'instant' });
  input.addEventListener('input', () => card.classList.remove('slot-new'), { once: true });
}

function slotCard(slot, index, { onUpdate, onRemove, canRemove, onAdd, compact }) {
  const dayId = `f-day-${index}`;
  const timeId = `f-time-${index}`;
  const minutesId = `f-min-${index}`;
  const card = el('div', { className: 'slot' });
  const [dayLabel, day] = selectField(dayId, 'Dzień', slot.day, [
    { value: '', label: 'Wybierz dzień' },
    ...WEEKDAYS.map((weekday) => ({ value: weekday.value, label: weekday.label })),
  ]);
  const [savedHour = '', savedMinute = ''] = normaliseTime24(slot.time).split(':');
  const options = (count) =>
    Array.from({ length: count }, (_, number) => {
      const value = String(number).padStart(2, '0');
      return { value, label: value };
    });
  const [hourLabel, hour] = selectField(timeId, 'Godzina · 24 h', savedHour, [
    { value: '', label: '—' },
    ...options(24),
  ]);
  const [minuteLabel, minute] = selectField(`${timeId}-minute`, 'Minuty', savedMinute, [
    { value: '', label: '—' },
    ...options(60),
  ]);
  const titleId = `f-slot-title-${index}`;
  const title = el('input', {
    id: titleId,
    className: 'fld',
    type: 'text',
    value: slot.title || '',
    maxLength: 80,
    placeholder: 'np. Reformer lub joga',
  });
  const isCustomDuration = Boolean(slot.minutes) && !DURATIONS.includes(Number(slot.minutes));
  const [minLabel, minutes] = selectField(
    minutesId,
    'Czas zajęć',
    isCustomDuration ? 'custom' : slot.minutes || '',
    [
      { value: '', label: 'Wybierz czas' },
      ...DURATIONS.map((item) => ({ value: String(item), label: `${item} min` })),
      { value: 'custom', label: 'Własny czas…' },
    ]
  );
  const customMinutes = el('input', {
    id: `${minutesId}-custom`,
    className: 'fld',
    type: 'number',
    min: 1,
    step: 1,
    inputMode: 'numeric',
    disabled: !isCustomDuration,
    value: isCustomDuration ? slot.minutes : '',
  });
  const customDuration = el(
    'div',
    { hidden: !isCustomDuration },
    el('label', { className: 'lbl', htmlFor: customMinutes.id }, 'Własny czas (min)'),
    customMinutes
  );
  const durationControl = el('div', {}, minutes, customDuration);
  const showPlaceholders = () => {
    for (const select of [day, hour, minute, minutes]) {
      select.classList.toggle('is-placeholder', select.value === '');
    }
  };
  for (const select of [day, hour, minute, minutes]) {
    select.addEventListener('wheel', () => select.blur(), { passive: true });
  }
  showPlaceholders();
  const sync = () => {
    showPlaceholders();
    onUpdate({
      ...slot,
      title: title.value.trim(),
      day: day.value,
      time: hour.value || minute.value ? `${hour.value}:${minute.value}` : '',
      minutes: minutes.value === 'custom' ? customMinutes.value : minutes.value,
    });
  };
  title.addEventListener('input', sync);
  hour.addEventListener('change', () => {
    if (hour.value && !minute.value) minute.value = '00';
    sync();
  });
  day.addEventListener('change', sync);
  minute.addEventListener('change', sync);
  minutes.addEventListener('change', () => {
    customDuration.hidden = minutes.value !== 'custom';
    customMinutes.disabled = customDuration.hidden;
    sync();
    if (!customDuration.hidden) customMinutes.focus();
  });
  customMinutes.addEventListener('input', sync);
  card.append(
    el(
      'div',
      { className: 'slot-header' },
      el('p', { className: 'slot-title' }, `Termin ${index + 1}`),
      canRemove
        ? el(
            'button',
            {
              className: 'slot-remove',
              type: 'button',
              'aria-label': `Usuń termin ${index + 1}`,
              onClick: onRemove,
            },
            'Usuń termin'
          )
        : null
    ),
    el('label', { className: 'lbl', htmlFor: titleId }, 'Nazwa zajęć (opcjonalnie)'),
    title,
    ...(slot.weekly
      ? []
      : compact && !slot.weekly
        ? [
            el(
              'div',
              { className: 'time-picker' },
              el('div', {}, dayLabel, day),
              el('div', {}, minLabel, durationControl)
            ),
          ]
        : [dayLabel, day]),
    el(
      'div',
      { className: 'time-picker' },
      el('div', {}, hourLabel, hour),
      el('div', {}, minuteLabel, minute)
    ),
    ...(compact && !slot.weekly ? [] : [minLabel, durationControl])
  );
  if (slot.weekly && slot.day && onAdd) {
    card.append(
      el(
        'button',
        { className: 'btn second', type: 'button', onClick: onAdd },
        'Dodaj zajęcia w tym dniu'
      )
    );
  }
  return card;
}

export function createScheduleEditor(
  slotsBox,
  getSlots,
  setSlots,
  lookEditor,
  onChange,
  { paged = false, savedState = '' } = {}
) {
  let activePage = 0;
  setSlots(scheduleDrafts(getSlots(), savedState).slots());
  const schedule = schedulePicker(
    getSlots,
    (next) => {
      setSlots(next);
      renderSlots();
      onChange();
    },
    lookEditor,
    savedState
  );
  const renderSlots = (focusIndex = null) => {
    const slots = getSlots();
    const pages = slotPages();
    if (Number.isInteger(focusIndex)) {
      activePage = pages.findIndex((indices) => indices.includes(focusIndex));
    }
    activePage = Math.max(0, Math.min(activePage, pages.length - 1));
    schedule.refresh();
    slotsBox.replaceChildren(
      ...slots.map((slot, index) =>
        slotCard(slot, index, {
          onUpdate: (next) => {
            const updated = getSlots().slice();
            updated[index] = next;
            setSlots(assignLessonColours(updated));
            schedule.refresh();
            activePage = slotPages().findIndex((indices) => indices.includes(index));
            updatePages();
            onChange();
          },
          onRemove: () => {
            let next = getSlots().filter((_, item) => item !== index);
            if (!next.length && !schedule.isWeekly()) next = [emptySlot()];
            setSlots(next);
            renderSlots();
            onChange();
          },
          onAdd: paged
            ? null
            : () => {
                const day = getSlots()[index].day;
                const addedIndex = getSlots().findLastIndex((slot) => slot.day === day) + 1;
                setSlots(addWeeklyClass(getSlots(), day));
                renderSlots(addedIndex);
                onChange();
              },
          canRemove: true,
          compact: paged,
        })
      ),
      el(
        'button',
        {
          className: 'btn third',
          type: 'button',
          onClick: () => {
            if (schedule.isWeekly()) {
              const day = getSlots()[slotPages()[activePage]?.[0]]?.day;
              if (!day) return;
              const addedIndex = getSlots().findLastIndex((slot) => slot.day === day) + 1;
              setSlots(addWeeklyClass(getSlots(), day));
              renderSlots(addedIndex);
              onChange();
              return;
            }
            const next = [...getSlots(), { ...emptySlot(), weekly: schedule.isWeekly() }];
            setSlots(next);
            renderSlots(next.length - 1);
            onChange();
          },
        },
        schedule.isWeekly() ? 'Dodaj zajęcia w tym dniu' : 'Dodaj kolejny termin'
      )
    );
    if (paged) {
      updatePages();
    }
    if (Number.isInteger(focusIndex)) revealSlot(slotsBox, focusIndex);
  };
  const picker = schedule.node;
  const pagerCount = el('span', { className: 'schedule-page-count', 'aria-live': 'polite' });
  const previous = el(
    'button',
    {
      className: 'btn second',
      type: 'button',
      'aria-label': 'Poprzedni termin',
      onClick: () => {
        activePage--;
        updatePages();
      },
    },
    '‹'
  );
  const next = el(
    'button',
    {
      className: 'btn second',
      type: 'button',
      'aria-label': 'Następny termin',
      onClick: () => {
        activePage++;
        updatePages();
      },
    },
    '›'
  );
  const pager = el('div', { className: 'schedule-pagination' }, previous, pagerCount, next);
  const pageDay = el('p', { className: 'schedule-page-day' });
  function slotPages() {
    const slots = getSlots();
    if (!schedule.isWeekly()) return slots.map((_, index) => [index]);
    return [...new Set(slots.map((slot) => slot.day))].map((day) =>
      slots.flatMap((slot, index) => (slot.day === day ? [index] : []))
    );
  }
  function updatePages() {
    if (!paged) return;
    const pages = slotPages();
    activePage = Math.max(0, Math.min(activePage, pages.length - 1));
    const visible = pages[activePage] || [];
    picker.hidden = false;
    slotsBox.hidden = false;
    pager.hidden = pages.length < 2;
    pageDay.hidden = !schedule.isWeekly() || !pages.length;
    pageDay.textContent = dayLabel(getSlots()[visible[0]]?.day || '');
    slotsBox.querySelectorAll('.slot').forEach((card, index) => {
      card.hidden = !visible.includes(index);
    });
    slotsBox.lastElementChild.hidden = schedule.isWeekly() && !pages.length;
    pagerCount.textContent = `${schedule.isWeekly() ? 'Dzień' : 'Termin'} ${activePage + 1} z ${pages.length}`;
    previous.setAttribute(
      'aria-label',
      schedule.isWeekly() ? 'Poprzedni dzień' : 'Poprzedni termin'
    );
    next.setAttribute('aria-label', schedule.isWeekly() ? 'Następny dzień' : 'Następny termin');
    previous.disabled = activePage === 0;
    next.disabled = activePage >= pages.length - 1;
  }
  if (paged) {
    schedule.node = el('div', {}, picker, pager, pageDay);
    schedule.showSlots = () => {
      updatePages();
    };
    slotsBox.addEventListener('creator-reveal', (event) => {
      const index = [...slotsBox.querySelectorAll('.slot')].indexOf(event.target.closest('.slot'));
      activePage = slotPages().findIndex((indices) => indices.includes(index));
      schedule.showSlots();
    });
    picker.addEventListener('creator-reveal', () => {
      updatePages();
    });
  }
  renderSlots();
  return schedule;
}
