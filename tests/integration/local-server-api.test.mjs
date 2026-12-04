// HTTP API tests for the local development server (scripts/local-server.mjs).
// The server stands in for the Firestore REST API during local development and the
// browser tests, so its request/response contract must match what public/js/rest.js expects.
// Each run starts its own server on a free loopback port with a temporary data folder.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const API = '/__local/documents';
const NAME = 'projects/demo-tapin/databases/(default)/documents/';
let port;
let origin;
let dataRoot;
let server;

async function freePort() {
  if (process.env.TAPIN_API_TEST_PORT) return Number(process.env.TAPIN_API_TEST_PORT);
  const probe = net.createServer();
  await new Promise((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const { port: free } = probe.address();
  await new Promise((resolve) => probe.close(resolve));
  return free;
}

async function startServer() {
  server = spawn(process.execPath, ['scripts/local-server.mjs'], {
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, TAPIN_LOCAL_PORT: String(port), TAPIN_LOCAL_DATA_ROOT: dataRoot },
  });
  for (let attempt = 0; attempt < 50; attempt++) {
    if (server.exitCode !== null) throw new Error('Local server exited during startup.');
    try {
      if ((await fetch(origin + '/panel')).ok) return;
    } catch {
      /* Wait for the server to listen. */
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error('Local server startup timed out.');
}

async function stopServer() {
  if (!server || server.exitCode !== null) return;
  const exited = new Promise((resolve) => server.once('exit', resolve));
  server.kill();
  await exited;
}

// node:http instead of fetch, so a test can send any Host or Origin header.
function raw(method, pathname, { body, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const request = http.request(
      { host: '127.0.0.1', port, method, path: pathname, headers },
      (response) => {
        let text = '';
        response.on('data', (chunk) => (text += chunk));
        response.on('end', () => resolve({ status: response.statusCode, text }));
      }
    );
    request.on('error', reject);
    if (body !== undefined) request.write(body);
    request.end();
  });
}

async function api(method, documentPath, body) {
  const response = await fetch(origin + API + '/' + documentPath, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, body: await response.json() };
}

const fields = (data) =>
  Object.fromEntries(Object.entries(data).map(([key, value]) => [key, { stringValue: value }]));

before(async () => {
  port = await freePort();
  origin = `http://127.0.0.1:${port}`;
  dataRoot = await mkdtemp(path.join(os.tmpdir(), 'tapin-api-'));
  await startServer();
});

after(async () => {
  await stopServer();
  await rm(dataRoot, { recursive: true, force: true });
});

test('GET returns an existing document and 404 for a missing one', async () => {
  const found = await api('GET', 'studios/pilates');
  assert.equal(found.status, 200);
  assert.equal(found.body.name, 'studios/pilates');
  assert.equal(typeof found.body.fields.ownerUid.stringValue, 'string');
  assert.ok(found.body.updateTime);

  const missing = await api('GET', 'studios/pilates/announcements/does-not-exist');
  assert.equal(missing.status, 404);
});

test('POST creates a document once; repeating the same id is rejected with 409', async () => {
  const create = () =>
    api('POST', 'studios/pilates/announcements?documentId=api-create', {
      fields: fields({ title: 'Joga', visibility: 'draft' }),
    });
  const first = await create();
  assert.equal(first.status, 200);
  assert.equal(first.body.name, NAME + 'studios/pilates/announcements/api-create');
  assert.equal(first.body.fields.title.stringValue, 'Joga');

  const second = await create();
  assert.equal(second.status, 409);
  assert.equal(second.body.error.message, 'ALREADY_EXISTS');
  const stored = await api('GET', 'studios/pilates/announcements/api-create');
  assert.equal(stored.body.fields.title.stringValue, 'Joga');
});

test('POST rejects a missing or invalid document id with 400', async () => {
  for (const query of ['', '?documentId=', '?documentId=bad%20id!', '?documentId=a.b']) {
    const response = await api('POST', 'studios/pilates/announcements' + query, {
      fields: fields({ title: 'X' }),
    });
    assert.equal(response.status, 400, query || '(no documentId)');
    assert.equal(response.body.error.message, 'Invalid document id');
  }
});

test('paths outside studios/ or with unsafe characters are rejected with 400', async () => {
  for (const documentPath of ['users/someone', 'panelAccess/owner', 'studios/pila.tes']) {
    const response = await api('GET', documentPath);
    assert.equal(response.status, 400, documentPath);
    assert.equal(response.body.error.message, 'Invalid document path');
  }
});

test('PATCH with an update mask changes only the listed fields and 404s for a missing document', async () => {
  await api('POST', 'studios/pilates/announcements?documentId=api-patch', {
    fields: fields({ title: 'Before', body: 'Keep me', price: '60' }),
  });
  const mask = 'updateMask.fieldPaths=title&updateMask.fieldPaths=price';
  const patched = await api('PATCH', `studios/pilates/announcements/api-patch?${mask}`, {
    fields: fields({ title: 'After' }),
  });
  assert.equal(patched.status, 200);
  assert.equal(patched.body.fields.title.stringValue, 'After');
  assert.equal(patched.body.fields.body.stringValue, 'Keep me');
  // A masked field missing from the body is removed, as in Firestore.
  assert.equal(patched.body.fields.price, undefined);

  const missing = await api('PATCH', `studios/pilates/announcements/no-such-doc?${mask}`, {
    fields: fields({ title: 'X' }),
  });
  assert.equal(missing.status, 404);
  assert.equal(missing.body.error.message, 'NOT_FOUND');
});

test('collection listing pages with pageSize and nextPageToken without losing documents', async () => {
  for (const id of ['page-a', 'page-b', 'page-c'])
    await api('POST', `studios/pilates/signups-api?documentId=${id}`, {
      fields: fields({ name: id }),
    });
  const first = await api('GET', 'studios/pilates/signups-api?pageSize=2');
  assert.equal(first.status, 200);
  assert.equal(first.body.documents.length, 2);
  assert.equal(first.body.nextPageToken, '2');
  const second = await api(
    'GET',
    `studios/pilates/signups-api?pageSize=2&pageToken=${first.body.nextPageToken}`
  );
  assert.equal(second.body.documents.length, 1);
  assert.equal(second.body.nextPageToken, undefined);
  const names = [...first.body.documents, ...second.body.documents].map(
    (doc) => doc.fields.name.stringValue
  );
  assert.deepEqual(names, ['page-a', 'page-b', 'page-c']);

  const empty = await api('GET', 'studios/pilates/empty-collection');
  assert.equal(empty.status, 200);
  assert.deepEqual(empty.body.documents, []);
});

test('runQuery returns only documents matching the field filter', async () => {
  for (const [id, visibility] of [
    ['query-live', 'live'],
    ['query-draft', 'draft'],
  ])
    await api('POST', `studios/pilates/queryIndex?documentId=${id}`, {
      fields: fields({ visibility }),
    });
  const response = await api('POST', 'studios/pilates:runQuery', {
    structuredQuery: {
      from: [{ collectionId: 'queryIndex' }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'visibility' },
          op: 'EQUAL',
          value: { stringValue: 'live' },
        },
      },
    },
  });
  assert.equal(response.status, 200);
  assert.deepEqual(
    response.body.map((entry) => entry.document.name),
    [NAME + 'studios/pilates/queryIndex/query-live']
  );
  assert.equal(response.body[0].document.fields.visibility.stringValue, 'live');
});

