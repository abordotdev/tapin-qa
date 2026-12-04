import { createLocalStore } from '../../scripts/local-store.mjs';

export function document(path, data) {
  const fields = Object.fromEntries(
    Object.entries(data).map(([key, value]) => [
      key,
      typeof value === 'boolean'
        ? { booleanValue: value }
        : typeof value === 'number'
          ? { integerValue: String(value) }
          : { stringValue: String(value) },
    ])
  );
  return { name: 'projects/demo-tapin/databases/(default)/documents/' + path, fields };
}

export function restFixture(t, initial = {}, hooks = {}) {
  const store = createLocalStore(initial);
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (input, options = {}) => {
    const url = new URL(input);
    if (url.hostname !== 'firestore.googleapis.com')
      throw new Error('Unexpected network destination');
    const path = url.pathname.split('/documents')[1].replace(/^\//, '');
    const request = {
      path,
      method: options.method || 'GET',
      body: options.body ? JSON.parse(options.body) : {},
      url,
      options,
    };
    requests.push(request);
    const intercepted = await hooks.before?.(request, store);
    if (intercepted) return intercepted;
    const result = store.handle(path, request.method, request.body, url.searchParams);
    await hooks.after?.(request, store, result);
    return Response.json(result.body, { status: result.status });
  });
  return { store, requests };
}

export const studioDocument = () =>
  document('studios/test-studio', {
    ownerUid: 'owner',
    name: 'Studio',
    standingText: 'Description',
    createdAt: '2026-09-12',
  });
export const eventDocument = (id = 'event', data = {}) =>
  document('studios/test-studio/announcements/' + id, {
    title: 'Class',
    body: 'Description',
    whenText: 'Monday 10:00',
    price: '',
    signupsUntil: '2099-01-01',
    visibility: 'live',
    createdAt: '2026-09-12',
    goingCount: 0,
    declinedCount: 0,
    ...data,
  });

export function localStorageFixture(t) {
  const data = new Map();
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, value),
      removeItem: (key) => data.delete(key),
    },
  });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  });
  return data;
}
