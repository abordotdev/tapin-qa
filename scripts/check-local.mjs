import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const origin = 'http://127.0.0.1:4173';
const getSource = async (pathname) => {
  const response = await fetch(origin + pathname);
  assert.equal(response.status, 200, pathname);
  return response.text();
};
const moduleFrom = (source) =>
  import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
globalThis.location = { origin };
const restSource = await getSource('/js/rest.js');
assert.match(restSource, /const BASE = location.origin/);
const rest = await moduleFrom(restSource);
const localAuth = await moduleFrom(await getSource('/__local/auth.js'));
await new Promise((resolve) =>
  localAuth.onAuthStateChanged(localAuth.auth, (user) => {
    assert.ok(user.uid);
    resolve();
  })
);
const studio = await rest.findStudioByOwner(localAuth.auth.currentUser.uid, 'local-only');
assert.equal(studio.slug, 'pilates');
const initialCount = (await rest.listAnnouncements('pilates')).length;
const id = `local-check-${Date.now()}`;
const collection = 'studios/pilates/announcements';
try {
  const created = await rest.createDocument(
    collection,
    id,
    { title: 'Local verification', views: 0 },
    'local-only'
  );
  assert.equal(created.slug, id);
  assert.equal(await rest.createDocument(collection, id, {}, 'local-only'), null);
  await rest.updateFields(`${collection}/${id}`, { title: 'Saved locally' }, 'local-only');
  assert.equal((await rest.getAnnouncement('pilates', id)).title, 'Saved locally');
  await rest.addSignup('pilates', id, 'local-check', { name: 'Test', status: 'yes' });
  assert.equal((await rest.listSignups('pilates', id, 'local-only')).length, 1);
  await rest.nudgeCounter(`${collection}/${id}`, 'views', 1);
  assert.equal((await rest.getAnnouncement('pilates', id)).views, 1);
  const saved = JSON.parse(
    await readFile(new URL('../.local-data/documents.json', import.meta.url), 'utf8')
  );
  assert.equal(saved[`${collection}/${id}`].fields.title.stringValue, 'Saved locally');
} finally {
  await rest.removeSignup('pilates', id, 'local-check');
  await rest.deleteDocument(`${collection}/${id}`, 'local-only');
}
assert.equal(await rest.getAnnouncement('pilates', id), null);
assert.equal((await rest.listAnnouncements('pilates')).length, initialCount);
assert.match(await getSource('/panel'), /id="app"/);
assert.match(await getSource('/js/panel.js'), /from "\/__local\/auth.js"/);
assert.match(await getSource('/js/firebase.js'), /__local\/auth.js/);
assert.match(await getSource('/pilates'), /board/);
assert.ok(JSON.parse(await getSource('/version.json')).build);
const forbidden = await fetch(`${origin}/__local/documents/studios/pilates`, {
  headers: { Origin: 'https://example.com' },
});
assert.equal(forbidden.status, 403);
const productionPanel = await readFile(new URL('../public/js/panel.js', import.meta.url), 'utf8');
assert.ok(!productionPanel.includes('/__local/auth.js'));
console.log(
  'PASS: automatic local sign-in, studio lookup, CRUD, signups, counters, disk persistence, routes, JSON and origin isolation. Test records removed.'
);
