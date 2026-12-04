const version = new URL(import.meta.url).search;
const { loadingScreen } = await import(`./loading.js${version}`);
const { el, askConfirm, linkLine } = await import(`./dom.js${version}`);
const { screenNew, screenBoard } = await import(`./creators.js${version}`);
const { screenStats, screenStatsDetail, shortDate, metricsBlock } = await import(
  `./stats-ui.js${version}`
);
const { screenStudio } = await import(`./account-ui.js${version}`);
const { createLookPickers, createLivePoster } = await import(`./creator-controls.js${version}`);

const { slugify, SIGNUP_DEFAULTS } = await import(`./studio.js${version}`);
const { formatDate, isCurrent, isDraft, isOnBoard, isStandingVisible, homeAnnouncement } =
  await import(`./dates.js${version}`);
const { signupsSoon, signupsSoonLabel } = await import(`./week.js${version}`);

// Tiny DOM helper: el("p", { className: "sub" }, "text", child, ...)
export function topbar({ back, onBack, onHome, onRefresh, onAccount }) {
  const homeIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  homeIcon.setAttribute('class', 'home-icon');
  homeIcon.setAttribute('viewBox', '0 0 24 24');
  homeIcon.setAttribute('width', '18');
  homeIcon.setAttribute('height', '18');
  homeIcon.setAttribute('aria-hidden', 'true');
  const roof = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  roof.setAttribute('fill', 'currentColor');
  roof.setAttribute(
    'd',
    'M12 3.2 3.5 10.2a1 1 0 0 0-.3.7V20a1 1 0 0 0 1 1h5.2a.8.8 0 0 0 .8-.8V15a1 1 0 0 1 1-1h1.6a1 1 0 0 1 1 1v5.2a.8.8 0 0 0 .8.8H19.8a1 1 0 0 0 1-1v-9.1a1 1 0 0 0-.3-.7L12 3.2z'
  );
  homeIcon.append(roof);

  const refreshIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  refreshIcon.setAttribute('class', 'refresh-icon');
  refreshIcon.setAttribute('viewBox', '0 0 24 24');
  refreshIcon.setAttribute('width', '18');
  refreshIcon.setAttribute('height', '18');
  refreshIcon.setAttribute('aria-hidden', 'true');
  const arc = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  arc.setAttribute('fill', 'none');
  arc.setAttribute('stroke', 'currentColor');
  arc.setAttribute('stroke-width', '1.9');
  arc.setAttribute('stroke-linecap', 'round');
  arc.setAttribute('d', 'M20 12a8 8 0 1 1-2.6-5.9');
  const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  arrow.setAttribute('fill', 'none');
  arrow.setAttribute('stroke', 'currentColor');
  arrow.setAttribute('stroke-width', '1.9');
  arrow.setAttribute('stroke-linecap', 'round');
  arrow.setAttribute('stroke-linejoin', 'round');
  arrow.setAttribute('d', 'M20 3.6V8h-4.4');
  refreshIcon.append(arc, arrow);

  const accountIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  accountIcon.setAttribute('class', 'account-icon');
  accountIcon.setAttribute('viewBox', '0 0 24 24');
  accountIcon.setAttribute('width', '18');
  accountIcon.setAttribute('height', '18');
  accountIcon.setAttribute('aria-hidden', 'true');
  const head = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  head.setAttribute('cx', '12');
  head.setAttribute('cy', '8');
  head.setAttribute('r', '3.2');
  head.setAttribute('fill', 'currentColor');
  const body = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  body.setAttribute('fill', 'currentColor');
  body.setAttribute(
    'd',
    'M5.5 19.2c.7-3.2 3.4-5.2 6.5-5.2s5.8 2 6.5 5.2a1 1 0 0 1-1 1.3H6.5a1 1 0 0 1-1-1.3z'
  );
  accountIcon.append(head, body);

  return el(
    'div',
    { className: 'topbar' },
    back
      ? el('button', { className: 'back', type: 'button', onClick: onBack }, '← Wstecz')
      : el('span'),
    el(
      'div',
      { className: 'topbar-right' },
      onRefresh
        ? el(
            'button',
            {
              className: 'refresh',
              type: 'button',
              title: 'Odśwież aplikację',
              'aria-label': 'Odśwież aplikację',
              onClick: onRefresh,
            },
            refreshIcon
          )
        : null,
      onHome
        ? el(
            'button',
            {
              className: 'home',
              type: 'button',
              title: 'Ekran startowy',
              'aria-label': 'Ekran startowy',
              onClick: onHome,
            },
            homeIcon
          )
        : null,
      onAccount
        ? el(
            'button',
            {
              className: 'account',
              type: 'button',
              title: 'Konto',
              'aria-label': 'Konto',
              onClick: onAccount,
            },
            accountIcon
          )
        : null
    )
  );
}

