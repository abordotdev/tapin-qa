// Public pages. No account, no sign-in — the address is the whole entry point.
//
//   /studio-ani              the board (only public URL)
// Deep links /studio-ani/warsztaty redirect here; sign-ups stay on the board.

const version = new URL(import.meta.url).search;
const { attachPosterLink } = await import(`./content-link.js${version}`);
const { getStudioBySlug, listPublicAnnouncements, recordView } = await import(
  `./rest.js${version}`
);
const { readLocalAnswer, answer, takeBack } = await import(`./signup.js${version}`);
const { formatDate, isOnBoard, isStandingVisible, todayISO, withTimeout, sortOnBoard } =
  await import(`./dates.js${version}`);
const { formatPrice, formatPrices } = await import(`./price.js${version}`);
const { drawPoster, loadImage, loadArt, loadPosterFonts } = await import(`./poster.js${version}`);
const { weeklyDays } = await import(`./when.js${version}`);
const { standingAsAnnouncement } = await import(`./studio.js${version}`);
const { askConfirm } = await import(`./dom.js${version}`);

const loading = document.getElementById('loading');
const missing = document.getElementById('missing');
const trouble = document.getElementById('trouble');
const troubleDetail = document.getElementById('trouble-detail');
const boardView = document.getElementById('board');
const nameField = document.getElementById('studio-name');
const standingBox = document.getElementById('standing');
const standingField = document.getElementById('standing-text');
const announcementsBox = document.getElementById('announcements');
const pastBar = document.getElementById('past-bar');
const addressField = document.getElementById('address');

function show(element) {
  for (const candidate of [loading, missing, trouble, boardView]) {
    candidate.hidden = candidate !== element;
  }
}

// The owner cannot open a console, so the real error goes on the page.
function showTrouble(error) {
  console.error(error);
  troubleDetail.textContent = '';
  show(trouble);
}

function pathParts() {
  return location.pathname
    .split('/')
    .map((part) => decodeURIComponent(part).toLowerCase())
    .filter(Boolean);
}

function announcementCard(announcement) {
  const card = document.createElement('article');
  card.className = 'ann-card';

  const title = document.createElement('h2');
  title.textContent = announcement.title;
  card.append(title);

  if (announcement.whenText) {
    const when = document.createElement('p');
    when.className = 'when';
    when.textContent = announcement.whenText;
    card.append(when);
  }

  if (announcement.body) {
    const body = document.createElement('p');
    body.className = 'body';
    body.textContent = announcement.body;
    card.append(body);
  }

  if (formatPrices(announcement)) {
    card.append(labelled('Koszt', formatPrices(announcement), 'price'));
  }

  if (announcement.signupsUntil) {
    card.append(labelled('Ważne do', formatDate(announcement.signupsUntil), 'until'));
  }

  return card;
}

// Art + soft wash inside the card — same look as the poster, without canvas.
function renderPosterFace(studio, announcement) {
  const card = document.createElement('div');
  card.className = 'poster-card rendered-poster';
  const fallback = announcementCard(announcement);
  card.append(fallback);
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute(
    'aria-label',
    [
      studio.name,
      announcement.title,
      announcement.body,
      announcement.whenText,
      formatPrices(announcement) ? 'Koszt: ' + formatPrices(announcement) : '',
    ]
      .filter(Boolean)
      .join('. ')
  );
  const table =
    weeklyDays(announcement).length && ['table', 'calendar'].includes(announcement.scheduleStyle);
  if (table) {
    card.classList.add('rendered-timetable');
    card.tabIndex = 0;
    card.setAttribute('aria-label', 'Grafik tygodniowy');
  }
  (async () => {
    await loadPosterFonts();
    const [logo, artImage] = await Promise.all([
      studio.logoData ? loadImage(studio.logoData) : null,
      announcement.customArt ? loadImage(announcement.customArt) : loadArt(announcement.layout),
    ]);
    drawPoster(
      canvas,
      announcement,
      studio.name,
      { layout: announcement.layout, colour: announcement.colour },
      {
        logo,
        artImage,
        priceMode: announcement.priceMode,
        inkColour: announcement.inkColour || '',
        deadlineText: announcement.signupsUntil ? formatDate(announcement.signupsUntil) : '',
        priceText: formatPrice(announcement.price),
        logoScale: studio.logoScale,
        logoOffsetX: studio.logoOffsetX,
        logoOffsetY: studio.logoOffsetY,
      }
    );
    card.replaceChildren(canvas);
    attachPosterLink(canvas, announcement);
  })().catch((error) => console.error(error));
  return card;
}