test('commit is atomic: a failed precondition writes nothing and returns 409', async () => {
  const created = await api('POST', 'studios/pilates/announcements?documentId=api-commit', {
    fields: fields({ title: 'Original' }),
  });
  const write = (id, title) => ({
    update: { name: NAME + 'studios/pilates/announcements/' + id, fields: fields({ title }) },
  });
  const response = await api('POST', ':commit', {
    writes: [
      write('api-commit-new', 'Should not exist'),
      {
        ...write('api-commit', 'Changed'),
        currentDocument: { updateTime: '2000-01-01T00:00:00Z' },
      },
    ],
  });
  assert.equal(response.status, 409);
  assert.equal(response.body.error.message, 'FAILED_PRECONDITION');
  assert.equal((await api('GET', 'studios/pilates/announcements/api-commit-new')).status, 404);
  const unchanged = await api('GET', 'studios/pilates/announcements/api-commit');
  assert.equal(unchanged.body.fields.title.stringValue, 'Original');

  const fresh = await api('POST', ':commit', {
    writes: [
      {
        ...write('api-commit', 'Changed'),
        currentDocument: { updateTime: created.body.updateTime },
      },
    ],
  });
  assert.equal(fresh.status, 200);
  assert.equal(fresh.body.writeResults.length, 1);
});

test('commit preconditions: exists=false on an existing document is 409, exists=true on a missing one is 400', async () => {
  const existing = await api('POST', ':commit', {
    writes: [
      {
        update: { name: NAME + 'studios/pilates', fields: fields({ name: 'X' }) },
        currentDocument: { exists: false },
      },
    ],
  });
  assert.equal(existing.status, 409);
  assert.equal(existing.body.error.message, 'ALREADY_EXISTS');

  const missing = await api('POST', ':commit', {
    writes: [
      {
        update: { name: NAME + 'studios/pilates/announcements/ghost', fields: fields({}) },
        currentDocument: { exists: true },
      },
    ],
  });
  assert.equal(missing.status, 400);
  assert.equal(missing.body.error.message, 'FAILED_PRECONDITION');
});

