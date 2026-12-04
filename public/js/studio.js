// One board per studio. The document id in `studios` is the public address,
// so picking a free id is the same thing as picking a free address.
//
// All reading and writing goes through rest.js rather than the Firestore SDK,
// because the SDK's streaming connection is cut by common browser extensions.

const version = new URL(import.meta.url).search;
const { priceItems } = await import(`./price.js${version}`);
const { linkData } = await import(`./content-link.js${version}`);
export const {
  dateSuffixForSlug,
  formatDate,
  isCurrent,
  todayISO,
  weekStartISO,
  monthKeyISO,
  yearKeyISO,
  withTimeout,
  isOnBoard,
  expiryMillis,
} = await import(`./dates.js${version}`);
const {
  createDocument,
  listDocuments,
  readDocument,
  commitWrites,
  updateWrite,
  documentName,
  findStudioByOwner,
  getAnnouncement,
  getStudioBySlug,
  listAnnouncements,
  listSignups,
  updateFields,
} = await import(`./rest.js${version}`);

const { parseHistory, serializeHistory } = await import(`./history.js${version}`);

export { getAnnouncement, getStudioBySlug, listAnnouncements, listSignups };

// Addresses the app needs for itself.
const RESERVED = [
  'panel',
  'demo',
  'css',
  'js',
  'index',
  'board',
  'admin',
  'api',
  'static',
  'vendor',
  'icons',
];

const POLISH = { ą: 'a', ć: 'c', ę: 'e', ł: 'l', ń: 'n', ó: 'o', ś: 's', ź: 'z', ż: 'z' };

