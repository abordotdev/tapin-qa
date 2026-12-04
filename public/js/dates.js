// Small helpers with no Firebase behind them, so the public board can use them
// without loading the SDK at all.

export function todayISO(now = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Warsaw',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function expiryMillis(day) {
  if (!day) return 253402300799999;
  const utc = Date.parse(`${day}T00:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
    !Number.isFinite(utc) ||
    new Date(utc).toISOString().slice(0, 10) !== day
  ) {
    throw new Error('Wybierz poprawną datę ważności.');
  }
  const next = new Date(utc + 86400000);
  const zone = new Intl.DateTimeFormat('en', {
    timeZone: 'Europe/Warsaw',
    timeZoneName: 'shortOffset',
  })
    .formatToParts(next)
    .find((part) => part.type === 'timeZoneName').value;
  const hours = Number(zone.replace('GMT', ''));
  return next.getTime() - hours * 3600000;
}

// Monday of the week that contains `today` (week starts Monday).
export function weekStartISO(today = todayISO()) {
  const date = new Date(`${today}T12:00:00`);
  if (Number.isNaN(date.getTime())) return today;
  const day = date.getDay();
  const shift = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + shift);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const dayNum = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${dayNum}`;
}

// "2026-09" — calendar month for visiting-card view totals.
export function monthKeyISO(today = todayISO()) {
  return String(today).slice(0, 7);
}

export function yearKeyISO(today = todayISO()) {
  return String(today).slice(0, 4);
}

// "2026-09-10" → "10-09" for announcement slug suffixes.
export function dateSuffixForSlug(today = todayISO()) {
  const parts = String(today).split('-');
  if (parts.length < 3) return '';
  const [, month, day] = parts;
  return `${day}-${month}`;
}

// An announcement drops off the board the day after its expiry date.
export function isCurrent(announcement, today = todayISO()) {
  return !announcement.signupsUntil || announcement.signupsUntil >= today;
}

// Hidden announcements and drafts never appear on the public board.
export function isOnBoard(announcement, today = todayISO()) {
  if (announcement.visibility === 'off' || announcement.visibility === 'draft') return false;
  // Missing visibility means live — old announcements stay visible.
  return isCurrent(announcement, today);
}

export function isDraft(announcement) {
  return announcement.visibility === 'draft';
}

// The preference only hides the card while a current announcement is visible.
export function isStandingVisible(studio, announcements, today = todayISO()) {
  return (
    studio?.standingOnBoard !== false || !announcements.some((entry) => isOnBoard(entry, today))
  );
}

// Soft product limit: one live announcement keeps the board readable.
export const MAX_ON_BOARD = 1;

export function countOnBoard(announcements, today = todayISO()) {
  return announcements.filter((entry) => isOnBoard(entry, today)).length;
}

// Already-live items can stay. New publishes and restores need a free slot.
export function canPutOnBoard(announcements, announcement = null, today = todayISO()) {
  if (announcement && isOnBoard(announcement, today)) return true;
  return countOnBoard(announcements, today) < MAX_ON_BOARD;
}

export function boardFullMessage() {
  return 'Na tablicy może być tylko jedno ogłoszenie. Zdejmij poprzednie, aby zapisać nowe.';
}

export function otherOnBoard(announcements, announcement = null, today = todayISO()) {
  return sortOnBoard(announcements, today).filter(
    (entry) => !announcement || entry.slug !== announcement.slug
  );
}

export function replaceOnBoardMessage(title) {
  return `Zdjąć „${title}” i wystawić to?`;
}

export function sortOnBoard(announcements, today = todayISO()) {
  return [...announcements]
    .filter((entry) => isOnBoard(entry, today))
    .sort((left, right) => {
      const leftOrder = Number(left.sortOrder ?? 0);
      const rightOrder = Number(right.sortOrder ?? 0);
      if (rightOrder !== leftOrder) return rightOrder - leftOrder;
      return String(right.createdAt || '').localeCompare(String(left.createdAt || ''));
    });
}

// The home slot mirrors the public board; drafts and history never fill it.
export function homeAnnouncement(announcements, today = todayISO()) {
  return sortOnBoard(announcements, today)[0] || null;
}

// Dates are stored as plain YYYY-MM-DD strings, shown in Polish.
export function formatDate(isoDate) {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' });
}

// Without a limit a blocked connection leaves the page waiting forever, which
// looks exactly like a broken site. Say so out loud instead.
export function withTimeout(promise, seconds = 20) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(
        () => reject(new Error('Nie udało się połączyć. Spróbuj ponownie.')),
        seconds * 1000
      );
    }),
  ]).finally(() => clearTimeout(timer));
}
