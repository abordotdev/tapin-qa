// Answering from a public page: "I'm coming" or "not this time". Clients have
// no account, so their identity is a random id kept in their own browser —
// that is what lets them change their mind later and what makes the answer
// survive a refresh on the same phone.

const version = new URL(import.meta.url).search;
const { commitSignup } = await import(`./rest.js${version}`);

const STORE_PREFIX = 'tapin-signup:';

function storeKey(studioSlug, announcementSlug) {
  return `${STORE_PREFIX}${studioSlug}/${announcementSlug}`;
}

function randomId() {
  return crypto.randomUUID().replace(/-/g, '').slice(0, 20);
}

// Private windows and blocked storage throw on access, so every read is a try.
export function readLocalAnswer(studioSlug, announcementSlug) {
  try {
    const raw = localStorage.getItem(storeKey(studioSlug, announcementSlug));
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    console.error(error);
    return null;
  }
}

function writeLocalAnswer(studioSlug, announcementSlug, value) {
  try {
    const key = storeKey(studioSlug, announcementSlug);
    if (value) {
      localStorage.setItem(key, JSON.stringify(value));
    } else {
      localStorage.removeItem(key);
    }
  } catch (error) {
    throw new Error(
      'Przeglądarka nie może zapamiętać zapisu. Włącz zapisywanie danych strony i spróbuj ponownie.',
      { cause: error }
    );
  }
}

export async function answer(studioSlug, announcementSlug, status, name) {
  const stored = readLocalAnswer(studioSlug, announcementSlug);
  if (stored && !stored.pending) return stored;
  const next = stored || {
    id: randomId(),
    name,
    status,
    createdAt: new Date().toISOString(),
    pending: true,
  };
  // Persist the retry key before any network write, including on blocked storage.
  writeLocalAnswer(studioSlug, announcementSlug, next);
  await commitSignup(studioSlug, announcementSlug, next, true);
  const confirmed = { ...next, pending: false };
  writeLocalAnswer(studioSlug, announcementSlug, confirmed);
  return confirmed;
}

export async function takeBack(studioSlug, announcementSlug) {
  const stored = readLocalAnswer(studioSlug, announcementSlug);
  if (!stored) return;
  await commitSignup(studioSlug, announcementSlug, stored, false);
  writeLocalAnswer(studioSlug, announcementSlug, null);
}
