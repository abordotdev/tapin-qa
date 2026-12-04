export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'className') node.className = value;
    else if (key === 'htmlFor') node.htmlFor = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), (event) => {
        try {
          Promise.resolve(value(event)).catch((error) => showActionError(node, error));
        } catch (error) {
          showActionError(node, error);
        }
      });
    } else if (key in node && typeof value !== 'string') node[key] = value;
    else node.setAttribute(key, value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

function showActionError(node, error) {
  console.error(error);
  const screen = node.closest('.screen') || node.parentElement;
  if (!screen) return;
  let message = screen.querySelector('[data-action-error]');
  if (!message) {
    message = document.createElement('p');
    message.dataset.actionError = '';
    message.className = 'note bad';
    message.setAttribute('role', 'alert');
    screen.append(message);
  }
  message.textContent = error?.message || 'Nie udało się wykonać operacji. Spróbuj ponownie.';
}

// In-app confirm instead of the browser dialog — same colours as the panel.
export function askConfirm({
  title,
  body,
  confirmLabel = 'Tak',
  cancelLabel = 'Anuluj',
  danger = false,
}) {
  return new Promise((resolve) => {
    const previousFocus = document.activeElement;
    const backdrop = el('div', {
      className: 'modal-backdrop',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': title,
    });
    const finish = (value) => {
      backdrop.remove();
      previousFocus?.focus();
      resolve(value);
    };
    const ok = el(
      'button',
      {
        className: danger ? 'btn danger' : 'btn main',
        type: 'button',
        onClick: () => finish(true),
      },
      confirmLabel
    );
    const cancel = el(
      'button',
      { className: 'btn third', type: 'button', onClick: () => finish(false) },
      cancelLabel
    );
    backdrop.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        finish(false);
      }
      if (event.key === 'Tab') {
        event.preventDefault();
        (document.activeElement === ok ? cancel : ok).focus();
      }
    });
    backdrop.addEventListener('click', (event) => {
      if (event.target === backdrop) finish(false);
    });
    backdrop.append(
      el(
        'div',
        { className: 'modal-card' },
        el('h2', {}, title),
        body ? el('p', { className: 'sub' }, body) : null,
        el('div', { className: 'actions' }, ok, cancel)
      )
    );
    document.body.append(backdrop);
    ok.focus();
  });
}

export function linkLine(url) {
  const copy = el('button', { className: 'copy', type: 'button' }, 'Kopiuj');
  copy.addEventListener('click', async () => {
    let done = false;
    try {
      await navigator.clipboard.writeText(url);
      done = true;
    } catch (error) {
      console.error(error);
    }
    if (!done) {
      // Older phones and locked-down browsers: select the text and copy the old way.
      const scratch = el('textarea', { value: url, style: 'position:fixed;opacity:0' });
      document.body.append(scratch);
      scratch.select();
      try {
        done = document.execCommand('copy');
      } catch (error) {
        console.error(error);
      }
      scratch.remove();
    }
    copy.textContent = done ? 'Skopiowane' : 'Przytrzymaj i skopiuj';
    setTimeout(() => (copy.textContent = 'Kopiuj'), 2500);
  });
  const shown = url.replace(/^https?:\/\//, '');
  return el(
    'div',
    { className: 'linkline' },
    el('a', { href: url, target: '_blank', rel: 'noopener' }, shown),
    copy
  );
}
