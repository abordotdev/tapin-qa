// Owner panel: sign in, then move between the screens from the mockup.
//
//   #/            start — what is on the board + stats
//   #/more        history, drafts, reuse, account
//   #/board       visiting card
//   #/studio      account — logo, studio name, sign-out
//   #/new         new announcement (optionally prefilled from #/new?from=<slug>)
//   #/edit/<slug> change an existing announcement, same address
//   #/ann/<slug>  announcement detail — WhatsApp, picture, who is coming
//   #/look/<slug> layout and colour of the poster
//   #/reuse       pick an earlier announcement to copy
//
// Data goes through studio.js (REST); only sign-in touches the Firebase SDK.

const version = new URL(import.meta.url).search;
const { auth } = await import(`./firebase.js${version}`);
const { isAllowed } = await import(`./access.js${version}`);
const ui = await import(`./panel-ui.js${version}`);
const { attachPosterLink } = await import(`./content-link.js${version}`);
const { loadCreatorDraft, saveCreatorDraft, clearCreatorDraft } = await import(
  `./creator-drafts.js${version}`
);
const { currentPeriods, standingStatistics } = await import(`./statistics.js${version}`);
const { refreshMetrics } = await import(`./stats-ui.js${version}`);
const { applyPearlScreen, pearlHeader } = await import(`./pearl.js${version}`);
const {
  createAnnouncement,
  createStudio,
  getStudioByOwner,
  listAnnouncements,
  listSignups,
  saveStandingBoard,
  standingAsAnnouncement,
  saveStandingOnBoard,
  saveStudioLogo,
  saveLogoTransform,
  saveStudioName,
  setAnnouncementVisibility,
  loadStandingHistory,
  migrateAnnouncements,
  getStudioBySlug,
  deleteAnnouncement,
  formatDate,
  todayISO,
  updateAnnouncement,
} = await import(`./studio.js${version}`);
const { canvasToBlob, drawPoster, loadArt, loadImage, posterFileName, loadPosterFonts } =
  await import(`./poster.js${version}`);
const { formatPrice } = await import(`./price.js${version}`);
const {
  whatsappLink: buildWhatsAppLink,
  whatsappText,
  posterShareData,
} = await import(`./share.js${version}`);
const { canPutOnBoard, boardFullMessage, otherOnBoard, replaceOnBoardMessage } = await import(
  `./dates.js${version}`
);
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from '/vendor/firebase-auth.js';

const provider = new GoogleAuthProvider();
// Without this Google silently reuses whichever account it saw last.
provider.setCustomParameters({ prompt: 'select_account' });

const app = document.getElementById('app');
const host = location.host;

let user = null;
let studio = null;
let announcements = [];
let signInMessage = '';
let sessionUid;
let switchingAccount = false;

function idToken() {
  return auth.currentUser.getIdToken();
}

function boardUrl() {
  return `${location.origin}/${studio.slug}`;
}

function findAnnouncement(slug) {
  return announcements.find((entry) => entry.slug === slug) ?? null;
}

