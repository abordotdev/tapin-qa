const version = new URL(import.meta.url).search;
const { closePearlSelect } = await import(`./pearl-selects.js${version}`);

const enhanced = new WeakMap();
let open = null;
const iso = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const parse = (value) => {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const label = (value) =>
  value
    ? parse(value).toLocaleDateString('pl-PL', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      })
    : 'Wybierz datę';

export function closePearlCalendar(focus = false) {
  if (!open) return;
  const previous = open;
  open = null;
  previous.popup.remove();
  previous.trigger.setAttribute('aria-expanded', 'false');
  if (focus && previous.trigger.isConnected) previous.trigger.focus({ preventScroll: true });
}

function showCalendar(input, trigger) {
  if (input.disabled) return;
  if (open?.trigger === trigger) {
    closePearlCalendar(true);
    return;
  }
  closePearlCalendar();
  closePearlSelect();
  const popup = document.createElement('section');
  popup.className = 'pearl-calendar';
  popup.setAttribute('role', 'dialog');
  popup.setAttribute('aria-label', 'Wybierz datę');
  const chosen = input.value || iso(new Date());
  let cursor = parse(
    input.min && chosen < input.min
      ? input.min
      : input.max && chosen > input.max
        ? input.max
        : chosen
  );
  let month = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  function button(text, action, className = '') {
    const node = document.createElement('button');
    node.type = 'button';
    node.className = className;
    node.textContent = text;
    node.onclick = action;
    return node;
  }
  function choose(value) {
    input.value = value;
    enhanced.get(input)();
    closePearlCalendar(true);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function allowed(value) {
    return (!input.min || value >= input.min) && (!input.max || value <= input.max);
  }
  function render(focusDay = false) {
    popup.replaceChildren();
    const header = document.createElement('div');
    header.className = 'calendar-heading';
    const previous = button('‹', () => {
      month = new Date(month.getFullYear(), month.getMonth() - 1, 1);
      render();
      popup.querySelector('.calendar-heading button')?.focus({ preventScroll: true });
    });
    previous.setAttribute('aria-label', 'Poprzedni miesiąc');
    const next = button('›', () => {
      month = new Date(month.getFullYear(), month.getMonth() + 1, 1);
      render();
      popup.querySelector('.calendar-heading button:last-child')?.focus({ preventScroll: true });
    });
    next.setAttribute('aria-label', 'Następny miesiąc');
    const title = document.createElement('strong');
    title.textContent = month.toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' });
    title.setAttribute('aria-live', 'polite');
    header.append(previous, title, next);
    popup.append(header);
    const weekdays = document.createElement('div');
    weekdays.className = 'calendar-weekdays';
    for (const day of ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd']) {
      const node = document.createElement('span');
      node.textContent = day;
      weekdays.append(node);
    }
    popup.append(weekdays);
    const grid = document.createElement('div');
    grid.className = 'calendar-days';
    const offset = (month.getDay() + 6) % 7;
    const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    for (let index = 0; index < offset; index++) grid.append(document.createElement('span'));
    for (let day = 1; day <= count; day++) {
      const date = new Date(month.getFullYear(), month.getMonth(), day),
        value = iso(date);
      const cell = button(String(day), () => choose(value), 'calendar-day');
      cell.dataset.date = value;
      cell.disabled = !allowed(value);
      cell.setAttribute(
        'aria-label',
        date.toLocaleDateString('pl-PL', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      );
      cell.setAttribute('aria-pressed', String(input.value === value));
      if (value === iso(new Date())) cell.setAttribute('aria-current', 'date');
      cell.tabIndex = value === iso(cursor) ? 0 : -1;
      cell.addEventListener('keydown', (event) => {
        const moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
        if (event.key in moves)
          cursor = new Date(date.getFullYear(), date.getMonth(), date.getDate() + moves[event.key]);
        else if (event.key === 'Home')
          cursor = new Date(
            date.getFullYear(),
            date.getMonth(),
            date.getDate() - ((date.getDay() + 6) % 7)
          );
        else if (event.key === 'End')
          cursor = new Date(
            date.getFullYear(),
            date.getMonth(),
            date.getDate() + 6 - ((date.getDay() + 6) % 7)
          );
        else if (event.key === 'PageUp' || event.key === 'PageDown') {
          const step = event.key === 'PageUp' ? -1 : 1;
          cursor = new Date(
            date.getFullYear(),
            date.getMonth() + step,
            Math.min(
              date.getDate(),
              new Date(date.getFullYear(), date.getMonth() + step + 1, 0).getDate()
            )
          );
        } else return;
        event.preventDefault();
        if (input.min && iso(cursor) < input.min) cursor = parse(input.min);
        if (input.max && iso(cursor) > input.max) cursor = parse(input.max);
        month = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
        render(true);
      });
      grid.append(cell);
    }
    popup.append(grid);
    const footer = document.createElement('div');
    footer.className = 'calendar-actions';
    const today = button('Dzisiaj', () => choose(iso(new Date())));
    today.disabled = !allowed(iso(new Date()));
    footer.append(
      button('Wyczyść', () => choose('')),
      today,
      button('Zamknij', () => closePearlCalendar(true))
    );
    popup.append(footer);
    const focusTarget =
      grid.querySelector(`[data-date="${iso(cursor)}"]:not(:disabled)`) ||
      grid.querySelector('button:not(:disabled)');
    if (focusTarget) focusTarget.tabIndex = 0;
    if (focusDay) focusTarget?.focus({ preventScroll: true });
    position();
  }
  function position() {
    const rect = trigger.getBoundingClientRect(),
      width = Math.min(330, window.innerWidth - 24);
    popup.style.width = `${width}px`;
    popup.style.left = `${Math.max(12, Math.min(rect.left, window.innerWidth - width - 12))}px`;
    const height = Math.min(popup.scrollHeight, window.innerHeight - 24);
    popup.style.top = `${Math.max(12, Math.min(rect.bottom + 7, window.innerHeight - height - 12))}px`;
    popup.style.maxHeight = `${window.innerHeight - 24}px`;
  }
  open = { popup, trigger, position };
  document.body.append(popup);
  trigger.setAttribute('aria-expanded', 'true');
  render(true);
  popup.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closePearlCalendar(true);
    }
    if (event.key === 'Tab') {
      const nodes = [...popup.querySelectorAll('button:not(:disabled)')].filter(
        (node) => node.tabIndex >= 0
      );
      if (event.shiftKey && document.activeElement === nodes[0]) {
        event.preventDefault();
        nodes.at(-1).focus();
      } else if (!event.shiftKey && document.activeElement === nodes.at(-1)) {
        event.preventDefault();
        nodes[0].focus();
      }
    }
  });
}