function plural(count, one, few, many) {
  const n = Math.abs(count);
  if (n === 1) return `${count} ${one}`;
  const last = n % 10;
  const tens = n % 100;
  if (last >= 2 && last <= 4 && !(tens >= 12 && tens <= 14)) return `${count} ${few}`;
  return `${count} ${many}`;
}

export function peopleWord(count) {
  return plural(count, 'osoba idzie', 'osoby idą', 'osób idzie');
}

export function shareDialog({ prepare, text, textUrl }) {
  const previousFocus = document.activeElement;
  const dialog = el('dialog', {
    className: 'share-dialog modal-card',
    'aria-labelledby': 'share-heading',
  });
  const status = el('p', { className: 'note', role: 'status' }, 'Przygotowuję plakat i tekst…');
  let data = null;
  let imageUrl = null;
  const send = el(
    'button',
    { className: 'btn main pearl-whatsapp', type: 'button', disabled: true },
    'Otwórz WhatsApp'
  );
  const copy = el(
    'button',
    {
      className: 'btn second',
      type: 'button',
      onClick: async () => {
        try {
          await navigator.clipboard.writeText(text);
          status.textContent = 'Tekst skopiowany. Możesz wkleić go w wybranej aplikacji.';
        } catch (error) {
          console.error(error);
          caption.select();
          status.textContent = 'Zaznaczony tekst możesz skopiować ręcznie.';
        }
      },
    },
    'Kopiuj tekst'
  );
  const caption = el(
    'textarea',
    { className: 'fld', readOnly: true, rows: 6, 'aria-label': 'Tekst wiadomości' },
    text
  );
  const fallback = el(
    'details',
    { className: 'share-fallback' },
    el('summary', {}, 'Brakuje tekstu w wiadomości?'),
    caption,
    copy,
    el(
      'a',
      { className: 'btn second', href: textUrl, target: '_blank', rel: 'noopener' },
      'Otwórz WhatsApp'
    )
  );
  const download = el('a', { className: 'btn second', hidden: true }, 'Pobierz');
  const preview = el('img', {
    className: 'share-preview',
    alt: 'Plakat do wysłania',
    hidden: true,
  });
  dialog.append(
    el('h2', { id: 'share-heading' }, 'WhatsApp'),
    preview,
    status,
    send,
    download,
    fallback,
    el(
      'button',
      { className: 'btn third', type: 'button', onClick: () => dialog.close() },
      'Zamknij'
    )
  );
  dialog.addEventListener('close', () => {
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    dialog.remove();
    previousFocus?.focus();
  });
  send.addEventListener('click', async () => {
    if (!data) return;
    if (!navigator.canShare?.({ files: data.files })) {
      window.open(textUrl, '_blank', 'noopener');
      download.hidden = false;
      status.textContent =
        'W WhatsApp wybierz odbiorców i wyślij. Obrazek możesz dołączyć po pobraniu.';
      return;
    }
    send.disabled = true;
    try {
      await navigator.share(data);
      status.textContent = 'Plakat i tekst przekazane do udostępniania.';
    } catch (error) {
      if (error.name !== 'AbortError') {
        console.error(error);
        status.textContent =
          'Nie udało się udostępnić. Możesz pobrać plakat i skopiować tekst poniżej.';
        download.hidden = false;
        fallback.open = true;
      }
    } finally {
      send.disabled = false;
    }
  });
  document.body.append(dialog);
  dialog.showModal();
  prepare()
    .then((prepared) => {
      if (!dialog.isConnected) return;
      data = prepared;
      imageUrl = URL.createObjectURL(data.files[0]);
      preview.src = imageUrl;
      preview.hidden = false;
      download.href = imageUrl;
      download.download = data.files[0].name;
      send.disabled = false;
      status.textContent = 'Wybierz WhatsApp, odbiorców i potwierdź wysłanie.';
      if (!navigator.share || !navigator.canShare?.({ files: data.files })) {
        download.hidden = false;
        status.textContent =
          'Otwórz WhatsApp z gotowym tekstem. Obrazek możesz dołączyć po pobraniu.';
      }
    })
    .catch((error) => {
      console.error(error);
      status.textContent = 'Nie udało się przygotować plakatu. Zamknij to okno i spróbuj ponownie.';
    });
}