function renderAnnouncementBlock(studio, announcement, { withSignup = true } = {}) {
  const block = document.createElement('section');
  block.className = 'ann-block';
  block.id = announcement.slug === 'standing' ? 'visiting-card' : announcement.slug || '';

  try {
    block.append(renderPosterFace(studio, announcement));
  } catch (error) {
    console.error(error);
    block.append(announcementCard(announcement));
  }

  if (withSignup && isOnBoard(announcement) && announcement.signupsEnabled !== false) {
    const signup = signupBox(studio.slug, announcement);
    signup.classList.add('signup-under-poster');
    block.append(signup);
  }

  return block;
}

// A value under its own small caption, so nothing on the page is a bare number.
function labelled(caption, value, className) {
  const box = document.createElement('div');
  box.className = `labelled ${className}`;

  const label = document.createElement('span');
  label.className = 'labelled-caption';
  label.textContent = caption;

  const text = document.createElement('span');
  text.className = 'labelled-value';
  text.textContent = value;

  box.append(label, text);
  return box;
}

// Sign-ups under the announcement on the studio board.
function signupBox(studioSlug, announcement) {
  const box = document.createElement('div');
  box.className = 'signup';

  const askName = announcement.askName !== false;
  const yesText = announcement.buttonText || 'Idę';
  const noText = announcement.declineText || 'Nie tym razem';
  const doneText = announcement.doneText || 'Jesteś zapisana. Do zobaczenia!';
  const form = document.createElement('form');
  const label = document.createElement('label');
  label.className = 'field-label';
  label.setAttribute('for', 'signup-name');
  label.textContent = 'Twoje imię';
  const input = document.createElement('input');
  input.id = 'signup-name';
  input.className = 'field';
  input.type = 'text';
  input.maxLength = 40;
  input.placeholder = 'np. Kasia';
  input.required = askName;
  input.autocomplete = 'given-name';
  if (!askName) {
    label.hidden = true;
    input.hidden = true;
  }
  const row = document.createElement('div');
  row.className = 'answer-row';
  const yes = document.createElement('button');
  yes.className = 'btn-yes';
  yes.type = 'submit';
  yes.textContent = yesText;
  const no = document.createElement('button');
  no.className = 'btn-no';
  no.type = 'button';
  no.textContent = noText;
  row.append(yes, no);
  form.append(label, input, row);

  const done = document.createElement('div');
  done.className = 'signup-done';
  const doneLine = document.createElement('p');
  const undoHint = document.createElement('p');
  const undo = document.createElement('button');
  undo.type = 'button';
  undo.className = 'btn-quiet';
  done.append(doneLine, undoHint, undo);

  const problem = document.createElement('p');
  problem.className = 'error-detail';
  problem.hidden = true;

  function render(stored) {
    if (stored?.pending) stored = null;
    form.hidden = Boolean(stored);
    done.hidden = !stored;
    if (!stored) return;
    undoHint.hidden = stored.status === 'no';
    undoHint.textContent = 'Jeśli nie możesz przyjść, wybierz „Odwołaj obecność” poniżej.';
    if (stored.status === 'no') {
      doneLine.textContent = stored.name ? `${stored.name} — ${noText.toLowerCase()}` : noText;
      undo.textContent = `Jednak ${yesText.toLowerCase()}`;
    } else {
      doneLine.textContent = stored.name ? `${stored.name} — ${doneText}` : doneText;
      undo.textContent = 'Odwołaj obecność';
    }
  }

  async function send(status) {
    if (yes.disabled || no.disabled) return;
    if (!isOnBoard(announcement)) {
      await renderBoard(currentStudio, currentAnnouncements);
      return;
    }
    const name = askName ? input.value.trim() : '';
    if (askName && !name && status === 'yes') {
      input.reportValidity();
      return;
    }
    yes.disabled = true;
    no.disabled = true;
    problem.hidden = true;
    try {
      if (
        !(await askConfirm({
          title: status === 'yes' ? yesText : noText,
          body: announcement.title,
          confirmLabel: status === 'yes' ? yesText : noText,
          cancelLabel: 'Wstecz',
        }))
      )
        return;
      const stored = await answer(studioSlug, announcement.slug, status, name);
      render(stored);
    } catch (error) {
      console.error(error);
      problem.textContent = error.message || 'Nie udało się zapisać. Spróbuj jeszcze raz.';
      problem.hidden = false;
    } finally {
      yes.disabled = false;
      no.disabled = false;
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    send('yes');
  });
  no.addEventListener('click', () => send('no'));

  undo.addEventListener('click', async () => {
    undo.disabled = true;
    problem.hidden = true;
    try {
      const stored = readLocalAnswer(studioSlug, announcement.slug);
      if (!stored) {
        render(null);
        return;
      }
      // "Idę" → odwołaj zapis (wraca do formularza). "Nie" → jednak Idę.
      if (stored.status === 'yes') {
        if (
          !(await askConfirm({
            title: 'Odwołać obecność?',
            body: announcement.title,
            confirmLabel: 'Odwołaj obecność',
            cancelLabel: 'Wstecz',
          }))
        )
          return;
        await takeBack(studioSlug, announcement.slug);
        render(null);
        return;
      }
      await takeBack(studioSlug, announcement.slug);
      const next = await answer(studioSlug, announcement.slug, 'yes', stored.name ?? '');
      render(next);
    } catch (error) {
      console.error(error);
      problem.textContent = 'Nie udało się zmienić odpowiedzi. Spróbuj jeszcze raz.';
      problem.hidden = false;
    } finally {
      undo.disabled = false;
    }
  });

  render(readLocalAnswer(studioSlug, announcement.slug));
  box.append(form, done, problem);
  return box;
}