document.addEventListener('pointerdown', (event) => {
  if (open && !open.popup.contains(event.target) && !open.trigger.contains(event.target))
    closePearlCalendar();
});
window.addEventListener('resize', () => closePearlCalendar());
document.addEventListener(
  'scroll',
  (event) => {
    if (open && !open.popup.contains(event.target)) {
      if (open.trigger.isConnected) open.position();
      else closePearlCalendar();
    }
  },
  true
);

export function enhancePearlCalendars(root) {
  for (const input of root.querySelectorAll('input[type=date]')) {
    if (enhanced.has(input)) {
      enhanced.get(input)();
      continue;
    }
    const wrapper = document.createElement('div');
    wrapper.className = 'pearl-date';
    input.before(wrapper);
    wrapper.append(input);
    input.classList.add('pearl-native-date');
    input.tabIndex = -1;
    input.setAttribute('aria-hidden', 'true');
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'pearl-date-trigger';
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-expanded', 'false');
    const text = document.createElement('span');
    trigger.append(text);
    wrapper.append(trigger);
    const sync = () => {
      const next = label(input.value);
      if (text.textContent !== next) text.textContent = next;
      trigger.disabled = input.disabled;
      trigger.setAttribute(
        'aria-label',
        (input.labels?.[0]?.textContent.trim() || 'Data') + ': ' + next
      );
      if (input.validity.valid) trigger.removeAttribute('aria-invalid');
    };
    enhanced.set(input, sync);
    sync();
    trigger.onclick = () => showCalendar(input, trigger);
    input.addEventListener('change', sync);
    input.addEventListener('focus', () => trigger.focus({ preventScroll: true }));
    input.addEventListener('invalid', (event) => {
      event.preventDefault();
      trigger.setAttribute('aria-invalid', 'true');
      trigger.focus();
      trigger.title = 'Wybierz datę w dozwolonym zakresie.';
    });
  }
}