function whenLine(announcement) {
  const parts = [];
  if (announcement.whenText) parts.push(announcement.whenText);
  if (announcement.signupsUntil) parts.push(`ważne do ${formatDate(announcement.signupsUntil)}`);
  return parts.join(' · ');
}

// ---------------------------------------------------------------- screen 1

export function bottomNav({ active = 'start', onStart, onNew, onMore, onRefresh }) {
  const icon = (paths, { stroke = false } = {}) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', 'bottom-nav-icon');
    svg.setAttribute('aria-hidden', 'true');
    for (const d of paths) {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', d);
      if (stroke) {
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', 'currentColor');
        path.setAttribute('stroke-width', '2');
        path.setAttribute('stroke-linecap', 'round');
        path.setAttribute('stroke-linejoin', 'round');
      } else {
        path.setAttribute('fill', 'currentColor');
      }
      svg.append(path);
    }
    return svg;
  };

  const item = (key, label, glyph, onClick) =>
    el(
      'button',
      {
        className: `bottom-nav-item${active === key ? ' on' : ''}`,
        type: 'button',
        onClick,
      },
      glyph,
      el('span', {}, label)
    );

  return el(
    'nav',
    { className: 'bottom-nav', 'aria-label': 'Menu' },
    item(
      'start',
      'Start',
      icon(['M3 10.5 12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1v-10.5z']),
      onStart
    ),
    item('new', 'Nowe', icon(['M12 5v14M5 12h14'], { stroke: true }), onNew),
    item(
      'refresh',
      'Odśwież',
      icon(['M20 12a8 8 0 1 1-2.6-5.9', 'M20 3.6V8h-4.4'], { stroke: true }),
      onRefresh
    ),
    item(
      'more',
      'Więcej',
      icon([
        'M5 10.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm7 0a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm7 0a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z',
      ]),
      onMore
    )
  );
}

export function screenPublished({ boardUrl, onHome, onWhatsApp }) {
  return el(
    'div',
    { className: 'screen' },
    el(
      'div',
      { className: 'toast-card' },
      el('h1', {}, 'Opublikowane'),
      el('p', { className: 'sub' }, `Widać na ${boardUrl.replace(/^https?:\/\//, '')}`),
      onWhatsApp
        ? el('button', { className: 'btn main', type: 'button', onClick: onWhatsApp }, 'Udostępnij')
        : null,
      el(
        'button',
        { className: onWhatsApp ? 'btn second' : 'btn main', type: 'button', onClick: onHome },
        'Wróć na start'
      )
    )
  );
}

export function screenMore({ studio, onHistory, onStudio, onStats }) {
  const initial = (studio?.name || '•').trim().charAt(0).toUpperCase() || '•';
  const card = (letter, title, sub, onClick) =>
    el(
      'button',
      { className: 'more-card', type: 'button', onClick },
      el('span', { className: 'more-card-mark', 'aria-hidden': 'true' }, letter),
      el('span', { className: 'more-card-text' }, el('strong', {}, title), el('span', {}, sub))
    );

  return el(
    'div',
    { className: 'screen screen-more' },
    el('h1', {}, 'Więcej'),
    el('p', { className: 'more-studio' }, studio?.name || 'Studio'),
    el(
      'div',
      { className: 'more-grid' },
      card('H', 'Historia', 'Wcześniejsze ogłoszenia', onHistory),
      card('↗', 'Wejścia', 'Wykres i liczby', onStats),
      card(initial, 'Konto', 'Logo, nazwa, wyloguj', onStudio)
    )
  );
}

export function screenHistory({ announcements, onOpen }) {
  const entries = announcements
    .filter((entry) => !isOnBoard(entry))
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  return el(
    'div',
    { className: 'screen screen-history' },
    el('h1', {}, 'Historia'),
    ...entries.map((entry) =>
      el(
        'button',
        { className: 'tile', type: 'button', onClick: () => onOpen(entry) },
        el('h2', {}, entry.title),
        el('p', { className: 'meta' }, entry.whenText || ' ')
      )
    ),
    !entries.length
      ? el('p', { className: 'empty' }, 'Tu znajdziesz wcześniejsze ogłoszenia.')
      : null
  );
}