const countedViews = new Set();
function countView(documentPath, standing = false) {
  const key = documentPath + (standing ? ':standing' : '');
  if (countedViews.has(key)) return;
  countedViews.add(key);
  recordView(documentPath, { standing }).catch((error) => {
    countedViews.delete(key);
    console.error(error);
  });
}

function clearBoardLook() {
  const wrap = document.querySelector('.wrap');
  if (!wrap) return;
  wrap.classList.remove(...[...wrap.classList].filter((name) => name.startsWith('board-look-')));
  wrap.classList.add('board-look-plain');
  wrap.style.setProperty('--board-bg', '#F7F7F5');
  wrap.style.removeProperty('--board-art');
}

function renderStudioHeader(studio) {
  document.title = `${studio.name} — tablica`;
  nameField.textContent = studio.name;
  addressField.textContent = `${location.host}/${studio.slug}`;
  clearBoardLook();
  pastBar.hidden = true;
  const header = document.querySelector('.board-header');
  let mark = header.querySelector('.studio-mark');
  if (studio.logoData) {
    if (!mark) {
      mark = document.createElement('img');
      mark.className = 'studio-mark';
      mark.alt = '';
      header.prepend(mark);
    }
    mark.src = studio.logoData;
  } else if (mark) {
    mark.remove();
  }
}

let boardDay = todayISO();
let currentStudio = null;
let currentAnnouncements = [];

async function renderBoard(studio, entries = null) {
  renderStudioHeader(studio);

  let announcements = [];
  let loadFailed = false;
  try {
    announcements = sortOnBoard(
      entries || (await withTimeout(listPublicAnnouncements(studio.slug)))
    );
    currentAnnouncements = announcements;
  } catch (error) {
    console.error(error);
    loadFailed = true;
  }

  const standing = isStandingVisible(studio, announcements) ? standingAsAnnouncement(studio) : null;

  const nodes = [];

  // Announcement first (with Idę), visiting card below.
  for (const entry of announcements) {
    nodes.push(renderAnnouncementBlock(studio, entry, { withSignup: true }));
    countView(`studios/${studio.slug}/announcements/${entry.slug}`);
  }

  if (standing) {
    nodes.push(renderAnnouncementBlock(studio, standing, { withSignup: false }));
    countView(`studios/${studio.slug}`, true);
  }

  if (loadFailed) {
    const notice = document.createElement('p');
    notice.setAttribute('role', 'alert');
    notice.textContent = 'Nie udało się pobrać ogłoszenia. Pokazujemy wizytówkę studia.';
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = 'Spróbuj ponownie';
    retry.addEventListener('click', () => renderBoard(studio));
    nodes.push(notice, retry);
  }

  if (announcements.length || standing) {
    standingBox.hidden = true;
  } else {
    standingField.textContent = studio.standingText ?? '';
    standingBox.hidden = !standingField.textContent;
  }

  announcementsBox.replaceChildren(...nodes);
  show(boardView);
}

async function render() {
  const [studioSlug, announcementSlug] = pathParts();
  if (!studioSlug) {
    show(missing);
    return;
  }

  // Only /pilates is public — old deep links land on the board.
  if (announcementSlug) {
    history.replaceState(null, '', `/${studioSlug}`);
  }

  let studio;
  try {
    studio = await withTimeout(getStudioBySlug(studioSlug));
  } catch (error) {
    console.error(error);
    showTrouble(error);
    return;
  }
  if (!studio) {
    show(missing);
    return;
  }

  countView(`studios/${studioSlug}`);
  currentStudio = studio;
  await renderBoard(studio);
}

// A tab left open overnight must expire without a page reload or owner action.
function refreshExpiry() {
  const day = todayISO();
  if (day === boardDay || !currentStudio) return;
  boardDay = day;
  renderBoard(currentStudio, currentAnnouncements).catch(showTrouble);
}
setInterval(refreshExpiry, 1000);
document.addEventListener('visibilitychange', refreshExpiry);
window.addEventListener('focus', refreshExpiry);
render().catch(showTrouble);
