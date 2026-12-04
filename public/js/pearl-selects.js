// Single-select enhancement. The original form control retains its value.
let active = null;
let sequence = 0;
const controls = new WeakMap();

export function closePearlSelect() {
  if (!active) return;
  active.popup.remove();
  active.button.setAttribute('aria-expanded', 'false');
  active.button.removeAttribute('aria-activedescendant');
  active = null;
}

function positionPopup(popup, button) {
  popup.style.top = 'auto';
  popup.style.bottom = 'auto';
  const rect = button.getBoundingClientRect();
  const height = Math.min(270, window.innerHeight - 32);
  const below = window.innerHeight - rect.bottom - 12;
  const above = rect.top - 12;
  const useAbove = below < 150 && above > below;
  popup.style.width = `${Math.min(rect.width, window.innerWidth - 24)}px`;
  popup.style.left = `${Math.max(12, Math.min(rect.left, window.innerWidth - rect.width - 12))}px`;
  popup.style.maxHeight = `${Math.max(70, Math.min(height, useAbove ? above : below))}px`;
  if (useAbove) popup.style.bottom = `${window.innerHeight - rect.top + 6}px`;
  else popup.style.top = `${rect.bottom + 6}px`;
}

function openSelect(select, button) {
  if (select.disabled) return;
  if (active?.button === button) {
    closePearlSelect();
    return;
  }
  closePearlSelect();
  const popup = document.createElement('div');
  popup.className = 'pearl-select-list';
  popup.id = `${button.id}-options`;
  popup.setAttribute('role', 'listbox');
  popup.setAttribute('aria-label', button.getAttribute('aria-label'));
  const options = [...select.options].filter((option) => !option.hidden);
  const entries = options.map((option, index) => {
    const row = document.createElement('div');
    row.id = `${popup.id}-${index}`;
    row.className = 'pearl-select-option';
    row.setAttribute('role', 'option');
    row.setAttribute('aria-selected', String(option.selected));
    row.setAttribute(
      'aria-disabled',
      String(option.disabled || option.parentElement.disabled === true)
    );
    row.textContent = option.textContent;
    row.addEventListener('pointerdown', (event) => event.preventDefault());
    row.addEventListener('click', () => choose(index));
    popup.append(row);
    return row;
  });
  let current = Math.max(
    0,
    options.findIndex((option) => option.selected)
  );
  function highlight(index) {
    if (!entries.length) return;
    current = Math.max(0, Math.min(index, entries.length - 1));
    entries.forEach((row, item) => row.classList.toggle('highlighted', item === current));
    button.setAttribute('aria-activedescendant', entries[current].id);
    const row = entries[current];
    if (row.offsetTop < popup.scrollTop) popup.scrollTop = row.offsetTop;
    else if (row.offsetTop + row.offsetHeight > popup.scrollTop + popup.clientHeight)
      popup.scrollTop = row.offsetTop + row.offsetHeight - popup.clientHeight;
  }
  function choose(index) {
    if (!options[index] || entries[index].getAttribute('aria-disabled') === 'true') return;
    select.value = options[index].value;
    closePearlSelect();
    controls.get(select).sync();
    button.focus({ preventScroll: true });
    select.dispatchEvent(new Event('input', { bubbles: true }));
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }
  active = {
    popup,
    button,
    highlight,
    choose,
    entries,
    get current() {
      return current;
    },
  };
  document.body.append(popup);
  positionPopup(popup, button);
  button.setAttribute('aria-controls', popup.id);
  button.setAttribute('aria-expanded', 'true');
  highlight(current);
}

document.addEventListener('pointerdown', (event) => {
  if (active && !active.popup.contains(event.target) && !active.button.contains(event.target))
    closePearlSelect();
});
window.addEventListener('resize', closePearlSelect);
document.addEventListener(
  'scroll',
  (event) => {
    if (active && !active.popup.contains(event.target)) {
      if (!active.button.isConnected) closePearlSelect();
      else positionPopup(active.popup, active.button);
    }
  },
  true
);

export function enhancePearlSelects(root) {
  for (const select of root.querySelectorAll('select:not([multiple])')) {
    if (controls.has(select)) {
      controls.get(select).sync();
      continue;
    }
    const wrapper = document.createElement('div');
    wrapper.className = 'pearl-select';
    select.before(wrapper);
    wrapper.append(select);
    select.classList.add('pearl-native-select');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pearl-select-trigger';
    button.id = `pearl-select-${++sequence}`;
    button.setAttribute('role', 'combobox');
    button.setAttribute('aria-haspopup', 'listbox');
    button.setAttribute('aria-expanded', 'false');
    const caption = document.createElement('span');
    button.append(caption);
    wrapper.append(button);
    const error = document.createElement('span');
    error.className = 'pearl-select-error';
    error.id = `${button.id}-error`;
    error.hidden = true;
    error.setAttribute('role', 'alert');
    wrapper.append(error);
    const sync = () => {
      const text = select.selectedOptions[0]?.textContent || 'Wybierz';
      if (caption.textContent !== text) caption.textContent = text;
      button.disabled = select.disabled;
      const label =
        select.getAttribute('aria-label') ||
        select.labels?.[0]?.querySelector('.creator-caption')?.textContent ||
        select.labels?.[0]?.textContent ||
        'Wybierz';
      button.setAttribute('aria-label', label.trim());
      button.setAttribute('aria-required', String(select.required));
      if (select.validity.valid) {
        button.removeAttribute('aria-invalid');
        error.hidden = true;
      }
    };
    controls.set(select, { sync });
    select.addEventListener('change', sync);
    select.addEventListener('focus', () => button.focus({ preventScroll: true }));
    select.addEventListener('invalid', (event) => {
      event.preventDefault();
      button.setAttribute('aria-invalid', 'true');
      button.setAttribute('aria-describedby', error.id);
      error.textContent = 'Wybierz wartość.';
      error.hidden = false;
      button.focus();
    });
    button.addEventListener('click', () => openSelect(select, button));
    let typed = '';
    let lastTyped = 0;
    button.addEventListener('keydown', (event) => {
      if (event.key === 'Tab') {
        closePearlSelect();
        return;
      }
      if (event.key === 'Escape') {
        closePearlSelect();
        event.preventDefault();
        return;
      }
      if (['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', ' '].includes(event.key)) {
        event.preventDefault();
        if (active?.button !== button) {
          openSelect(select, button);
          return;
        }
        if (event.key === 'Enter' || event.key === ' ') {
          active.choose(active.current);
          return;
        }
        const direction = event.key === 'ArrowUp' ? -1 : 1;
        let index =
          event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? active.entries.length - 1
              : active.current + direction;
        while (
          index >= 0 &&
          index < active.entries.length &&
          active.entries[index].getAttribute('aria-disabled') === 'true'
        )
          index += direction;
        active.highlight(index);
      } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        if (active?.button !== button) openSelect(select, button);
        typed = Date.now() - lastTyped > 700 ? event.key : typed + event.key;
        lastTyped = Date.now();
        const index = active.entries.findIndex(
          (row) =>
            row.getAttribute('aria-disabled') !== 'true' &&
            row.textContent.toLocaleLowerCase('pl').startsWith(typed.toLocaleLowerCase('pl'))
        );
        if (index >= 0) active.highlight(index);
      }
    });
    sync();
  }
}