export function screenStart({
  studio,
  announcements,
  host,
  onOpen,
  onNew,
  onBoard,
  onToggleBoard,
  onToggleStanding,
  onStats,
}) {
  const featured = homeAnnouncement(announcements);
  const standingOn = isStandingVisible(studio, announcements);
  const standingHas = true;
  const soon = announcements.filter((entry) => isOnBoard(entry) && signupsSoon(entry));
  const views = Number(studio.views ?? 0);
  const announcementViews = Number(featured?.views ?? 0);
  const going = featured ? Number(featured.goingCount ?? 0) : 0;
  const changeBoardToggle = async (event, save) => {
    const input = event.target;
    const toggles = [...input.closest('.screen-start').querySelectorAll('.board-toggle input')];
    const disabled = toggles.map((toggle) => toggle.disabled);
    toggles.forEach((toggle) => {
      toggle.disabled = true;
    });
    try {
      await save(input.checked);
    } catch (error) {
      input.checked = !input.checked;
      throw error;
    } finally {
      toggles.forEach((toggle, index) => {
        toggle.disabled = disabled[index];
      });
    }
  };

  const mark = studio.logoData
    ? el('img', { className: 'studio-mark', src: studio.logoData, alt: '' })
    : null;

  const statTile = (value, label, counter) =>
    el(
      'button',
      { className: 'stat-tile', type: 'button', onClick: onStats },
      el('strong', { 'data-counter': counter }, String(value)),
      el('span', {}, label)
    );
  const stats = el(
    'div',
    { className: 'stats-strip' },
    statTile(views, 'Łącznie wejść', 'studio:views'),
    statTile(announcementViews, 'Wejścia na ogłoszenie', `${featured?.slug}:views`),
    statTile(going, 'Zapisy na ogłoszenie', `${featured?.slug}:goingCount`)
  );

  const standingToggle =
    standingHas && onToggleStanding
      ? el(
          'label',
          { className: 'board-toggle', onClick: (event) => event.stopPropagation() },
          el('input', {
            type: 'checkbox',
            role: 'switch',
            'aria-label': 'Wizytówka na tablicy',
            checked: standingOn,
            disabled: !announcements.some((entry) => isOnBoard(entry)),
            onChange: (event) => changeBoardToggle(event, onToggleStanding),
          }),
          standingOn ? 'Na tablicy' : 'Poza tablicą'
        )
      : null;

  const standingTile = el(
    'div',
    { className: 'tile-wrap' },
    el(
      'div',
      {
        className: `tile tile-hero${standingOn && standingHas ? '' : ' tile-off'}`,
        onClick: (event) => {
          if (!event.target.closest('button, input, label, a')) onBoard();
        },
      },
      el(
        'div',
        { className: 'tile-heading' },
        el('span', { className: 'kind-label' }, 'Wizytówka'),
        standingToggle || el('span', { className: 'tag' }, 'Pusta')
      ),
      el('p', { className: 'meta' }, 'Stałe informacje o studiu. Bez daty ważności i zapisów.'),
      standingOn && !featured
        ? el(
            'p',
            { className: 'note' },
            'Wizytówka jest widoczna automatycznie, bo nie ma aktualnego ogłoszenia.'
          )
        : null,
      el(
        'button',
        { className: 'btn second tile-cta', type: 'button', onClick: onBoard },
        'Zobacz wizytówkę'
      )
    )
  );

  let announcementTile;
  if (featured) {
    const onBoardNow = isOnBoard(featured);
    const goingCount = Number(featured.goingCount ?? 0);
    const until = featured.signupsUntil ? `do ${formatDate(featured.signupsUntil)}` : '';
    const statusTag = isDraft(featured)
      ? 'Szkic'
      : onBoardNow
        ? 'Na tablicy'
        : !isCurrent(featured)
          ? 'Wygasło'
          : 'Poza tablicą';

    const annToggle =
      onToggleBoard && isCurrent(featured) && !isDraft(featured)
        ? el(
            'label',
            { className: 'board-toggle', onClick: (event) => event.stopPropagation() },
            el('input', {
              type: 'checkbox',
              role: 'switch',
              'aria-label': 'Ogłoszenie na tablicy',
              checked: onBoardNow,
              disabled: false,
              onChange: (event) =>
                changeBoardToggle(event, (wantOn) => onToggleBoard(featured, wantOn)),
            }),
            onBoardNow ? 'Na tablicy' : 'Poza tablicą'
          )
        : null;

    announcementTile = el(
      'div',
      { className: 'tile-wrap' },
      el(
        'div',
        {
          className: 'tile',
          onClick: (event) => {
            if (!event.target.closest('button, input, label, a')) onOpen(featured);
          },
        },
        el(
          'div',
          { className: 'tile-heading' },
          el('span', { className: 'kind-label' }, 'Ogłoszenie'),
          annToggle || el('span', { className: 'tag' }, statusTag)
        ),
        el(
          'p',
          { className: 'meta' },
          'Informacja o zajęciach lub wydarzeniu. Możesz włączyć zapisy i ustawić datę ważności.'
        ),
        featured.signupsEnabled !== false
          ? el(
              'p',
              { className: 'announcement-signups' },
              el('span', {}, 'Zapisane osoby'),
              el('strong', { 'data-counter': `${featured.slug}:goingCount` }, String(goingCount))
            )
          : null,
        el('div', { className: 'tile-foot' }, until ? el('strong', {}, until) : el('span')),
        el(
          'button',
          { className: 'btn second tile-cta', type: 'button', onClick: () => onOpen(featured) },
          'Zobacz ogłoszenie'
        )
      )
    );
  } else {
    announcementTile = el(
      'div',
      { className: 'tile-wrap' },
      el(
        'div',
        { className: 'tile' },
        el('span', { className: 'kind-label' }, 'Ogłoszenie'),
        el('span', { className: 'tag' }, 'Brak'),
        el(
          'p',
          { className: 'meta' },
          'Informacja o zajęciach lub wydarzeniu. Możesz włączyć zapisy i ustawić datę ważności.'
        ),
        el('h2', {}, 'Brak ogłoszenia'),
        el(
          'p',
          { className: 'meta' },
          'Na tablicy jest wizytówka. Szkice i wcześniejsze ogłoszenia znajdziesz w historii.'
        ),
        el(
          'button',
          { className: 'btn second tile-cta', type: 'button', onClick: onNew },
          '+ Dodaj nowe ogłoszenie'
        )
      )
    );
  }

  return el(
    'div',
    { className: 'screen screen-start' },
    el(
      'div',
      { className: 'studio-head' },
      mark,
      el(
        'div',
        {},
        el('h1', {}, studio.name),
        el('p', { className: 'sub' }, `${host}/${studio.slug}`)
      )
    ),
    stats,
    soon.length
      ? el(
          'p',
          { className: 'note warn-note' },
          soon.length === 1
            ? `Uwaga: „${soon[0].title}” — ${signupsSoonLabel(soon[0]).toLowerCase()}.`
            : `Uwaga: ${soon.length} ogłoszenia mają koniec ważności dziś lub jutro.`
        )
      : null,
    announcementTile,
    standingTile,
    el(
      'div',
      { className: 'actions' },
      el('button', { className: 'btn main', type: 'button', onClick: onNew }, '＋ Nowe ogłoszenie')
    )
  );
}

