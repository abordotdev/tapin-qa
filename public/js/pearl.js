// Shared Pearl presentation. Keeps form nodes and persistence handlers intact.
const version = new URL(import.meta.url).search;
const { el } = await import(`./dom.js${version}`);
const { enhancePearlSelects, closePearlSelect } = await import(`./pearl-selects.js${version}`);
const { enhancePearlCalendars, closePearlCalendar } = await import(`./pearl-calendar.js${version}`);
const ui = { el };
const enhancedRanges = new WeakSet();
let observer;

export function pearlHeader({ back, onBack, onHome }) {
  const brand = el(
    'a',
    { className: 'design-brand', href: '#/', 'aria-label': 'Tapin — Start' },
    el('img', { className: 'brand-wordmark', src: '/icons/tapin-logo-turquoise.png', alt: 'Tapin' })
  );
  if (onHome)
    brand.addEventListener('click', (event) => {
      event.preventDefault();
      onHome();
    });
  return el(
    'header',
    { className: 'design-header' },
    brand,
    back
      ? el('button', { className: 'preview-back', type: 'button', onClick: onBack }, 'Wstecz')
      : null
  );
}

export function applyPearlScreen(content, screen) {
  observer?.disconnect();
  closePearlSelect();
  closePearlCalendar();
  document.body.dataset.screen = screen;
  if (screen === 'loading') return () => {};
  if (screen === 'home') {
    const head = content.querySelector('.studio-head'),
      stats = content.querySelector('.stats-strip');
    if (head && stats)
      content.prepend(el('section', { className: 'atelier-overview' }, head, stats));
    content.querySelector(':scope > .actions')?.remove();
  } else {
    if (['new', 'edit', 'more', 'stats', 'history'].includes(screen))
      content
        .querySelectorAll(':scope > p.sub,:scope > .more-studio')
        .forEach((node) => node.remove());
    if (screen === 'more')
      content.querySelectorAll('.more-card-text > span').forEach((node) => node.remove());
    composePearlScreen(content);
  }
  const enhance = () => {
    if (screen !== 'home') decorateCreatorLabels(content);
    enhancePearlSelects(content);
    enhancePearlCalendars(content);
    enhanceLogoRange(content);
    decorateActions(content);
  };
  enhance();
  observer = new MutationObserver(enhance);
  observer.observe(content, { childList: true, subtree: true });
  content.querySelectorAll('.board-toggle').forEach((label) => {
    const input = label.querySelector('input');
    if (!input) return;
    [...label.childNodes]
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .forEach((node) => node.remove());
    const state = el('span', { className: 'visibility-state' });
    const update = () => {
      state.textContent =
        input.getAttribute('aria-label') === 'Pokazuj także obok ogłoszenia'
          ? 'Także obok ogłoszenia'
          : input.checked
            ? 'Widoczne'
            : 'Ukryte';
    };
    input.addEventListener('change', update);
    update();
    label.append(state);
  });
  content.querySelectorAll('button').forEach((button) => {
    if (/^(Wstecz|Wróć)/.test(button.textContent.trim())) button.classList.add('pearl-back');
  });
  return enhance;
}
function enhanceLogoRange(content) {
  for (const input of content.querySelectorAll('input[type=range]')) {
    if (enhancedRanges.has(input)) continue;
    enhancedRanges.add(input);
    input.setAttribute('aria-label', 'Skala logo');
    const update = () => {
      const min = Number(input.min || 0),
        max = Number(input.max || 100),
        value = Number(input.value);
      input.style.setProperty(
        '--range-fill',
        Math.round(((value - min) / (max - min)) * 100) + '%'
      );
      input.setAttribute('aria-valuetext', Math.round(value * 100) + '%');
    };
    input.addEventListener('input', update);
    update();
  }
}

// Reuse the home hierarchy while retaining original form nodes and listeners.
function composePearlScreen(content) {
  if (content.matches('.creator-wizard,.card-entry')) return;
  const nodes = [...content.children];
  const hero = ui.el('section', { className: 'pearl-page-heading' });
  let section = null;
  const startSection = () => {
    section = ui.el('section', { className: 'pearl-section' });
    content.append(section);
    return section;
  };
  const headingNodes = new Set();
  for (const node of nodes) {
    if (
      node.matches('h1,.board-edit-top,.brand-mark') ||
      (hero.children.length && node.matches('p.sub,.more-studio'))
    ) {
      hero.append(node);
      headingNodes.add(node);
    } else if (hero.children.length) break;
  }
  if (hero.children.length) content.prepend(hero);
  for (const node of nodes) {
    if (headingNodes.has(node)) continue;
    if (
      node.matches(
        '.pearl-section,.tile,.more-grid,.toast-card,.look-dock,.settings,.views-chart,.preview'
      )
    ) {
      section = null;
      if (node.matches('.pearl-section,.tile,.more-grid')) content.append(node);
      else {
        const card = startSection();
        card.append(node);
        section = null;
      }
      continue;
    }
    if (node.matches('.actions')) {
      node.classList.add('pearl-page-actions');
      content.append(node);
      section = null;
      continue;
    }
    const startsGroup =
      node.matches('.section-label') ||
      (node.matches('label.lbl') &&
        (['f-title', 'f-standing-title', 'f-price', 'f-standing-price'].includes(node.htmlFor) ||
          node.textContent.trim() === 'Kiedy'));
    if (startsGroup || !section) startSection();
    section.append(node);
  }
  // Empty status nodes must not produce visible empty cards.
  for (const card of content.querySelectorAll(':scope > .pearl-section')) {
    if ([...card.children].every((node) => node.hidden)) card.classList.add('pearl-status-only');
  }
}

function decorateCreatorLabels(content) {
  for (const label of content.querySelectorAll(
    'label.lbl,legend,.section-label,.slot-title,.custom-colour'
  )) {
    for (const node of [...label.childNodes]) {
      if (node.nodeType !== Node.TEXT_NODE || !node.textContent.trim()) continue;
      const caption = ui.el('span', { className: 'creator-caption' }, node.textContent.trim());
      node.replaceWith(caption);
    }
  }
}

function decorateActions(root) {
  root.querySelectorAll('button,a.btn').forEach((button) => {
    if (/WhatsApp/i.test(button.textContent)) button.classList.add('pearl-whatsapp');
  });
}
