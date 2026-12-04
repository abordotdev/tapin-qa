const version = new URL(import.meta.url).search;
const { el } = await import(`./dom.js${version}`);

// All content editors use the same labels, order, explanations and busy state.
export function contentActions({ onPublish, onSave, onDownload }) {
  const actions = el('div', { className: 'actions content-actions' });
  const status = el('p', { className: 'note', role: 'status', hidden: true });
  let busy = false;
  const run = async (action) => {
    if (busy) return;
    busy = true;
    actions.querySelectorAll('button').forEach((button) => (button.disabled = true));
    try {
      const saved = await action();
      if (action === onSave && saved) {
        status.textContent = 'Zapisano. Zmiany są widoczne na stronie.';
        status.hidden = false;
      }
    } finally {
      busy = false;
      actions.querySelectorAll('button').forEach((button) => (button.disabled = false));
    }
  };
  for (const [label, description, action, style] of [
    ['Zapisz', 'Zapisz zmiany na stronie.', onSave, 'main'],
    [
      'Wyślij na WhatsApp',
      'Zapisz na stronie i przygotuj wiadomość.',
      onPublish,
      'second pearl-whatsapp',
    ],
    ['Pobierz', 'Pobierz obrazek na telefon.', onDownload, 'second'],
  ]) {
    if (!action) continue;
    actions.append(
      el(
        'div',
        { className: 'content-action' },
        el(
          'button',
          { className: `btn ${style}`, type: 'button', onClick: () => run(action) },
          label
        ),
        el('p', { className: 'action-description' }, description)
      )
    );
  }
  actions.append(status);
  return { node: actions, save: () => onSave && run(onSave) };
}
