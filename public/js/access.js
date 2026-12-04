// Admission records are private: a signed-in user can only check their own.
const { readDocument } = await import(`./rest.js${new URL(import.meta.url).search}`);

export async function isAllowed(email, token) {
  if (!email || !token) return false;
  const entry = await readDocument(
    `panelAccess/${encodeURIComponent(email.trim().toLowerCase())}`,
    token
  );
  return entry?.enabled === true;
}
