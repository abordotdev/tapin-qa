// Week strip and “sign-ups soon” helpers for the public board and owner panel.

const { todayISO } = await import(`./dates.js${new URL(import.meta.url).search}`);

export function addDaysISO(iso, days) {
  const [year, month, day] = String(iso).split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

// signupsUntil is today or tomorrow (inclusive).
export function signupsSoon(announcement, today = todayISO()) {
  const until = announcement?.signupsUntil;
  if (!until) return false;
  const tomorrow = addDaysISO(today, 1);
  return until === today || until === tomorrow;
}

export function signupsSoonLabel(announcement, today = todayISO()) {
  if (!signupsSoon(announcement, today)) return '';
  if (announcement.signupsUntil === today) return 'Ogłoszenie wygasa dziś';
  return 'Ogłoszenie wygasa jutro';
}

// Short lines for the public “Ten tydzień” strip.
export function weekStripLines(standing, announcements) {
  const lines = [];
  const push = (title, whenText) => {
    const when = String(whenText || '').trim();
    const name = String(title || '').trim();
    if (!when && !name) return;
    const firstWhen =
      when
        .split('\n')
        .map((row) => row.trim())
        .filter(Boolean)[0] || '';
    if (firstWhen && name) lines.push(`${firstWhen} — ${name}`);
    else if (firstWhen) lines.push(firstWhen);
    else if (name) lines.push(name);
  };

  if (standing) push(standing.title, standing.whenText);
  for (const entry of announcements || []) {
    push(entry.title, entry.whenText);
  }
  return lines.slice(0, 6);
}
