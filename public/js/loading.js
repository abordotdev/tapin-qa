const { el } = await import(`./dom.js${new URL(import.meta.url).search}`);

export function loadingScreen(errorText) {
  if (errorText)
    return el(
      'div',
      { className: 'screen load-error', role: 'alert' },
      el('p', {}, errorText),
      el('button', { type: 'button', onClick: () => location.reload() }, 'Spróbuj ponownie')
    );
  return el(
    'div',
    {
      className: 'screen app-loading',
      role: 'status',
      'aria-label': 'Ładowanie aplikacji',
      'aria-busy': 'true',
    },
    el('img', { src: '/icons/tapin-pearl.svg', alt: '', 'aria-hidden': 'true' }),
    el(
      'div',
      { className: 'loading-track', 'aria-hidden': 'true' },
      el('span', { className: 'loading-fill' })
    ),
    el('span', { className: 'loading-label' }, 'Ładowanie aplikacji')
  );
}