function navKey() {
  const hash = location.hash.replace(/^#\/?/, '');
  const head = hash.split('?')[0].split('/')[0];
  if (head === 'new' || head === 'edit') return 'new';
  if (
    head === 'more' ||
    head === 'reuse' ||
    head === 'board' ||
    head === 'stats' ||
    head === 'history' ||
    head === 'studio'
  ) {
    return 'more';
  }
  return 'start';
}

function go(target) {
  if (location.hash === target) {
    return route();
  }
  location.hash = target;
}

function render(screen, { back = true, nav = true } = {}) {
  if (switchingAccount) return;
  let screenKey = location.hash.replace(/^#\/?/, '').split(/[/?]/)[0] || 'home';
  if (screen.classList.contains('signed-out')) screenKey = 'login';
  else if (screen.querySelector('#f-studio')) screenKey = 'wizard';
  else if (!screen.querySelector('h1')) screenKey = 'loading';
  const enhance = applyPearlScreen(screen, screenKey);
  const parts = [
    pearlHeader({
      back,
      onBack: () => (history.length > 1 ? history.back() : go('#/')),
      onHome:
        back && studio
          ? async () => {
              await reload();
              go('#/');
            }
          : null,
      // Konto jest w Więcej — na home bez kółka z inicjałem.
      onAccount: back ? () => go('#/studio') : null,
    }),
    screen,
  ];
  if (nav && studio) {
    parts.push(
      ui.bottomNav({
        active: navKey(),
        onStart: () => go('#/'),
        onNew: () => go('#/new'),
        onMore: () => go('#/more'),
        onRefresh: async () => {
          const button = app.querySelectorAll('.bottom-nav-item')[2];
          if (button?.disabled) return;
          if (button) {
            button.disabled = true;
            button.classList.add('is-pressed');
          }
          await new Promise((resolve) => setTimeout(resolve, 220));
          await hardRefresh();
        },
      })
    );
  }
  app.replaceChildren(...parts);
  enhance();
  window.scrollTo(0, 0);
}

async function ensureBoardSlot(announcement) {
  announcements = await listAnnouncements(studio.slug, await idToken());
  if (canPutOnBoard(announcements, announcement)) return {};
  const others = otherOnBoard(announcements, announcement);
  if (!others.length) {
    await ui.askConfirm({
      title: 'Tablica jest pełna',
      body: boardFullMessage(),
      confirmLabel: 'OK',
      cancelLabel: 'Zamknij',
    });
    return false;
  }
  const previous = others[0];
  const ok = await ui.askConfirm({
    title: 'Masz już ogłoszenie na tablicy',
    body: replaceOnBoardMessage(previous.title),
    confirmLabel: 'Tak',
    cancelLabel: 'Anuluj',
  });
  if (!ok) return false;
  return { replaceSlug: previous.slug };
}

async function hardRefresh() {
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((registration) => registration.unregister()));
    }
    if (window.caches) {
      const names = await caches.keys();
      await Promise.all(names.map((name) => caches.delete(name)));
    }
  } catch (error) {
    console.error(error);
  }
  window.location.reload();
}

async function checkAppVersion() {
  try {
    const response = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!response.ok) return;
    const data = await response.json();
    const build = String(data.build || '');
    if (!build) return;
    const key = 'tapin-app-build';
    const seen = localStorage.getItem(key);
    if (!seen) {
      localStorage.setItem(key, build);
      return;
    }
    if (seen === build) return;
    if (!document.body || document.querySelector('.update-banner')) return;
    const bar = document.createElement('div');
    bar.className = 'update-banner';
    bar.innerHTML =
      '<span>Jest nowa wersja aplikacji.</span> <button type="button">Odśwież</button>';
    bar.querySelector('button').addEventListener('click', async () => {
      localStorage.setItem(key, build);
      await hardRefresh();
    });
    document.body.prepend(bar);
  } catch (error) {
    console.error(error);
  }
}

window.addEventListener('focus', () => {
  checkAppVersion();
});
checkAppVersion();
setInterval(checkAppVersion, 5 * 60 * 1000);

async function reload() {
  const token = await idToken();
  const fresh = await getStudioBySlug(studio.slug, token);
  if (fresh) Object.assign(studio, fresh);
  announcements = await listAnnouncements(studio.slug, token);
  studio.standingHistory = await loadStandingHistory(studio.slug, token);
  announcements = await migrateAnnouncements(studio.slug, announcements, token);
  Object.assign(studio, currentPeriods(studio));
  for (const entry of announcements) Object.assign(entry, currentPeriods(entry));
}

// ------------------------------------------------------------ screens