export function slugify(name) {
  return String(name ?? '')
    .toLowerCase()
    .replace(/[ąćęłńóśźż]/g, (letter) => POLISH[letter])
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

export const DEFAULT_STANDING_TEXT =
  'Nic nowego w tej chwili. Zajęcia idą normalnie — do zobaczenia na macie.';

export const SIGNUP_DEFAULTS = {
  signupsEnabled: true,
  askName: true,
  buttonText: 'Idę',
  declineText: 'Nie tym razem',
  doneText: 'Jesteś zapisana. Do zobaczenia!',
};

// The address is claimed by creating the document, and a taken id is refused by
// the server: "studio-ani" busy becomes "studio-ani-2", then "-3", and so on.
export async function createStudio({ name, ownerUid, token }) {
  const base = slugify(name) || 'studio';
  const data = {
    ownerUid,
    name: name.trim(),
    standingText: DEFAULT_STANDING_TEXT,
    createdAt: new Date().toISOString(),
  };

  for (let suffix = 1; suffix < 50; suffix += 1) {
    const slug = suffix === 1 ? base : `${base}-${suffix}`;
    if (RESERVED.includes(slug)) continue;
    const created = await createDocument('studios', slug, data, token);
    if (created) return created;
  }
  throw new Error('Nie udało się znaleźć wolnego adresu');
}

export async function getStudioByOwner(ownerUid, token) {
  return findStudioByOwner(ownerUid, token);
}

export async function saveStandingText(slug, standingText, token) {
  await updateFields(`studios/${slug}`, { standingText }, token);
}

const STANDING_FIELDS = [
  'PriceItems',
  'ScheduleState',
  'TitleAlign',
  'BodyAlign',
  'TitleSize',
  'BodySize',
  'TitleItalic',
  'BodyItalic',
  'LinkUrl',
  'LinkLabel',
  'LinkColour',
  'Title',
  'WhenText',
  'WhenSlots',
  'Price',
  'Layout',
  'Colour',
  'PriceMode',
  'InkColour',
  'BackgroundColour',
  'ScheduleStyle',
  'HeadingColour',
  'HeadingBold',
  'BodyBold',
  'CustomArt',
];

function standingPatch(fields) {
  const clean = standingData(fields);
  const patch = { standingText: clean.body, boardLayout: clean.layout, standingSignupsUntil: '' };
  for (const suffix of STANDING_FIELDS) {
    const key = suffix[0].toLowerCase() + suffix.slice(1);
    if (clean[key] !== undefined) patch['standing' + suffix] = clean[key];
  }
  return patch;
}

async function historyState(slug, token) {
  const fresh = await readDocument('studios/' + slug, token);
  if (!fresh) throw new Error('Nie znaleziono studia. Odśwież panel.');
  const privateDoc = await readDocument('studios/' + slug + '/private/history', token);
  return { fresh, privateDoc, entries: parseHistory(privateDoc?.entries ?? fresh.standingHistory) };
}

async function commitStanding(slug, state, patch, entries, token) {
  const standingHistory = serializeHistory(entries);
  const writes = [
    updateWrite('studios/' + slug, patch, {
      updateTime: state.fresh.updateTime,
      deleteFields: ['standingHistory'],
    }),
    updateWrite(
      'studios/' + slug + '/private/history',
      {
        entries: standingHistory,
        ...(state.fresh.standingHistory !== undefined
          ? { legacy: state.fresh.standingHistory }
          : {}),
      },
      state.privateDoc ? { updateTime: state.privateDoc.updateTime } : { exists: false }
    ),
  ];
  await commitWrites(writes, token);
  return { ...patch, standingHistory };
}

export async function migrateAnnouncements(studioSlug, announcements, token) {
  const updates = announcements.filter(
    (entry) => entry.visibility === undefined || entry.expiresAtMillis === undefined
  );
  for (let start = 0; start < updates.length; start += 400) {
    const page = updates.slice(start, start + 400);
    await commitWrites(
      page.map((entry) =>
        updateWrite(
          `studios/${studioSlug}/announcements/${entry.slug}`,
          {
            visibility: entry.visibility || 'live',
            expiresAtMillis: expiryMillis(entry.signupsUntil || ''),
          },
          { updateTime: entry.updateTime }
        )
      ),
      token
    );
  }
  return announcements.map((entry) => ({
    ...entry,
    visibility: entry.visibility || 'live',
    expiresAtMillis: entry.expiresAtMillis ?? expiryMillis(entry.signupsUntil || ''),
  }));
}

// Owner-only migration: preserve legacy history before removing the public field.
export async function loadStandingHistory(slug, token) {
  const state = await historyState(slug, token);
  if (state.fresh.standingHistory !== undefined) {
    return (await commitStanding(slug, state, {}, state.entries, token)).standingHistory;
  }
  return serializeHistory(state.entries);
}

export async function saveStandingBoard(slug, fields, studio, token) {
  const state = await historyState(slug, token);
  const snapshot = {
    standingText: state.fresh.standingText || '',
    savedAt: new Date().toISOString(),
  };
  for (const suffix of STANDING_FIELDS) {
    const key = 'standing' + suffix;
    if (state.fresh[key] !== undefined) snapshot[key] = state.fresh[key];
  }
  const patch = standingPatch(fields);
  if (fields.standingOnBoard !== undefined) patch.standingOnBoard = Boolean(fields.standingOnBoard);
  for (const key of ['logoScale', 'logoOffsetX', 'logoOffsetY']) {
    if (fields[key] !== undefined) patch[key] = fields[key];
  }
  return commitStanding(slug, state, patch, [snapshot, ...state.entries], token);
}

export async function saveStandingOnBoard(slug, standingOnBoard, studio, token) {
  await updateFields('studios/' + slug, { standingOnBoard: Boolean(standingOnBoard) }, token);
  return Boolean(standingOnBoard);
}

export async function restoreStandingHistory(slug, studio, token) {
  const state = await historyState(slug, token);
  if (!state.entries.length) throw new Error('Brak wcześniejszej wersji do przywrócenia');
  const previous = state.entries.shift();
  const fields = { body: previous.standingText || '', customArt: '' };
  for (const suffix of STANDING_FIELDS) {
    const key = suffix[0].toLowerCase() + suffix.slice(1);
    if (previous['standing' + suffix] !== undefined) fields[key] = previous['standing' + suffix];
  }
  return commitStanding(slug, state, standingPatch(fields), state.entries, token);
}

export async function saveBoardLayout(slug, boardLayout, studio, token) {
  const payload = await studioUpdatePayload(slug, studio, { boardLayout });
  await updateFields(`studios/${slug}`, payload, token);
  return payload.boardLayout;
}

function validateSlots(value) {
  const text = String(value || '');
  if (text.length > 8000)
    throw new Error('Grafik jest za długi. Skróć nazwy zajęć lub usuń część terminów.');
  if (text) {
    try {
      if (!Array.isArray(JSON.parse(text))) throw new Error();
    } catch {
      throw new Error('Nieprawidłowy grafik. Otwórz kreator i zapisz terminy ponownie.');
    }
  }
  return text;
}

function validateScheduleState(value) {
  const state = String(value || '');
  if (state.length > 18000) throw new Error('Grafik jest za długi. Usuń część terminów.');
  if (state) {
    const parsed = JSON.parse(state);
    if (
      !['single', 'weekly'].includes(parsed.mode) ||
      !Array.isArray(parsed.single) ||
      !Array.isArray(parsed.weekly)
    )
      throw new Error('Nieprawidłowy grafik. Otwórz kreator ponownie.');
  }
  return state;
}

export function standingData(fields) {
  const text = (value, max) =>
    String(value ?? '')
      .trim()
      .slice(0, max);
  const data = {
    title: text(fields.title, 200),
    whenText: text(fields.whenText, 4000),
    whenSlots: validateSlots(fields.whenSlots),
    body: text(fields.body ?? fields.standingText, 1000),
    price: text(fields.price, 40),
    priceItems: JSON.stringify(priceItems(fields)),
    scheduleState: validateScheduleState(fields.scheduleState),
    signupsUntil: '',
    layout: text(fields.layout, 20) || 'plants',
    colour: text(fields.colour, 20) || 'turkus',
    priceMode: fields.priceMode === 'text' ? 'text' : 'circle',
    inkColour: text(fields.inkColour, 20),
    scheduleStyle: ['table', 'calendar'].includes(fields.scheduleStyle)
      ? fields.scheduleStyle
      : 'agenda',
    headingColour: text(fields.headingColour, 20),
    headingBold: fields.headingBold !== false,
    bodyBold: fields.bodyBold !== false,
    titleAlign: fields.titleAlign === 'left' ? 'left' : 'center',
    bodyAlign: fields.bodyAlign === 'center' ? 'center' : 'left',
    titleSize: ['small', 'large'].includes(fields.titleSize) ? fields.titleSize : 'medium',
    bodySize: ['small', 'large'].includes(fields.bodySize) ? fields.bodySize : 'medium',
    titleItalic: fields.titleItalic === true,
    bodyItalic: fields.bodyItalic === true,
    ...linkData(fields),
    backgroundColour: /^#[0-9a-f]{6}$/i.test(fields.backgroundColour || '')
      ? fields.backgroundColour
      : '',
  };
  if (fields.customArt !== undefined) {
    const art = String(fields.customArt ?? '');
    data.customArt = art.length > 120000 ? '' : art;
  }
  return data;
}

// Missing field = on, so existing boards keep the visiting card until unticked.
export function isStandingOnBoard(studio) {
  return studio?.standingOnBoard !== false;
}

export function hasStandingContent(studio) {
  return Boolean(
    String(studio?.standingText || '').trim() ||
    String(studio?.standingWhenText || '').trim() ||
    studio?.standingPrice ||
    studio?.standingTitle
  );
}

// Shape used by the public board / poster drawer — same keys as an announcement.
export function standingAsAnnouncement(studio) {
  if (!studio) return null;
  const body = String(studio.standingText || '').trim();
  const whenText = String(studio.standingWhenText || '').trim();
  const title = String(studio.standingTitle || '').trim() || studio.name || '';
  const logoScale = Number(studio.logoScale);
  const logoOffsetX = Number(studio.logoOffsetX);
  const logoOffsetY = Number(studio.logoOffsetY);
  return {
    slug: 'standing',
    titleAlign: studio.standingTitleAlign,
    bodyAlign: studio.standingBodyAlign,
    titleSize: studio.standingTitleSize,
    bodySize: studio.standingBodySize,
    titleItalic: studio.standingTitleItalic,
    bodyItalic: studio.standingBodyItalic,
    linkUrl: studio.standingLinkUrl,
    linkLabel: studio.standingLinkLabel,
    linkColour: studio.standingLinkColour,
    title,
    whenText,
    whenSlots: studio.standingWhenSlots || '',
    body,
    price: studio.standingPrice || '',
    priceItems: studio.standingPriceItems || '',
    signupsUntil: '',
    layout:
      studio.standingLayout ||
      (studio.boardLayout !== 'plain' ? studio.boardLayout : '') ||
      'plants',
    colour: studio.standingColour || 'turkus',
    priceMode: studio.standingPriceMode === 'text' ? 'text' : 'circle',
    inkColour: studio.standingInkColour || '',
    backgroundColour: studio.standingBackgroundColour || '',
    scheduleStyle: studio.standingScheduleStyle || 'agenda',
    headingColour: studio.standingHeadingColour || '',
    headingBold: studio.standingHeadingBold !== false,
    bodyBold: studio.standingBodyBold !== false,
    customArt: studio.standingCustomArt || '',
    logoScale: Number.isFinite(logoScale) ? Math.min(2, Math.max(0.5, logoScale)) : 1,
    logoOffsetX: Number.isFinite(logoOffsetX) ? logoOffsetX : 0,
    logoOffsetY: Number.isFinite(logoOffsetY) ? logoOffsetY : 0,
    signupsEnabled: false,
    visibility: 'live',
  };
}

// Owner profile fields on the studio doc. Cloud Storage is out of scope on Spark,
// so the logo is a small JPEG data URL. The public address (document id) never moves.
async function studioUpdatePayload(slug, studio, patch) {
  const result = { ...patch };
  if (patch.name !== undefined) {
    result.name = String(patch.name).trim().slice(0, 60);
    if (!result.name) throw new Error('Nazwa nie może być pusta');
  }
  if (patch.logoData !== undefined && String(patch.logoData).length > 190000) {
    throw new Error('Logo nadal za duże — wgraj mniejszy JPG');
  }
  return result;
}

export async function saveStudioLogo(slug, logoData, studio, token) {
  const payload = await studioUpdatePayload(slug, studio, { logoData });
  await updateFields(`studios/${slug}`, payload, token);
}

export async function saveLogoTransform(
  slug,
  { logoScale, logoOffsetX, logoOffsetY },
  studio,
  token
) {
  const payload = await studioUpdatePayload(slug, studio, { logoScale, logoOffsetX, logoOffsetY });
  await updateFields(`studios/${slug}`, payload, token);
  return {
    logoScale: payload.logoScale,
    logoOffsetX: payload.logoOffsetX,
    logoOffsetY: payload.logoOffsetY,
  };
}

export async function saveStudioName(slug, name, studio, token) {
  const payload = await studioUpdatePayload(slug, studio, { name });
  await updateFields(`studios/${slug}`, payload, token);
  return payload.name;
}

// Every field the creator can set, cleaned once here so the panel never has
// to think about limits or empty strings.
export function announcementData(fields) {
  const text = (value, max) =>
    String(value ?? '')
      .trim()
      .slice(0, max);
  const visibility =
    fields.visibility === 'off' ? 'off' : fields.visibility === 'draft' ? 'draft' : 'live';
  const data = {
    title: text(fields.title, 200),
    whenText: text(fields.whenText, 4000),
    whenSlots: validateSlots(fields.whenSlots),
    body: text(fields.body, 1000),
    price: text(fields.price, 40),
    priceItems: JSON.stringify(priceItems(fields)),
    scheduleState: validateScheduleState(fields.scheduleState),
    signupsUntil: text(fields.signupsUntil, 10),
    expiresAtMillis: expiryMillis(text(fields.signupsUntil, 10)),
    signupsEnabled: fields.signupsEnabled !== false,
    askName: fields.askName !== false,
    buttonText: text(fields.buttonText, 30) || SIGNUP_DEFAULTS.buttonText,
    declineText: text(fields.declineText, 30) || SIGNUP_DEFAULTS.declineText,
    doneText: text(fields.doneText, 80) || SIGNUP_DEFAULTS.doneText,
    layout: text(fields.layout, 20) || 'plants',
    colour: text(fields.colour, 20) || 'turkus',
    priceMode: fields.priceMode === 'text' ? 'text' : 'circle',
    inkColour: text(fields.inkColour, 20),
    scheduleStyle: ['table', 'calendar'].includes(fields.scheduleStyle)
      ? fields.scheduleStyle
      : 'agenda',
    headingColour: text(fields.headingColour, 20),
    headingBold: fields.headingBold !== false,
    bodyBold: fields.bodyBold !== false,
    titleAlign: fields.titleAlign === 'left' ? 'left' : 'center',
    bodyAlign: fields.bodyAlign === 'center' ? 'center' : 'left',
    titleSize: ['small', 'large'].includes(fields.titleSize) ? fields.titleSize : 'medium',
    bodySize: ['small', 'large'].includes(fields.bodySize) ? fields.bodySize : 'medium',
    titleItalic: fields.titleItalic === true,
    bodyItalic: fields.bodyItalic === true,
    ...linkData(fields),
    backgroundColour: /^#[0-9a-f]{6}$/i.test(fields.backgroundColour || '')
      ? fields.backgroundColour
      : '',
    visibility,
  };
  if (fields.customArt !== undefined) {
    const art = String(fields.customArt ?? '');
    data.customArt = art.length > 120000 ? '' : art;
  }
  if (fields.sortOrder !== undefined && fields.sortOrder !== null && fields.sortOrder !== '') {
    data.sortOrder = Math.trunc(Number(fields.sortOrder)) || 0;
  }
  return data;
}

export async function createAnnouncement(studioSlug, fields, token, publication = {}) {
  const data = {
    ...announcementData(fields),
    createdAt: new Date().toISOString(),
    views: 0,
    goingCount: 0,
    declinedCount: 0,
    sortOrder: Number.isFinite(Number(fields.sortOrder))
      ? Math.trunc(Number(fields.sortOrder))
      : Math.floor(Date.now() / 1000),
  };
  const base = `${slugify(data.title) || 'ogloszenie'}-${dateSuffixForSlug()}`;

  for (let suffix = 1; suffix < 50; suffix += 1) {
    const slug = suffix === 1 ? base : `${base}-${suffix}`;
    const created =
      data.visibility === 'live'
        ? await publishAnnouncement(studioSlug, slug, data, token, { ...publication, create: true })
        : await createDocument(`studios/${studioSlug}/announcements`, slug, data, token);
    if (created) return created;
  }
  throw new Error('Nie udało się znaleźć wolnego adresu ogłoszenia');
}

// Editing keeps the address: a link already sent must keep working.
export async function updateAnnouncement(
  studioSlug,
  announcementSlug,
  fields,
  token,
  publication = {}
) {
  const data = announcementData(fields);
  if (data.visibility === 'live')
    await publishAnnouncement(studioSlug, announcementSlug, data, token, publication);
  else await updateFields(`studios/${studioSlug}/announcements/${announcementSlug}`, data, token);
  return data;
}

// Lock the studio version and replace both announcements in one atomic commit.
async function publishAnnouncement(
  studioSlug,
  slug,
  data,
  token,
  { replaceSlug = null, create = false } = {}
) {
  const studioPath = `studios/${studioSlug}`;
  const studio = await readDocument(studioPath, token);
  if (!studio) throw new Error('Nie znaleziono studia.');
  const announcements = await listAnnouncements(studioSlug, token);
  const others = announcements.filter((entry) => entry.slug !== slug && isOnBoard(entry));
  if (others.some((entry) => entry.slug !== replaceSlug)) {
    throw new Error('Tablica zmieniła się w innym oknie. Odśwież panel i ponów publikację.');
  }
  const existing = announcements.find((entry) => entry.slug === slug);
  if (create && existing) return null;
  if (!create && !existing) {
    throw new Error('Ogłoszenie zostało usunięte. Odśwież panel.');
  }
  const writes = [
    updateWrite(studioPath, { activeAnnouncement: slug }, { updateTime: studio.updateTime }),
    ...others.map((entry) =>
      updateWrite(
        `${studioPath}/announcements/${entry.slug}`,
        { visibility: 'off' },
        { updateTime: entry.updateTime }
      )
    ),
    updateWrite(
      `${studioPath}/announcements/${slug}`,
      data,
      create ? { exists: false } : { updateTime: existing?.updateTime }
    ),
  ];
  await commitWrites(writes, token);
  return { slug, ...data };
}

// Remove child records as well; the public studio link keeps its visiting card.
export async function deleteAnnouncement(studioSlug, announcementSlug, token) {
  const parent = `studios/${studioSlug}/announcements/${announcementSlug}`;
  // Stop new responses before removing names, including across paginated lists.
  await updateFields(parent, { visibility: 'off' }, token);
  const paths = [];
  for (const collection of ['signups', 'receipts']) {
    for (const entry of await listDocuments(`${parent}/${collection}`, token))
      paths.push(`${parent}/${collection}/${entry.slug}`);
  }
  paths.push(parent);
  for (let start = 0; start < paths.length; start += 400) {
    await commitWrites(
      paths.slice(start, start + 400).map((path) => ({ delete: documentName(path) })),
      token
    );
  }
}

export async function saveAnnouncementLook(studioSlug, announcementSlug, look, token) {
  const data = { layout: look.layout, colour: look.colour };
  if (look.priceMode !== undefined) {
    data.priceMode = look.priceMode === 'text' ? 'text' : 'circle';
  }
  if (look.inkColour !== undefined) {
    data.inkColour = String(look.inkColour ?? '')
      .trim()
      .slice(0, 20);
  }
  if (look.backgroundColour !== undefined) {
    data.backgroundColour = /^#[0-9a-f]{6}$/i.test(look.backgroundColour)
      ? look.backgroundColour
      : '';
  }
  if (look.headingColour !== undefined)
    data.headingColour = String(look.headingColour || '').slice(0, 20);
  if (look.scheduleStyle !== undefined)
    data.scheduleStyle = ['table', 'calendar'].includes(look.scheduleStyle)
      ? look.scheduleStyle
      : 'agenda';
  if (look.headingBold !== undefined) data.headingBold = look.headingBold !== false;
  if (look.bodyBold !== undefined) data.bodyBold = look.bodyBold !== false;
  for (const key of ['titleSize', 'bodySize']) {
    if (look[key] !== undefined)
      data[key] = ['small', 'large'].includes(look[key]) ? look[key] : 'medium';
  }
  for (const key of ['titleItalic', 'bodyItalic']) {
    if (look[key] !== undefined) data[key] = look[key] === true;
  }
  if (look.customArt !== undefined) data.customArt = String(look.customArt || '').slice(0, 120000);
  await updateFields(`studios/${studioSlug}/announcements/${announcementSlug}`, data, token);
}

export async function setAnnouncementVisibility(
  studioSlug,
  announcementSlug,
  visibility,
  token,
  publication = {}
) {
  if (visibility === 'live') {
    await publishAnnouncement(studioSlug, announcementSlug, { visibility }, token, publication);
  } else {
    await updateFields(
      `studios/${studioSlug}/announcements/${announcementSlug}`,
      { visibility },
      token
    );
  }
}

export async function setAnnouncementSortOrder(studioSlug, announcementSlug, sortOrder, token) {
  await updateFields(
    `studios/${studioSlug}/announcements/${announcementSlug}`,
    { sortOrder: Math.trunc(Number(sortOrder) || 0) },
    token
  );
}