// ---------------------------------------------------------------- screen 2

function clock(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('pl-PL', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
}

export function screenReady({
  announcement,
  studio,
  url,
  signups,
  signupsError = null,
  onRetrySignups,
  onWhatsApp,
  onLoadSignups,
  onEdit,
  onDelete,
  onTakeDown,
}) {
  const yes = signups.filter((entry) => entry.status !== 'no');
  const no = signups.filter((entry) => entry.status === 'no');
  const live = announcement.signupsEnabled !== false;
  const onBoard = isOnBoard(announcement);

  const person = (entry) =>
    el(
      'li',
      { className: entry.status === 'no' ? 'no' : '' },
      el(
        'span',
        { className: 'who' },
        entry.status === 'no'
          ? `${entry.name || 'ktoś'} — ${announcement.declineText || SIGNUP_DEFAULTS.declineText}`
          : entry.name || 'bez imienia'
      ),
      el('span', { className: 'at' }, clock(entry.createdAt))
    );

  const showPeople = async () => {
    const latest = onLoadSignups ? await onLoadSignups() : signups;
    const yes = latest.filter((entry) => entry.status !== 'no');
    const no = latest.filter((entry) => entry.status === 'no');
    const previousFocus = document.activeElement;
    const dialog = el(
      'dialog',
      { className: 'share-dialog modal-card', 'aria-label': 'Kto idzie' },
      el('h2', {}, 'Kto idzie'),
      latest.length
        ? el('ul', { className: 'people' }, [...yes, ...no].map(person))
        : el('p', { className: 'empty' }, 'Nikt jeszcze nie odpowiedział.')
    );
    dialog.append(
      el(
        'button',
        { className: 'btn second', type: 'button', onClick: () => dialog.close() },
        'Wstecz'
      )
    );
    dialog.addEventListener('close', () => {
      dialog.remove();
      previousFocus?.focus();
    });
    document.body.append(dialog);
    dialog.showModal();
  };

  const statusNote = !onBoard
    ? el('p', { className: 'note' }, 'Tego ogłoszenia nie widać na tablicy.')
    : null;

  const previewCanvas = el('canvas');
  const previewBox = el('div', { className: 'preview' }, previewCanvas);
  createLivePoster({
    canvas: previewCanvas,
    getStudio: () => studio,
    getFields: () => announcement,
  })
    .redraw()
    .catch((error) => console.error(error));

  return el(
    'div',
    { className: 'screen' },
    el('h1', {}, announcement.title),
    el('p', { className: 'sub' }, whenLine(announcement) || ' '),
    announcement.body ? el('p', { className: 'tile-description' }, announcement.body) : null,
    el('span', { className: 'section-label' }, 'Wejścia i zapisy'),
    metricsBlock(announcement, { key: announcement.slug, signups: true }),
    el('span', { className: 'section-label' }, 'Jak widać na tablicy'),
    previewBox,
    linkLine(url),
    el('p', { className: 'note' }, 'Link dla klientek'),
    el(
      'div',
      { className: 'actions' },
      el(
        'button',
        { className: 'btn third creator-edit', type: 'button', onClick: onEdit },
        'Edytuj'
      ),
      onWhatsApp
        ? el(
            'button',
            { className: 'btn main pearl-whatsapp', type: 'button', onClick: onWhatsApp },
            'Opublikuj na WhatsApp'
          )
        : null
    ),
    live ? el('span', { className: 'section-label' }, 'Kto idzie') : null,
    live
      ? el(
          'div',
          { className: 'summary' },
          el(
            'div',
            { className: 'stat' },
            el(
              'p',
              { className: 'big', 'data-counter': `${announcement.slug}:goingCount` },
              String(Number(announcement.goingCount ?? yes.length))
            ),
            el('p', { className: 'what' }, 'idzie')
          ),
          el(
            'div',
            { className: 'stat' },
            el(
              'p',
              { className: 'big', 'data-counter': `${announcement.slug}:declinedCount` },
              String(Number(announcement.declinedCount ?? no.length))
            ),
            el('p', { className: 'what' }, 'nie tym razem')
          )
        )
      : null,
    signupsError
      ? el(
          'div',
          { role: 'alert' },
          'Nie udało się pobrać listy zapisów.',
          el(
            'button',
            { className: 'btn second', type: 'button', onClick: onRetrySignups },
            'Spróbuj ponownie'
          )
        )
      : null,
    live && !signupsError
      ? el(
          'button',
          { className: 'btn second', type: 'button', onClick: showPeople },
          'Zobacz listę osób'
        )
      : !live
        ? el('p', { className: 'empty' }, 'To ogłoszenie nie ma zapisów.')
        : null,
    statusNote,
    el(
      'div',
      { className: 'actions' },
      onBoard
        ? el(
            'button',
            { className: 'btn second', type: 'button', onClick: onTakeDown },
            'Zdejmij z tablicy'
          )
        : null,
      el('button', { className: 'btn danger', type: 'button', onClick: onDelete }, 'Usuń na zawsze')
    )
  );
}

// ---------------------------------------------------------------- screen 4

export function screenLook({ studio, announcement, look, onUse }) {
  const canvas = el('canvas');
  let live = { schedule() {}, redraw: async () => {} };
  const picker = createLookPickers(
    { ...announcement, ...look },
    { onChange: () => live.schedule() }
  );
  live = createLivePoster({
    canvas,
    getStudio: () => studio,
    getFields: () => ({ ...announcement, ...picker.getLook() }),
  });
  const status = el('p', { className: 'note', hidden: true });
  const useButton = el(
    'button',
    {
      className: 'btn main',
      type: 'button',
      onClick: async () => {
        useButton.disabled = true;
        status.hidden = true;
        try {
          await live.redraw();
          await onUse(picker.getLook(), canvas);
        } catch (error) {
          console.error(error);
          status.textContent = 'Nie udało się zapisać wyglądu. Spróbuj ponownie.';
          status.hidden = false;
        } finally {
          useButton.disabled = false;
        }
      },
    },
    'Użyj tego wyglądu'
  );
  live.redraw().catch((error) => console.error(error));
  return el(
    'div',
    { className: 'screen' },
    el('h1', {}, 'Wygląd plakatu'),
    el('div', { className: 'preview' }, canvas),
    picker.nodes.controls,
    status,
    el('div', { className: 'actions' }, useButton)
  );
}

// ---------------------------------------------------------------- picture

export function screenPicture({ announcement, blobUrl, fileName, onBack }) {
  const save = el('button', { className: 'btn main', type: 'button' }, 'Pobierz');
  save.addEventListener('click', async () => {
    save.disabled = true;
    try {
      const response = await fetch(blobUrl);
      const blob = await response.blob();
      const file = new File([blob], fileName, { type: blob.type || 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: announcement.title });
        return;
      }
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = fileName;
      link.rel = 'noopener';
      document.body.append(link);
      link.click();
      link.remove();
    } catch (error) {
      console.error(error);
      window.open(blobUrl, '_blank', 'noopener');
    } finally {
      save.disabled = false;
    }
  });

  return el(
    'div',
    { className: 'screen' },
    el('h1', {}, 'Obrazek gotowy'),
    el('p', { className: 'sub' }, 'Zapisz go i wyślij jako zdjęcie.'),
    el(
      'div',
      { className: 'preview' },
      el('img', {
        src: blobUrl,
        alt: announcement.title,
        style: 'width:100%;border-radius:10px;display:block',
      })
    ),
    el(
      'p',
      { className: 'empty' },
      'Na telefonie możesz też przytrzymać obrazek palcem i wybrać „Zapisz do zdjęć”.'
    ),
    el(
      'div',
      { className: 'actions' },
      save,
      el(
        'button',
        { className: 'btn third', type: 'button', onClick: onBack },
        'Wróć do ogłoszenia'
      )
    )
  );
}

