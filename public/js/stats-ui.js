const version = new URL(import.meta.url).search;
const { el } = await import(`./dom.js${version}`);
const { formatDate, isOnBoard } = await import(`./dates.js${version}`);
const { currentPeriods, standingStatistics } = await import(`./statistics.js${version}`);

export function shortDate(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('pl-PL', { day: 'numeric', month: 'long' });
}

function periodRows(source, includeYear = true) {
  source = { ...source, ...currentPeriods(source) };
  return [
    { label: 'Dziś', value: Number(source.viewsDay ?? 0) },
    { label: 'W tym tygodniu', value: Number(source.viewsWeek ?? 0) },
    { label: 'W tym miesiącu', value: Number(source.viewsMonth ?? 0) },
    ...(includeYear ? [{ label: 'W tym roku', value: Number(source.viewsYear ?? 0) }] : []),
    { label: 'Łącznie', value: Number(source.views ?? 0) },
  ];
}

function periodChart(rows) {
  // Keep small counts proportional instead of stretching a single visit to a full bar.
  const scaleStep = 10;
  const max = Math.max(
    scaleStep,
    Math.ceil(Math.max(0, ...rows.map((row) => row.value)) / scaleStep) * scaleStep
  );
  return el(
    'div',
    { className: 'views-chart views-chart-lg' },
    ...rows.map((row) =>
      el(
        'div',
        { className: 'views-chart-row' },
        el('span', { className: 'views-chart-label' }, row.label),
        el(
          'div',
          { className: 'views-chart-track' },
          el('div', {
            className: 'views-chart-bar',
            style: `width:${row.value > 0 ? (row.value / max) * 100 : 0}%`,
          })
        ),
        el('span', { className: 'views-chart-value' }, String(row.value))
      )
    )
  );
}

function announcementStatsLabel(entry) {
  const title = String(entry.title || 'Ogłoszenie').trim() || 'Ogłoszenie';
  const datePart = entry.signupsUntil
    ? `do ${formatDate(entry.signupsUntil)}`
    : entry.createdAt
      ? shortDate(entry.createdAt)
      : '';
  return datePart ? `${title} · ${datePart}` : title;
}

export function screenStats({ studio, announcements, onOpenStanding, onOpenAnnouncement }) {
  const list = [...announcements].sort(
    (a, b) =>
      Number(isOnBoard(b)) - Number(isOnBoard(a)) || Number(b.views ?? 0) - Number(a.views ?? 0)
  );

  const standingTotal = Number(studio.standingViews ?? 0);
  const standingButton = el(
    'button',
    {
      className: 'stats-entry',
      type: 'button',
      onClick: onOpenStanding,
    },
    el('span', { className: 'stats-entry-title' }, 'Wizytówka'),
    el('span', { className: 'stats-entry-meta' }, studio.standingTitle || studio.name),
    el(
      'span',
      { className: 'stats-entry-value', 'data-counter': 'standing:views' },
      String(standingTotal)
    )
  );

  const annButtons = list.length
    ? list.map((entry) =>
        el(
          'div',
          { className: 'stats-group' },
          el(
            'button',
            {
              className: 'stats-entry',
              type: 'button',
              onClick: () => onOpenAnnouncement(entry),
            },
            el('span', { className: 'stats-entry-title' }, entry.title || 'Ogłoszenie'),
            el(
              'span',
              { className: 'stats-entry-meta' },
              announcementStatsLabel(entry).includes(' · ')
                ? announcementStatsLabel(entry).split(' · ').slice(1).join(' · ')
                : 'Bez daty'
            ),
            el(
              'span',
              { className: 'stats-entry-value', 'data-counter': `${entry.slug}:views` },
              String(Number(entry.views ?? 0))
            )
          ),
          metricsBlock(entry, { key: entry.slug, signups: true })
        )
      )
    : [el('p', { className: 'empty' }, 'Brak ogłoszeń.')];

  return el(
    'div',
    { className: 'screen screen-stats' },
    el('h1', {}, 'Wejścia i zapisy'),
    el('p', { className: 'sub' }, 'Kliknij pozycję, żeby zobaczyć dziś / tydzień / miesiąc / rok.'),
    el('span', { className: 'section-label' }, 'Tablica studia'),
    metricsBlock(studio, { key: 'studio' }),
    el('span', { className: 'section-label' }, 'Wizytówka'),
    standingButton,
    metricsBlock(standingStatistics(studio), { key: 'standing' }),
    el('span', { className: 'section-label' }, 'Ogłoszenia'),
    ...annButtons
  );
}

export function screenStatsDetail({ title, subtitle, source, onBack, includeYear = true }) {
  return el(
    'div',
    { className: 'screen screen-stats' },
    el('h1', {}, title),
    subtitle ? el('p', { className: 'sub' }, subtitle) : null,
    periodChart(periodRows(source, includeYear)),
    el(
      'div',
      { className: 'actions' },
      el('button', { className: 'btn third', type: 'button', onClick: onBack }, 'Wróć do listy')
    )
  );
}

export function metricsBlock(source, { key, signups = false, includeYear = !signups } = {}) {
  return el(
    'div',
    {
      className: 'metrics-block',
      'data-metrics': key || '',
      'data-signups': String(signups),
      'data-include-year': String(includeYear),
    },
    el('h2', { className: 'metrics-heading' }, 'Wejścia'),
    periodChart(periodRows(source, includeYear)),
    signups
      ? el(
          'div',
          { className: 'signup-metrics', role: 'group', 'aria-label': 'Zapisy' },
          el('h2', { className: 'metrics-heading' }, 'Zapisy'),
          periodChart([
            { label: 'Idę', value: Number(source.goingCount || 0) },
            { label: 'Nie tym razem', value: Number(source.declinedCount || 0) },
          ])
        )
      : null
  );
}

export function refreshMetrics(root, studio, announcements) {
  const sources = {
    studio,
    standing: standingStatistics(studio),
    ...Object.fromEntries(announcements.map((entry) => [entry.slug, entry])),
  };
  for (const block of root.querySelectorAll('[data-metrics]')) {
    const source = sources[block.dataset.metrics];
    if (!source) continue;
    block.replaceChildren(
      ...metricsBlock(source, {
        signups: block.dataset.signups === 'true',
        includeYear: block.dataset.includeYear !== 'false',
      }).childNodes
    );
  }
  for (const counter of root.querySelectorAll('[data-counter]')) {
    const [key, field] = counter.dataset.counter.split(':');
    const source = sources[key];
    if (source)
      counter.textContent = String(Number({ ...source, ...currentPeriods(source) }[field] || 0));
  }
}