function showStart() {
  render(
    ui.screenStart({
      studio,
      announcements,
      host,
      onOpen: (announcement) => go(`#/ann/${announcement.slug}`),
      onNew: () => go('#/new'),
      onBoard: () => go('#/board'),
      onStats: () => go('#/stats'),
      onToggleStanding: async (wantOn) => {
        if (
          !wantOn &&
          !(await ui.askConfirm({
            title: 'Ukryć wizytówkę obok ogłoszenia?',
            body: 'Na tablicy zostanie ogłoszenie. Gdy wygaśnie lub je zdejmiesz, wizytówka pojawi się automatycznie, nawet jeśli jest odznaczona.',
            confirmLabel: 'Ukryj obok ogłoszenia',
            cancelLabel: 'Anuluj',
          }))
        ) {
          showStart();
          return;
        }
        studio.standingOnBoard = await saveStandingOnBoard(
          studio.slug,
          wantOn,
          studio,
          await idToken()
        );
        showStart();
      },
      onToggleBoard: async (announcement, wantOn) => {
        if (
          !wantOn &&
          !(await ui.askConfirm({
            title: 'Zdjąć ogłoszenie z tablicy?',
            body: 'Ogłoszenie zostanie w historii. Na tablicy zostanie wizytówka — żaden szkic ani wcześniejsze ogłoszenie nie pojawi się automatycznie. Nowe dodasz przyciskiem „Dodaj nowe ogłoszenie”.',
            confirmLabel: 'Zdejmij ogłoszenie',
            cancelLabel: 'Anuluj',
          }))
        ) {
          showStart();
          return;
        }
        let publication = {};
        if (wantOn) {
          publication = await ensureBoardSlot(announcement);
          if (!publication) {
            showStart();
            return;
          }
        }
        await setAnnouncementVisibility(
          studio.slug,
          announcement.slug,
          wantOn ? 'live' : 'off',
          await idToken(),
          publication
        );
        await reload();
        showStart();
      },
    }),
    { back: false }
  );
}

function showMore() {
  render(
    ui.screenMore({
      studio,
      onHistory: () => go('#/history'),
      onStudio: () => go('#/studio'),
      onStats: () => go('#/stats'),
    }),
    { back: false }
  );
}

function showHistory() {
  render(
    ui.screenHistory({
      announcements,
      onOpen: (announcement) => go(`#/ann/${announcement.slug}`),
    })
  );
}

function showStats() {
  render(
    ui.screenStats({
      studio,
      announcements,
      onOpenStanding: () => go('#/card'),
      onOpenAnnouncement: (entry) => go(`#/ann/${encodeURIComponent(entry.slug)}`),
    })
  );
}

function showStatsDetail(kind) {
  if (kind === 'standing') {
    return go('#/card');
  }
  const entry = findAnnouncement(decodeURIComponent(kind));
  if (!entry) return go('#/stats');
  render(
    ui.screenStatsDetail({
      title: entry.title || 'Ogłoszenie',
      subtitle: entry.signupsUntil ? `Ważne do ${formatDate(entry.signupsUntil)}` : '',
      source: entry,
      includeYear: false,
      onBack: () => go('#/stats'),
    })
  );
}

function showStandingDetail() {
  const announcement = standingAsAnnouncement(studio);
  render(
    ui.screenStandingDetail({
      studio,
      announcement,
      source: standingStatistics(studio),
      onEdit: () => go('#/board/edit'),
      url: boardUrl(),
    })
  );
}

let metricsRequest;
async function fetchMetrics() {
  if (metricsRequest) return metricsRequest;
  const slug = studio.slug;
  metricsRequest = (async () => {
    const token = await idToken();
    const [fresh, entries] = await Promise.all([
      getStudioBySlug(slug, token),
      listAnnouncements(slug, token),
    ]);
    if (!studio || studio.slug !== slug) return;
    if (!fresh) throw new Error('Nie udało się pobrać studia.');
    Object.assign(studio, fresh, currentPeriods(fresh));
    announcements = entries;
    refreshMetrics(app, studio, announcements);
    app.querySelector('[data-metrics-error]')?.remove();
  })().finally(() => {
    metricsRequest = null;
  });
  return metricsRequest;
}

