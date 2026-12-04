// Owner documents and public projections use separate paths and permissions.
// REST avoids streaming connections blocked by browser extensions.

const version = new URL(import.meta.url).search;
const { publicProjection } = await import(`./public-data.js${version}`);
const { withViewEvents, studioWithViewEvents } = await import(`./private-metrics.js${version}`);

const PROJECT = 'tapin-studio';
const API_KEY = ''; // removed from the public copy; set your own Firebase web API key
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;

function decodeValue(value) {
  if ('stringValue' in value) return value.stringValue;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('doubleValue' in value) return value.doubleValue;
  if ('booleanValue' in value) return value.booleanValue;
  if ('timestampValue' in value) return value.timestampValue;
  if ('nullValue' in value) return null;
  if ('arrayValue' in value) return (value.arrayValue.values ?? []).map(decodeValue);
  if ('mapValue' in value) return decodeFields(value.mapValue.fields ?? {});
  return null;
}

function decodeFields(fields) {
  return Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [key, decodeValue(value)])
  );
}

function decodeDocument(document) {
  const slug = document.name.split('/').pop();
  return { slug, ...decodeFields(document.fields ?? {}), updateTime: document.updateTime };
}

async function request(path, params = '') {
  const response = await fetch(`${BASE}/${path}?key=${API_KEY}${params}`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(20000),
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    const error = new Error(`Firestore odpowiedział kodem ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

export async function getStudioBySlug(slug, token) {
  const path = `studios/${encodeURIComponent(slug)}`;
  if (token) {
    const studio = await readDocument(path, token);
    return studio
      ? studioWithViewEvents(studio, await listDocuments(`${path}/viewEvents`, token))
      : null;
  }
  const document = await request(`${path}/public/board`);
  return document ? { ...decodeDocument(document), slug } : null;
}

export async function getAnnouncement(studioSlug, slug) {
  const document = await request(
    `studios/${encodeURIComponent(studioSlug)}/publicAnnouncements/${encodeURIComponent(slug)}`
  );
  return document ? decodeDocument(document) : null;
}

export async function listAnnouncements(studioSlug, token) {
  if (!token) throw new Error('Zaloguj się, aby odczytać dane studia.');
  const documents = await listDocuments(
    `studios/${encodeURIComponent(studioSlug)}/announcements`,
    token
  );
  const events = await listDocuments(`studios/${encodeURIComponent(studioSlug)}/viewEvents`, token);
  const enriched = await Promise.all(
    documents.map(async (entry) => {
      const signups = await listSignups(studioSlug, entry.slug, token);
      return {
        ...withViewEvents(entry, events, `announcement:${entry.slug}`),
        goingCount: signups.filter((signup) => signup.status === 'yes').length,
        declinedCount: signups.filter((signup) => signup.status === 'no').length,
      };
    })
  );
  return enriched.sort((first, second) =>
    (first.signupsUntil ?? '').localeCompare(second.signupsUntil ?? '')
  );
}

export async function listPublicAnnouncements(studioSlug) {
  const result = await authedRequest(
    `${BASE}/studios/${encodeURIComponent(studioSlug)}:runQuery?key=${API_KEY}`,
    {
      method: 'POST',
      body: {
        structuredQuery: {
          from: [{ collectionId: 'publicIndex' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'visibility' },
              op: 'EQUAL',
              value: { stringValue: 'live' },
            },
          },
        },
      },
    }
  );
  const entries = await Promise.all(
    (result || [])
      .filter((entry) => entry.document)
      .map(async (entry) => {
        try {
          return await getAnnouncement(studioSlug, decodeDocument(entry.document).slug);
        } catch (error) {
          // A stale index cannot expose an announcement hidden or expired since the query.
          if (error.status === 403) return null;
          throw error;
        }
      })
  );
  return entries.filter(Boolean);
}

export async function listDocuments(path, token) {
  const documents = [];
  let pageToken = '';
  do {
    const page = await authedRequest(
      `${BASE}/${path}?key=${API_KEY}&pageSize=100&pageToken=${encodeURIComponent(pageToken)}`,
      { token }
    );
    documents.push(...(page?.documents || []).map(decodeDocument));
    pageToken = page?.nextPageToken || '';
  } while (pageToken);
  return documents;
}

// Writes over REST as well, for the same reason. The owner's identity comes
// from the Auth SDK; everything the panel then saves travels as an ordinary
// HTTPS request carrying that token.

export function encodeValue(value) {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error('Nieprawidłowa liczba.');
    if (Number.isFinite(value) && Number.isInteger(value)) {
      return { integerValue: String(value) };
    }
    return { doubleValue: value };
  }
  return { stringValue: String(value) };
}

function encodeFields(data) {
  return Object.fromEntries(Object.entries(data).map(([key, value]) => [key, encodeValue(value)]));
}

async function authedRequest(url, { method = 'GET', token, body } = {}) {
  const response = await fetch(url, {
    method,
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  if (response.status === 404 && method === 'GET') return null;
  if (!response.ok) {
    const detail = await response.text();
    const error = new Error(
      `Firestore odpowiedział kodem ${response.status}: ${detail.slice(0, 500)}`
    );
    error.status = response.status;
    throw error;
  }
  return response.json();
}

export async function findStudioByOwner(ownerUid, token) {
  const result = await authedRequest(`${BASE}:runQuery?key=${API_KEY}`, {
    method: 'POST',
    token,
    body: {
      structuredQuery: {
        from: [{ collectionId: 'studios' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'ownerUid' },
            op: 'EQUAL',
            value: { stringValue: ownerUid },
          },
        },
        limit: 1,
      },
    },
  });
  const found = (result ?? []).find((entry) => entry.document);
  return found ? decodeDocument(found.document) : null;
}

// Creating with an explicit id fails when the id is taken, which is exactly the
// check the address needs.
export async function createDocument(collectionPath, documentId, data, token) {
  const path = `${collectionPath}/${documentId}`;
  if (token && publicProjection(path, data)) {
    try {
      await commitWrites([updateWrite(path, data, { exists: false })], token);
      return readDocument(path, token);
    } catch (error) {
      if (error.status === 409) return null;
      throw error;
    }
  }
  const url = `${BASE}/${collectionPath}?documentId=${encodeURIComponent(documentId)}&key=${API_KEY}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ fields: encodeFields(data) }),
  });
  if (response.status === 409) return null;
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Firestore odpowiedział kodem ${response.status}: ${detail.slice(0, 200)}`);
  }
  return decodeDocument(await response.json());
}

export async function deleteDocument(documentPath, token) {
  const response = await fetch(`${BASE}/${documentPath}?key=${API_KEY}`, {
    method: 'DELETE',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok && response.status !== 404) {
    throw new Error(`Firestore odpowiedział kodem ${response.status}`);
  }
}

export async function updateFields(documentPath, data, token) {
  if (token && publicProjection(documentPath, data)) {
    return commitWrites([updateWrite(documentPath, data)], token);
  }
  const mask = Object.keys(data)
    .map((field) => `updateMask.fieldPaths=${encodeURIComponent(field)}`)
    .join('&');
  await authedRequest(
    `${BASE}/${documentPath}?key=${API_KEY}&currentDocument.exists=true&${mask}`,
    {
      method: 'PATCH',
      token,
      body: { fields: encodeFields(data) },
    }
  );
}

// Sign-ups and counters. Clients have no account, so a random id kept in their
// own browser is what lets them take back a sign-up later.

export async function addSignup(studioSlug, announcementSlug, signupId, { name, status }) {
  return createDocument(
    `studios/${studioSlug}/announcements/${announcementSlug}/signups`,
    signupId,
    { name, status, createdAt: new Date().toISOString() }
  );
}

export async function removeSignup(studioSlug, announcementSlug, signupId) {
  const url = `${BASE}/studios/${studioSlug}/announcements/${announcementSlug}/signups/${signupId}?key=${API_KEY}`;
  const response = await fetch(url, { method: 'DELETE' });
  if (!response.ok && response.status !== 404) {
    throw new Error(`Firestore odpowiedział kodem ${response.status}`);
  }
}

export async function listSignups(studioSlug, announcementSlug, token) {
  return (
    await listDocuments(`studios/${studioSlug}/announcements/${announcementSlug}/signups`, token)
  ).sort((first, second) => (first.createdAt ?? '').localeCompare(second.createdAt ?? ''));
}

// Counters move by one at a time, which is all the rules allow.
export async function nudgeCounter(documentPath, field, step) {
  await commitWrites([
    {
      transform: {
        document: documentName(documentPath),
        fieldTransforms: [{ fieldPath: field, increment: { integerValue: String(step) } }],
      },
    },
  ]);
}

export function documentName(path) {
  return `projects/${PROJECT}/databases/(default)/documents/${path}`;
}

export function updateWrite(path, data, { exists = true, updateTime, deleteFields = [] } = {}) {
  return {
    update: { name: documentName(path), fields: encodeFields(data) },
    updateMask: { fieldPaths: [...Object.keys(data), ...deleteFields] },
    currentDocument: updateTime ? { updateTime } : { exists },
  };
}

export async function commitWrites(writes, token) {
  if (token) {
    const projections = [];
    writes = await Promise.all(
      writes.map(async (original) => {
        const write = structuredClone(original);
        const path = (write.update?.name || write.delete || '').split('/documents/')[1];
        if (!path || !publicProjection(path, {})) return write;
        let next = null;
        if (write.update) {
          const previous =
            write.currentDocument?.exists === false ? null : await readDocument(path, token);
          if (previous && !write.currentDocument?.updateTime) {
            write.currentDocument = { updateTime: previous.updateTime };
          }
          next = write.updateMask ? { ...previous } : {};
          for (const key of write.updateMask?.fieldPaths ||
            Object.keys(write.update.fields || {})) {
            if (Object.hasOwn(write.update.fields || {}, key))
              next[key] = decodeValue(write.update.fields[key]);
            else delete next[key];
          }
        }
        const projection = publicProjection(path, next);
        if (path.split('/').length === 4) {
          const indexPath = `studios/${path.split('/')[1]}/publicIndex/${path.split('/')[3]}`;
          const index = await readDocument(indexPath, token);
          if (projection.data && index?.visibility !== 'live') {
            projections.push({
              update: {
                name: documentName(indexPath),
                fields: encodeFields({ visibility: 'live' }),
              },
            });
          } else if (!projection.data && index) {
            projections.push({ delete: documentName(indexPath) });
          }
        }
        const published = await readDocument(projection.path, token);
        const publishedFields =
          published &&
          Object.fromEntries(
            Object.entries(published).filter(([key]) => !['slug', 'updateTime'].includes(key))
          );
        const unchanged =
          projection.data &&
          publishedFields &&
          Object.keys(projection.data).length === Object.keys(publishedFields).length &&
          Object.entries(projection.data).every(([key, value]) => publishedFields[key] === value);
        // A private edit must not update the timestamp of an unchanged public copy.
        if (unchanged || (!projection.data && !published)) return write;
        projections.push(
          projection.data
            ? {
                update: {
                  name: documentName(projection.path),
                  fields: encodeFields(projection.data),
                },
              }
            : { delete: documentName(projection.path) }
        );
        return write;
      })
    );
    writes = [...writes, ...projections];
  }
  return authedRequest(`${BASE}:commit?key=${API_KEY}`, {
    method: 'POST',
    token,
    body: { writes },
  });
}

export async function readDocument(path, token) {
  const document = await authedRequest(`${BASE}/${path}?key=${API_KEY}`, { token });
  return document ? { ...decodeDocument(document), updateTime: document.updateTime } : null;
}

export async function recordView(path, { standing = false } = {}) {
  const match = /^studios\/([a-zA-Z0-9-]+)(?:\/announcements\/([a-zA-Z0-9-]+))?$/.exec(path);
  if (!match || (standing && match[2])) throw new Error('Nieprawidłowy adres tablicy.');
  const eventPath = `studios/${match[1]}/viewEvents/${crypto.randomUUID()}`;
  const target = match[2] ? `announcement:${match[2]}` : standing ? 'standing' : 'board';
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const write = updateWrite(eventPath, { target }, { exists: false });
      write.updateTransforms = [{ fieldPath: 'recordedAt', setToServerValue: 'REQUEST_TIME' }];
      await commitWrites([write]);
      return;
    } catch (error) {
      // Retrying the same random event id never adds a second visit.
      if (error.status === 409) return;
      if (attempt === 2 || (error.status && error.status < 500)) throw error;
    }
  }
}

// A public receipt contains no name. Its unguessable id is the cancellation capability.
export async function commitSignup(studioSlug, announcementSlug, answer, active) {
  const parent = `studios/${studioSlug}/announcements/${announcementSlug}`;
  const signupPath = `${parent}/signups/${answer.id}`;
  const receiptPath = `${parent}/receipts/${answer.id}`;
  const receipt = await readDocument(receiptPath);
  if (receipt?.active === active) return;
  if (active && receipt) throw new Error('Ten zapis został już odwołany. Odśwież stronę.');
  const writes = [
    active
      ? updateWrite(
          signupPath,
          {
            name: answer.name,
            status: answer.status,
            createdAt: answer.createdAt || new Date().toISOString(),
          },
          { exists: false }
        )
      : { delete: documentName(signupPath) },
    updateWrite(
      receiptPath,
      { active, status: answer.status },
      receipt ? { updateTime: receipt.updateTime } : { exists: false }
    ),
  ];
  try {
    await commitWrites(writes);
  } catch (error) {
    // A dropped response is not a failed write. Reconcile before permitting retry.
    const confirmed = await readDocument(receiptPath).catch(() => null);
    if (confirmed?.active !== active) throw error;
  }
}