test('commit increments a counter and rejects an increment on a missing document with 404', async () => {
  await api('POST', 'studios/pilates/counters?documentId=views', {
    fields: { total: { integerValue: '5' } },
  });
  const increment = (id) => ({
    writes: [
      {
        transform: {
          document: NAME + 'studios/pilates/counters/' + id,
          fieldTransforms: [{ fieldPath: 'total', increment: { integerValue: '2' } }],
        },
      },
    ],
  });
  assert.equal((await api('POST', ':commit', increment('views'))).status, 200);
  const counter = await api('GET', 'studios/pilates/counters/views');
  assert.equal(counter.body.fields.total.integerValue, '7');

  const missing = await api('POST', ':commit', increment('no-counter'));
  assert.equal(missing.status, 404);
  assert.equal(missing.body.error.message, 'NOT_FOUND');
});

test('commit rejects a write outside studios/ with 400', async () => {
  const response = await api('POST', ':commit', {
    writes: [{ update: { name: NAME + 'panelAccess/someone', fields: fields({ enabled: 'y' }) } }],
  });
  assert.equal(response.status, 400);
  assert.equal(response.body.error.message, 'Invalid document path');
});

test('DELETE removes a document and an unsupported method returns 405', async () => {
  await api('POST', 'studios/pilates/announcements?documentId=api-delete', {
    fields: fields({ title: 'Delete me' }),
  });
  assert.equal((await api('DELETE', 'studios/pilates/announcements/api-delete')).status, 200);
  assert.equal((await api('GET', 'studios/pilates/announcements/api-delete')).status, 404);

  const put = await api('PUT', 'studios/pilates', { fields: {} });
  assert.equal(put.status, 405);
  const postPage = await raw('POST', '/panel', { headers: { Host: `127.0.0.1:${port}` } });
  assert.equal(postPage.status, 405);
});

test('requests with a foreign Host or Origin header are refused with 403', async () => {
  const foreignHost = await raw('GET', API + '/studios/pilates', {
    headers: { Host: 'evil.example:80' },
  });
  assert.equal(foreignHost.status, 403);
  assert.equal(JSON.parse(foreignHost.text).error, 'Local requests only');

  const foreignOrigin = await raw('POST', API + '/studios/pilates/announcements?documentId=x', {
    headers: { Host: `127.0.0.1:${port}`, Origin: 'https://evil.example' },
    body: JSON.stringify({ fields: {} }),
  });
  assert.equal(foreignOrigin.status, 403);
  assert.equal(JSON.parse(foreignOrigin.text).error, 'Local origin required');
  assert.equal((await api('GET', 'studios/pilates/announcements/x')).status, 404);

  const sameOrigin = await raw('GET', API + '/studios/pilates', {
    headers: { Host: `localhost:${port}`, Origin: `http://localhost:${port}` },
  });
  assert.equal(sameOrigin.status, 200);
});

test('static paths cannot escape the public folder', async () => {
  const response = await raw('GET', '/..%2f..%2fpackage.json', {
    headers: { Host: `127.0.0.1:${port}` },
  });
  assert.equal(response.status, 403);
  assert.doesNotMatch(response.text, /"devDependencies"/);
});

test('a request body over 10 MB is refused with 413', async () => {
  const response = await raw('POST', API + '/studios/pilates/announcements?documentId=huge', {
    headers: { Host: `127.0.0.1:${port}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: fields({ title: 'x'.repeat(10_100_000) }) }),
  });
  assert.equal(response.status, 413);
  assert.equal((await api('GET', 'studios/pilates/announcements/huge')).status, 404);
});

test('the served REST client and sign-in module point at the local API, never at Firebase', async () => {
  const rest = await fetch(origin + '/js/rest.js');
  assert.equal(rest.status, 200);
  assert.match(rest.headers.get('content-type'), /text\/javascript/);
  const restSource = await rest.text();
  assert.match(restSource, /const BASE = location\.origin \+ "\/__local\/documents";/);
  assert.doesNotMatch(restSource, /const BASE = .*firestore\.googleapis\.com/);

  const auth = await fetch(origin + '/__local/auth.js');
  assert.equal(auth.status, 200);
  assert.match(await auth.text(), /export function onAuthStateChanged/);
});

test('writes survive a server restart', async () => {
  await api('POST', 'studios/pilates/announcements?documentId=api-persist', {
    fields: fields({ title: 'Persisted' }),
  });
  await stopServer();
  const saved = JSON.parse(await readFile(path.join(dataRoot, 'documents.json'), 'utf8'));
  assert.ok(saved['studios/pilates/announcements/api-persist']);
  await startServer();
  const reloaded = await api('GET', 'studios/pilates/announcements/api-persist');
  assert.equal(reloaded.status, 200);
  assert.equal(reloaded.body.fields.title.stringValue, 'Persisted');
});
