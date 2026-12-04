import { createLocalStore } from './local-store.mjs';
import http from 'node:http';
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { publicProjection } from '../public/js/public-data.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const publicRoot = path.join(root, 'public');
const dataRoot = path.resolve(root, process.env.TAPIN_LOCAL_DATA_ROOT || '.local-data');
const dataFile = path.join(dataRoot, 'documents.json');
const prefix = '/__local/documents';
const port = Number(process.env.TAPIN_LOCAL_PORT || 4173);

await mkdir(dataRoot, { recursive: true });
let documents;
try {
  documents = JSON.parse(await readFile(dataFile, 'utf8'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
  // New checkouts start with explicit development data and never read production.
  documents = {
    'studios/pilates': {
      name: 'studios/pilates',
      fields: {
        ownerUid: { stringValue: 'local-owner' },
        name: { stringValue: 'Studio testowe' },
        standingText: { stringValue: 'Lokalna tablica testowa' },
        createdAt: { stringValue: new Date().toISOString() },
      },
    },
  };
  await writeFile(dataFile, JSON.stringify(documents, null, 2));
}

// Upgrade only the isolated development store; production requires its own
// explicitly authorized migration and real security-rule verification.
for (const [documentPath, document] of Object.entries(documents)) {
  const data = Object.fromEntries(
    Object.entries(document.fields || {}).map(([key, field]) => [
      key,
      field.stringValue ??
        field.booleanValue ??
        (field.integerValue !== undefined ? Number(field.integerValue) : field.doubleValue),
    ])
  );
  const projection = publicProjection(documentPath, data);
  if (projection?.data)
    documents[projection.path] = {
      name: projection.path,
      fields: Object.fromEntries(
        Object.keys(projection.data).map((key) => [key, document.fields[key]])
      ),
    };
  if (projection?.data && documentPath.split('/').length === 4) {
    const parts = documentPath.split('/');
    const indexPath = `studios/${parts[1]}/publicIndex/${parts[3]}`;
    documents[indexPath] = { name: indexPath, fields: { visibility: { stringValue: 'live' } } };
  }
}
const store = createLocalStore(documents);

// Writes are queued so requests from multiple tabs cannot corrupt the data file.
let saving = Promise.resolve();
function persist() {
  const snapshot = JSON.stringify(store.snapshot(), null, 2);
  saving = saving.then(() => writeFile(dataFile, snapshot));
  return saving;
}
const ownerUid = documents['studios/pilates'].fields.ownerUid.stringValue;
const authSource = `
const user = { uid: ${JSON.stringify(ownerUid)}, email: "", getIdToken: async () => "local-only" };
export const auth = { currentUser: user };
const listeners = new Set();
export class GoogleAuthProvider { setCustomParameters() {} }
export function onAuthStateChanged(auth, callback) { listeners.add(callback); queueMicrotask(() => callback(auth.currentUser)); return () => listeners.delete(callback); }
export async function signOut(auth) { auth.currentUser = null; for (const callback of listeners) await callback(null); }
export async function signInWithPopup(auth) { auth.currentUser = user; for (const callback of listeners) await callback(user); }
export const signInWithRedirect = signInWithPopup;
`;
const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};

const server = http.createServer(async (request, response) => {
  const send = (status, value, type = 'application/json') => {
    response.writeHead(status, {
      'Content-Type': `${type}; charset=utf-8`,
      'Cache-Control': 'no-store',
    });
    response.end(
      type === 'application/json' && !Buffer.isBuffer(value) ? JSON.stringify(value) : value
    );
  };
  try {
    // Restrict Host and Origin as well as binding to loopback.
    const allowedHosts = new Set([`localhost:${port}`, `127.0.0.1:${port}`]);
    if (!allowedHosts.has(request.headers.host)) return send(403, { error: 'Local requests only' });
    if (
      request.headers.origin &&
      ![`http://localhost:${port}`, `http://127.0.0.1:${port}`].includes(request.headers.origin)
    )
      return send(403, { error: 'Local origin required' });
    const url = new URL(request.url, `http://localhost:${port}`);
    if (url.pathname.startsWith(prefix)) {
      let raw = '';
      for await (const chunk of request) {
        raw += chunk;
        if (raw.length > 10_000_000) return send(413, { error: 'Request too large' });
      }
      const body = raw ? JSON.parse(raw) : {};
      const relative = decodeURIComponent(url.pathname.slice(prefix.length)).replace(/^\//, '');
      const result = store.handle(relative, request.method, body, url.searchParams);
      if (request.method !== 'GET' && result.status < 300) await persist();
      return send(result.status, result.body);
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') return send(405, {});
    if (url.pathname === '/__local/auth.js') return send(200, authSource, 'text/javascript');
    if (url.pathname === '/js/firebase.js')
      return send(200, 'export { auth } from "/__local/auth.js";', 'text/javascript');
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === '/' || pathname === '/panel') pathname = '/panel.html';
    let filename = path.resolve(publicRoot, `.${pathname}`);
    if (!filename.startsWith(publicRoot + path.sep)) return send(403, {});
    try {
      if ((await stat(filename)).isDirectory()) filename = path.join(filename, 'index.html');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      if (path.extname(pathname)) return send(404, {});
      filename = path.join(publicRoot, 'board.html');
    }
    let content = await readFile(filename);
    // These substitutions exist only in responses from this development server.
    // No authentication bypass or local database code goes into public/.
    if (pathname === '/js/panel.js')
      content = content
        .toString()
        .replace(/from ["']\/vendor\/firebase-auth\.js["']/, 'from "/__local/auth.js"');
    if (pathname === '/js/rest.js')
      content = content
        .toString()
        .replace(/const BASE = [\s\S]*?;/, `const BASE = location.origin + "${prefix}";`);
    send(200, content, mime[path.extname(filename)] ?? 'application/octet-stream');
  } catch (error) {
    console.error(error.message);
    if (!response.headersSent) send(500, { error: error.message });
    else response.end();
  }
});
server.listen(port, '127.0.0.1', () =>
  console.log(`Local app without Google: http://localhost:${port}/panel`)
);