// ---------------------------------------------------------------- board text

export function screenReuse({ announcements, onPick }) {
  return el(
    'div',
    { className: 'screen' },
    el('h1', {}, 'Użyj czegoś wcześniejszego'),
    el('p', { className: 'sub' }, 'Treść przejdzie do nowego ogłoszenia. Datę ustawisz od nowa.'),
    announcements.length
      ? announcements.map((announcement) =>
          el(
            'button',
            { className: 'tile', type: 'button', onClick: () => onPick(announcement) },
            el('h2', {}, announcement.title),
            el(
              'p',
              { className: 'meta' },
              whenLine(announcement) || shortDate(announcement.createdAt)
            )
          )
        )
      : el('p', { className: 'empty' }, 'Nie ma jeszcze żadnych ogłoszeń.')
  );
}

// ---------------------------------------------------------------- wizard + sign-in

export function screenWizard({ host, onCreate }) {
  const input = el('input', {
    id: 'f-studio',
    className: 'fld',
    type: 'text',
    maxLength: 60,
    placeholder: 'np. Studio Ani',
    required: true,
    autocomplete: 'organization',
  });
  const preview = el('p', { className: 'note' }, 'adres pojawi się tutaj');
  input.addEventListener('input', () => {
    const slug = slugify(input.value);
    preview.textContent = slug ? `${host}/${slug}` : 'adres pojawi się tutaj';
  });
  const status = el('p', { className: 'note bad', hidden: true });
  const form = el('form', { className: 'screen' });
  const button = el('button', { className: 'btn main', type: 'submit' }, 'Załóż tablicę');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!input.value.trim()) return;
    button.disabled = true;
    status.hidden = true;
    try {
      await onCreate(input.value.trim());
    } catch (error) {
      console.error(error);
      status.textContent = 'Nie udało się założyć tablicy. Spróbuj jeszcze raz.';
      status.hidden = false;
    } finally {
      button.disabled = false;
    }
  });
  form.append(
    el('h1', {}, 'Jak nazywa się Twoje studio?'),
    el(
      'p',
      { className: 'sub' },
      'Z nazwy zrobi się adres tablicy. Adres zostaje na stałe, nazwę zmienisz zawsze.'
    ),
    el('label', { className: 'lbl', htmlFor: 'f-studio' }, 'Nazwa studia'),
    input,
    preview,
    status,
    el('div', { className: 'actions' }, button)
  );
  return form;
}