async function refreshVisibleMetrics() {
  if (!studio || !user || document.hidden) return;
  const head = location.hash.replace(/^#\/?/, '').split('/')[0];
  if (!['', 'stats', 'ann', 'card'].includes(head)) return;
  try {
    await fetchMetrics();
  } catch (error) {
    console.error(error);
    if (!app.querySelector('[data-metrics-error]'))
      app
        .querySelector('.screen')
        ?.append(
          ui.el(
            'p',
            { className: 'note bad', role: 'alert', 'data-metrics-error': '' },
            'Nie udało się odświeżyć wyników. Pokazujemy ostatnio pobrane dane.',
            ui.el(
              'button',
              { className: 'btn third', type: 'button', onClick: refreshVisibleMetrics },
              'Spróbuj ponownie'
            )
          )
        );
  }
}
window.addEventListener('focus', refreshVisibleMetrics);
document.addEventListener('visibilitychange', refreshVisibleMetrics);
setInterval(refreshVisibleMetrics, 30000);

async function saveVisibleStanding(fields) {
  return saveStandingBoard(
    studio.slug,
    { ...fields, signupsUntil: '', signupsEnabled: false, standingOnBoard: true },
    studio,
    await idToken()
  );
}

async function showBoardChoice() {
  const slug = studio.slug;
  const uid = user.uid;
  const requestedHash = location.hash;
  const token = await idToken();
  const draft = await loadCreatorDraft(slug, 'card', token);
  const fields = { ...standingAsAnnouncement(studio), ...draft?.fields };
  const canvas = await previewCanvas(fields);
  if (user?.uid !== uid || studio?.slug !== slug || location.hash !== requestedHash) return;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Aktualna wizytówka');
  canvas.setAttribute('aria-description', fields.title || '');
  const preview = ui.el('div', { className: 'preview card-entry-preview' }, canvas);
  const choice = (label, description, mode) =>
    ui.el(
      'button',
      {
        className: `card-choice card-choice-${mode} btn second`,
        type: 'button',
        onClick: async () => {
          if (mode === 'new') {
            const slug = studio.slug;
            const token = await idToken();
            const draft = await loadCreatorDraft(slug, 'card', token);
            if (
              draft &&
              !(await ui.askConfirm({
                title: 'Zacząć od czystego formularza?',
                body: 'Niezakończony szkic nowej wizytówki zostanie zastąpiony. Opublikowana wizytówka pozostanie bez zmian.',
                confirmLabel: 'Utwórz nową',
                cancelLabel: 'Wróć do szkicu',
              }))
            ) {
              go('#/board/new');
              return;
            }
            if (draft) await clearCreatorDraft(slug, 'card', token);
          }
          go('#/board/' + mode);
        },
      },
      ui.el('strong', {}, label),
      ui.el('span', {}, description)
    );
  render(
    ui.el(
      'div',
      { className: 'screen card-entry' },
      ui.el('h1', {}, 'Wizyt\u00f3wka'),
      preview,
      draft
        ? ui.el(
            'p',
            { className: 'note' },
            'Szkic — widoczny tylko dla Ciebie. Kliknij Zapisz w edytorze, aby zmienić wizytówkę dla klientek.'
          )
        : null,
      choice('Utw\u00f3rz now\u0105', 'Nowa \u2014 czysty formularz', 'new'),
      choice(
        'Edytuj',
        draft ? 'Kontynuuj zapisane zmiany' : 'Edytuj dane w istniejącej wizytówce',
        'edit'
      ),
      ui.el(
        'button',
        {
          className: 'btn main pearl-whatsapp',
          type: 'button',
          onClick: () => shareToWhatsApp(standingAsAnnouncement(studio)),
        },
        'Opublikuj na WhatsApp'
      )
    )
  );
  attachPosterLink(canvas, fields);
}

async function showBoard(mode = 'edit') {
  const slug = studio.slug;
  const uid = user.uid;
  const key = 'card';
  const requestedHash = location.hash;
  const savedDraft = await loadCreatorDraft(slug, key, await idToken());
  if (user?.uid !== uid || studio?.slug !== slug || location.hash !== requestedHash) return;
  const editStudio =
    mode === 'new'
      ? Object.fromEntries(Object.entries(studio).filter(([key]) => !key.startsWith('standing')))
      : studio;
  const saveDraft = async (fields, step) =>
    saveCreatorDraft(slug, key, fields, step, await idToken());
  const saveCard = async (fields) => {
    const saved = await saveVisibleStanding(fields);
    Object.assign(studio, saved);
    await clearCreatorDraft(slug, key, await idToken());
    history.replaceState(null, '', '#/board/edit');
  };
  render(
    ui.screenBoard({
      studio: editStudio,
      savedDraft,
      onAutoSave: saveDraft,
      onSave: saveCard,
      onWhatsApp: async (fields) => {
        await saveCard(fields);
        shareToWhatsApp(fields);
      },
      onPoster: (fields) => downloadPoster({ ...fields, slug: 'standing' }),
    })
  );
}

function showStudio() {
  render(
    ui.screenStudio({
      studio,
      host,
      email: user?.email || '',
      onSaveName: async (name) => {
        const saved = await saveStudioName(studio.slug, name, studio, await idToken());
        studio.name = saved;
        const account = document.querySelector('.topbar .account');
        if (account) account.textContent = saved.trim().charAt(0).toUpperCase() || '•';
        return saved;
      },
      onLogo: async (logoData) => {
        await saveStudioLogo(studio.slug, logoData, studio, await idToken());
        studio.logoData = logoData;
      },
      onLogoTransform: async (transform) => {
        const saved = await saveLogoTransform(studio.slug, transform, studio, await idToken());
        Object.assign(studio, saved);
        return saved;
      },
      onSignOut: async () => {
        if (
          await ui.askConfirm({
            title: 'Wylogować się?',
            body: 'Wrócisz do ekranu logowania.',
            confirmLabel: 'Wyloguj',
            cancelLabel: 'Zostań',
          })
        ) {
          await signOut(auth);
        }
      },
    })
  );
}

async function saveEditorAnnouncement(fields, existing) {
  const publication = await ensureBoardSlot(existing);
  if (!publication) throw new Error('Anulowano — na tablicy zostało poprzednie ogłoszenie.');
  const data = { ...fields, visibility: 'live' };
  let entry;
  if (existing) {
    await updateAnnouncement(studio.slug, existing.slug, data, await idToken(), publication);
    entry = { ...existing, ...data };
  } else entry = await createAnnouncement(studio.slug, data, await idToken(), publication);
  // Remember the committed record before any later reads can fail. Retrying
  // after a refresh failure must never create a second announcement.
  announcements = announcements.filter((item) => item.slug !== entry.slug);
  if (publication.replaceSlug) {
    const previous = findAnnouncement(publication.replaceSlug);
    if (previous) previous.visibility = 'off';
  }
  announcements.push(entry);
  return entry;
}

async function showAnnouncementEditor({ existing = null, draft = null } = {}) {
  const slug = studio.slug;
  const uid = user.uid;
  let key = existing ? 'ann-' + existing.slug : draft ? 'reuse-' + draft.slug : 'announcement-new';
  const requestedHash = location.hash;
  const savedDraft = await loadCreatorDraft(slug, key, await idToken());
  if (user?.uid !== uid || studio?.slug !== slug || location.hash !== requestedHash) return;
  let savedEntry = existing;
  const publish = async (fields) => {
    savedEntry = await saveEditorAnnouncement(fields, savedEntry);
    await clearCreatorDraft(slug, key, await idToken());
    key = 'ann-' + savedEntry.slug;
    history.replaceState(null, '', '#/edit/' + encodeURIComponent(savedEntry.slug));
    return savedEntry;
  };
  const saveDraft = async (fields, step) =>
    saveCreatorDraft(slug, key, fields, step, await idToken());
  render(
    ui.screenNew({
      existing,
      draft,
      savedDraft,
      studio,
      todayIso: todayISO(),
      onAutoSave: saveDraft,
      onSave: publish,
      onWhatsApp: async (fields) => shareToWhatsApp(await publish(fields)),
      onPoster: downloadPoster,
    })
  );
}

function showNew(fromSlug) {
  return showAnnouncementEditor({ draft: fromSlug ? findAnnouncement(fromSlug) : null });
}

function showEdit(slug) {
  const existing = findAnnouncement(slug);
  if (!existing) return go('#/');
  return showAnnouncementEditor({ existing });
}

async function showReady(slug) {
  const requestedHash = location.hash;
  const announcement = findAnnouncement(slug);
  if (!announcement) return go('#/');

  let signups = [];
  let signupsError = null;
  try {
    signups = await listSignups(studio.slug, slug, await idToken());
  } catch (error) {
    signupsError = error;
    console.error(error);
  }

  if (location.hash !== requestedHash) return;
  render(
    ui.screenReady({
      announcement,
      studio,
      url: boardUrl(),
      signups,
      signupsError,
      onLoadSignups: async () => listSignups(studio.slug, slug, await idToken()),
      onRetrySignups: () => showReady(slug),
      onWhatsApp: () => shareToWhatsApp(announcement),
      onEdit: () => go(`#/edit/${slug}`),
      onTakeDown: async () => {
        if (
          !(await ui.askConfirm({
            title: 'Zdjąć z tablicy?',
            body: 'Ogłoszenie zostanie w historii.',
            confirmLabel: 'Zdejmij',
            cancelLabel: 'Anuluj',
          }))
        ) {
          return;
        }
        await setAnnouncementVisibility(studio.slug, slug, 'off', await idToken());
        announcement.visibility = 'off';
        await reload();
        go('#/');
      },
      onDelete: async () => {
        if (
          !(await ui.askConfirm({
            title: 'Usunąć na zawsze?',
            body: `„${announcement.title}” — zniknie z historii.`,
            confirmLabel: 'Usuń',
            cancelLabel: 'Anuluj',
            danger: true,
          }))
        ) {
          return;
        }
        await deleteAnnouncement(studio.slug, slug, await idToken());
        await reload();
        go('#/');
      },
    })
  );
}

async function downloadPoster(announcement, preparedCanvas) {
  const canvas = preparedCanvas || (await previewCanvas(announcement));
  const blob = await canvasToBlob(canvas);
  if (!blob) throw new Error('Nie udało się przygotować obrazka. Spróbuj ponownie.');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = posterFileName(announcement);
  document.body.append(link);
  link.click();
  link.remove();
  // Keep the object URL alive until the browser has started the download.
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// "Podgląd" on the creator: draw what the poster would be, without saving.
async function previewCanvas(fields) {
  await loadPosterFonts();
  const canvas = document.createElement('canvas');
  let logo = null;
  if (studio.logoData) {
    try {
      logo = await loadImage(studio.logoData);
    } catch (error) {
      console.error(error);
    }
  }
  let artImage = null;
  if (fields.customArt) {
    try {
      artImage = await loadImage(fields.customArt);
    } catch (error) {
      console.error(error);
    }
  } else {
    artImage = await loadArt(fields.layout);
  }
  const logoScale = Number(studio.logoScale);
  drawPoster(
    canvas,
    fields,
    studio.name,
    { layout: fields.layout, colour: fields.colour },
    {
      logo,
      artImage,
      priceMode: fields.priceMode === 'text' ? 'text' : 'circle',
      inkColour: fields.inkColour || '',
      deadlineText: fields.signupsUntil ? formatDate(fields.signupsUntil) : '',
      priceText: formatPrice(fields.price),
      logoScale: Number.isFinite(logoScale) ? logoScale : undefined,
      logoOffsetX: studio.logoOffsetX,
      logoOffsetY: studio.logoOffsetY,
    }
  );
  return canvas;
}

function showReuse() {
  go('#/history');
}

function whatsappLink(announcement) {
  return buildWhatsAppLink(announcement, boardUrl());
}

function shareToWhatsApp(announcement) {
  ui.shareDialog({
    text: whatsappText(announcement, boardUrl()),
    textUrl: whatsappLink(announcement),
    prepare: async () => {
      const canvas = await previewCanvas(announcement);
      const blob = await canvasToBlob(canvas);
      if (!blob) throw new Error('Poster image is empty');
      const file = new File([blob], posterFileName(announcement), { type: 'image/png' });
      return posterShareData(announcement, boardUrl(), file);
    },
  });
}

// ------------------------------------------------------------ routing

async function route() {
  if (!user) return;
  if (!studio) {
    render(
      ui.screenWizard({
        host,
        onCreate: async (name) => {
          studio = await createStudio({ name, ownerUid: user.uid, token: await idToken() });
          announcements = [];
          go('#/welcome');
        },
      }),
      { back: false }
    );
    return;
  }

  const hash = location.hash.replace(/^#\/?/, '');
  const [path, query] = hash.split('?');
  const [head, tail] = path.split('/');
  const params = new URLSearchParams(query ?? '');

  if (['', 'stats', 'ann', 'card'].includes(head)) {
    const requestedHash = location.hash;
    await fetchMetrics();
    if (location.hash !== requestedHash) return;
  }

  switch (head) {
    case 'card':
      return showStandingDetail();
    case 'board':
      return ['new', 'edit'].includes(tail) ? showBoard(tail) : showBoardChoice();
    case 'more':
      return showMore();
    case 'history':
      return showHistory();
    case 'stats':
      return tail ? showStatsDetail(tail) : showStats();
    case 'studio':
      return showStudio();
    case 'new':
      return showNew(params.get('from'));
    case 'edit':
      return showEdit(decodeURIComponent(tail ?? ''));
    case 'ann':
      return showReady(decodeURIComponent(tail ?? ''));
    case 'look':
      return go('#/edit/' + encodeURIComponent(decodeURIComponent(tail ?? '')));
    case 'reuse':
      return showReuse();
    case 'welcome':
      return render(
        ui.screenWelcome({
          studio,
          host,
          onBoardText: () => go('#/board'),
          onFirst: () => go('#/new'),
          onSkip: () => go('#/'),
        }),
        { back: false, nav: false }
      );
    default:
      return showStart();
  }
}

window.addEventListener('hashchange', () =>
  route().catch((error) => {
    console.error(error);
    render(ui.screenLoading('Nie udało się otworzyć ekranu. Odśwież panel i spróbuj ponownie.'));
  })
);
let displayedDay = todayISO();
setInterval(() => {
  const day = todayISO();
  if (day === displayedDay || !studio) return;
  displayedDay = day;
  if (['', '#/', '#'].includes(location.hash)) showStart();
}, 1000);

// ------------------------------------------------------------ sign-in

async function startSignIn() {
  signInMessage = '';
  try {
    await signInWithPopup(auth, provider);
  } catch (error) {
    const popupFailed =
      error.code === 'auth/popup-blocked' ||
      error.code === 'auth/operation-not-supported-in-this-environment';
    if (popupFailed) {
      await signInWithRedirect(auth, provider);
      return;
    }
    const cancelled =
      error.code === 'auth/cancelled-popup-request' || error.code === 'auth/popup-closed-by-user';
    if (!cancelled) {
      signInMessage = 'Nie udało się zalogować. Spróbuj jeszcze raz.';
      showSignedOut();
    }
  }
}

function showSignedOut() {
  const local =
    location.hostname === 'localhost' ||
    location.hostname === '127.0.0.1' ||
    location.hostname === '[::1]';
  render(
    ui.screenSignedOut({
      message: signInMessage,
      localDemoHref: local ? '/demo/' : null,
      onSignIn: startSignIn,
      onSwitch: async () => {
        await signOut(auth);
        await startSignIn();
      },
    }),
    { back: false }
  );
}

let authAnswered = false;
setTimeout(() => {
  if (!authAnswered) {
    render(
      ui.screenLoading('Nie udało się otworzyć aplikacji. Sprawdź połączenie i spróbuj ponownie.'),
      { back: false, nav: false }
    );
  }
}, 20000);

onAuthStateChanged(auth, async (signedIn) => {
  const nextUid = signedIn?.uid ?? null;
  if (sessionUid !== undefined && sessionUid !== nextUid) {
    // Discard pending screens and requests from the previous account together.
    switchingAccount = true;
    user = null;
    studio = null;
    announcements = [];
    app.replaceChildren();
    location.reload();
    return;
  }
  sessionUid = nextUid;
  authAnswered = true;
  user = signedIn;
  if (!user) {
    studio = null;
    announcements = [];
    showSignedOut();
    return;
  }

  render(ui.screenLoading(), { back: false });
  try {
    const token = await idToken();
    studio = await getStudioByOwner(user.uid, token);
    if (!studio && !(await isAllowed(user.email, token))) {
      signInMessage = `Konto ${user.email ?? 'bez adresu'} nie ma tu dostępu. Wybierz inne konto.`;
      sessionUid = null;
      await signOut(auth);
      return;
    }
  } catch (error) {
    console.error(error);
    render(ui.screenLoading('Nie udało się pobrać studia. Odśwież panel i spróbuj ponownie.'));
    return;
  }

  try {
    if (studio) await reload();
    await route();
  } catch (error) {
    render(ui.screenLoading('Nie udało się pobrać danych. Odśwież panel i spróbuj ponownie.'));
    console.error(error);
  }
});