// Right after the studio is made: the address, where it goes, and the next
// steps — each one skippable, the account already works.
export function screenWelcome({ studio, host, onBoardText, onFirst, onSkip }) {
  return el(
    'div',
    { className: 'screen' },
    el('span', { className: 'tag live' }, 'Tablica założona'),
    el('h1', {}, studio.name),
    el(
      'p',
      { className: 'sub' },
      'To jest adres Twojej tablicy. Wklej go w opis grupy na WhatsAppie i w bio na Instagramie.'
    ),
    linkLine(`https://${host}/${studio.slug}`),
    el('span', { className: 'section-label' }, 'Co dalej'),
    el(
      'button',
      { className: 'tile', type: 'button', onClick: onBoardText },
      el('h2', {}, 'Wpisz tekst tablicy'),
      el(
        'p',
        { className: 'meta' },
        'Klientki widzą go, gdy nie ma żadnego ogłoszenia. Jest już wpisany domyślny.'
      )
    ),
    el(
      'button',
      { className: 'tile', type: 'button', onClick: onFirst },
      el('h2', {}, 'Dodaj pierwsze ogłoszenie'),
      el('p', { className: 'meta' }, 'Terminy klikasz, plakat robi się sam.')
    ),
    el(
      'div',
      { className: 'actions' },
      el(
        'button',
        { className: 'btn third', type: 'button', onClick: onSkip },
        'Na razie wystarczy'
      )
    )
  );
}

export function screenSignedOut({ onSignIn, onSwitch, message, localDemoHref }) {
  return el(
    'div',
    { className: 'screen signed-out' },
    el('h1', {}, el('img', { src: '/icons/tapin-logo-turquoise.png', alt: 'Tapin', width: 260 })),
    el('p', { className: 'sub' }, 'Zaloguj się swoim kontem Google. Hasła nie zakładasz.'),
    message ? el('p', { className: 'note bad' }, message) : null,
    localDemoHref
      ? el(
          'p',
          { className: 'note' },
          'Lokalnie bez logowania: ',
          el('a', { href: localDemoHref }, 'otwórz podgląd demo')
        )
      : null,
    el(
      'div',
      { className: 'actions' },
      el(
        'button',
        { className: 'btn main', type: 'button', onClick: onSignIn },
        'Zaloguj się przez Google'
      ),
      el(
        'button',
        { className: 'btn third', type: 'button', onClick: onSwitch },
        'Zaloguj się innym kontem'
      )
    )
  );
}

export function screenLoading(text) {
  return loadingScreen(text);
}

export function screenStandingDetail({ studio, announcement, source, onEdit, url }) {
  const canvas = el('canvas');
  createLivePoster({ canvas, getStudio: () => studio, getFields: () => announcement })
    .redraw()
    .catch(console.error);
  return el(
    'div',
    { className: 'screen screen-standing-detail' },
    el('h1', {}, 'Wizytówka'),
    el('p', { className: 'sub' }, announcement.title),
    el('span', { className: 'section-label' }, 'Wejścia'),
    metricsBlock(source, { key: 'standing' }),
    el(
      'p',
      { className: 'note' },
      'Wizytówka nie przyjmuje zapisów. Wejścia są liczone, gdy jest widoczna na tablicy.'
    ),
    studio.standingViews === undefined
      ? el(
          'p',
          { className: 'note' },
          'Osobny licznik wizytówki zaczyna działać od tej aktualizacji. Wcześniejsze wejścia pozostają w statystykach całej tablicy.'
        )
      : null,
    el('span', { className: 'section-label' }, 'Jak widać na tablicy'),
    el('div', { className: 'preview' }, canvas),
    linkLine(url),
    el('p', { className: 'note' }, 'Link dla klientek'),
    el(
      'div',
      { className: 'actions' },
      el(
        'button',
        { className: 'btn third creator-edit', type: 'button', onClick: onEdit },
        'Edytuj'
      )
    )
  );
}

export {
  el,
  askConfirm,
  linkLine,
  screenNew,
  screenBoard,
  screenStats,
  screenStatsDetail,
  screenStudio,
};
