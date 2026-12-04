import { test, expect } from '@playwright/test';
import { PUBLIC_STUDIO_FIELDS, PUBLIC_ANNOUNCEMENT_FIELDS } from '../../public/js/public-data.js';

async function viewCount(request, slug, target) {
  const result = await (
    await request.get('/__local/documents/studios/' + slug + '/viewEvents')
  ).json();
  return (result.documents || []).filter((entry) => entry.fields.target.stringValue === target)
    .length;
}

test.beforeEach(async ({ page }) => {
  await page.route('https://firestore.googleapis.com/**', (route) => route.abort());
});

async function seed(
  request,
  {
    standingOnBoard = false,
    expires = '2026-09-12',
    visibility = 'live',
    ownerUid = 'local-owner',
    name = 'Test Studio',
    views = 0,
  } = {}
) {
  const slug = 'board-' + crypto.randomUUID();
  const fields = (data) =>
    Object.fromEntries(
      Object.entries(data).map(([key, value]) => [
        key,
        typeof value === 'boolean'
          ? { booleanValue: value }
          : typeof value === 'number'
            ? { integerValue: String(value) }
            : { stringValue: value },
      ])
    );
  const studio = await request.post('/__local/documents/studios?documentId=' + slug, {
    data: {
      fields: fields({
        ownerUid,
        name,
        views,
        standingTitle: 'Visiting card',
        standingText: 'Permanent description',
        standingOnBoard,
        standingSignupsUntil: '2020-01-01',
        createdAt: '2026-09-12',
      }),
    },
  });
  expect(studio.ok()).toBeTruthy();
  const entry = await request.post(
    '/__local/documents/studios/' + slug + '/announcements?documentId=event',
    {
      data: {
        fields: fields({
          title: 'Temporary event',
          body: 'Event description',
          whenText: 'Monday 10:00',
          signupsUntil: expires,
          visibility,
          goingCount: 0,
          declinedCount: 0,
        }),
      },
    }
  );
  expect(entry.ok()).toBeTruthy();
  if (visibility === 'live') {
    const index = await request.post(
      '/__local/documents/studios/' + slug + '/publicIndex?documentId=event',
      {
        data: { fields: fields({ visibility: 'live' }) },
      }
    );
    expect(index.ok()).toBeTruthy();
  }
  for (const [response, collection, id, allowed] of [
    [studio, 'public', 'board', PUBLIC_STUDIO_FIELDS],
    [entry, 'publicAnnouncements', 'event', PUBLIC_ANNOUNCEMENT_FIELDS],
  ]) {
    const source = await response.json();
    const result = await request.post(
      '/__local/documents/studios/' + slug + '/' + collection + '?documentId=' + id,
      {
        data: {
          fields: Object.fromEntries(
            Object.entries(source.fields).filter(([key]) => allowed.includes(key))
          ),
        },
      }
    );
    expect(result.ok()).toBeTruthy();
  }
  return slug;
}

test('unchecked card appears automatically after midnight without reloading', async ({
  page,
  request,
}) => {
  const slug = await seed(request);
  await page.clock.setFixedTime(new Date('2026-09-12T21:59:59Z'));
  await page.goto('/' + slug);
  await expect(page.locator('#event')).toBeVisible();
  await expect(page.locator('#visiting-card.rendered-poster')).toHaveCount(0);
  await expect(page.locator('#visiting-card')).toHaveCount(0);
  await expect.poll(() => viewCount(request, slug, 'board')).toBe(1);
  expect(await viewCount(request, slug, 'standing')).toBe(0);
  await page.clock.setFixedTime(new Date('2026-09-12T22:00:00Z'));
  await expect(page.locator('#event')).toHaveCount(0);
  await expect(page.locator('#visiting-card')).toBeVisible();
  await expect.poll(() => viewCount(request, slug, 'standing')).toBe(1);

  await expect(page.locator('.btn-yes')).toHaveCount(0);
});

test('checked card coexists with an undated announcement', async ({ page, request }) => {
  const slug = await seed(request, { standingOnBoard: true, expires: '' });
  await page.goto('/' + slug);
  await expect(page.locator('#event')).toBeVisible();
  await expect(page.locator('#visiting-card')).toBeVisible();
});
test('expired announcement immediately falls back to a timeless card', async ({
  page,
  request,
}) => {
  const slug = await seed(request, { expires: '2020-01-01' });
  await page.goto('/' + slug);
  await expect(page.locator('#visiting-card')).toBeVisible();
  await expect(page.locator('#event')).toHaveCount(0);
  await expect(page.locator('#announcements canvas')).toHaveAttribute(
    'aria-label',
    /Permanent description/
  );
});
test('announcement load failure shows a card and an explicit retry action', async ({
  page,
  request,
}) => {
  const slug = await seed(request);
  await page.route('**/__local/documents/studios/*:runQuery*', (route) =>
    route.fulfill({ status: 503, body: '{}' })
  );
  await page.goto('/' + slug);
  await expect(page.locator('#visiting-card')).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('Nie udało się pobrać ogłoszenia');
  await expect(page.getByRole('button', { name: 'Spróbuj ponownie' })).toBeVisible();
});
test('signup and cancellation persist across page reloads', async ({ page, request }) => {
  const slug = await seed(request, { expires: '' });
  await page.goto('/' + slug);
  await page.getByLabel('Twoje imię').fill('Test');
  await page.getByRole('button', { name: 'Idę', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Idę', exact: true }).click();
  await expect(page.locator('.signup-done')).toBeVisible();
  await page.reload();
  await expect(page.locator('.signup-done')).toBeVisible();
  await page.getByRole('button', { name: 'Odwołaj obecność' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Odwołaj obecność', exact: true })
    .click();
  await expect(page.getByLabel('Twoje imię')).toBeVisible();
  await expect(page.locator('.signup-count')).toHaveCount(0);
});

test('clicked, pasted and legacy deep links count only for the studio in the URL', async ({
  page,
  request,
}) => {
  const first = await seed(request, { expires: '' });
  const second = await seed(request, { expires: '' });
  await page.goto('/panel');
  await page.setContent('<a href="/' + first + '">Published link</a>');
  await page.getByRole('link', { name: 'Published link' }).click();
  await expect(page.locator('#event')).toBeVisible();
  await expect.poll(() => viewCount(request, first, 'board')).toBe(1);
  expect(await viewCount(request, second, 'board')).toBe(0);
  await page.goto('/' + first);
  await expect.poll(() => viewCount(request, first, 'board')).toBe(2);
  await page.goto('/' + second);
  await expect.poll(() => viewCount(request, second, 'board')).toBe(1);
  expect(await viewCount(request, first, 'board')).toBe(2);
  await page.goto('/' + first + '/old-link');
  await expect(page).toHaveURL(new RegExp('/' + first + '$'));
  await expect.poll(() => viewCount(request, first, 'board')).toBe(3);
  expect(await viewCount(request, second, 'board')).toBe(1);
});

test('public page never requests owner documents or metrics and displays no response total', async ({
  page,
  request,
}) => {
  const slug = await seed(request, { expires: '' });
  const paths = [];
  page.on('request', (request) => {
    if (request.method() === 'GET' && request.url().includes('/__local/documents/'))
      paths.push(new URL(request.url()).pathname);
  });
  await page.goto('/' + slug);
  await expect(page.locator('#event')).toBeVisible();
  await expect(page.locator('.signup-count')).toHaveCount(0);
  expect(paths).toEqual([
    '/__local/documents/studios/' + slug + '/public/board',
    '/__local/documents/studios/' + slug + '/publicAnnouncements/event',
  ]);
});

test('changing the signed-in account discards the previous studio and statistics', async ({
  page,
  request,
}) => {
  await seed(request, { ownerUid: 'owner-a', name: 'Studio Alpha', views: 17, expires: '' });
  await seed(request, { ownerUid: 'owner-b', name: 'Studio Beta', views: 3, expires: '' });
  await page.route('**/__local/auth.js', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `
    const makeUser = uid => ({uid,email:uid+'@example.test',getIdToken:async()=>uid});
    export const auth={currentUser:makeUser(sessionStorage.getItem('test-owner')||'owner-a')};
    const listeners=new Set();
    export class GoogleAuthProvider {setCustomParameters(){}}
    export function onAuthStateChanged(auth,cb){listeners.add(cb);queueMicrotask(()=>cb(auth.currentUser));return ()=>listeners.delete(cb);}
    export async function signOut(){auth.currentUser=null;for(const cb of listeners) await cb(null);}
    export async function signInWithPopup(){}
    export const signInWithRedirect=signInWithPopup;
    window.switchTestOwner=async uid=>{sessionStorage.setItem('test-owner',uid);auth.currentUser=makeUser(uid);for(const cb of listeners) await cb(auth.currentUser);};
  `,
    })
  );
  await page.goto('/panel');
  await expect(page.getByRole('heading', { name: 'Studio Alpha', exact: true })).toBeVisible();
  await expect(page.locator('[data-counter="studio:views"]')).toHaveText('17');
  await page.evaluate(() => globalThis.switchTestOwner('owner-b'));
  await expect(page.getByRole('heading', { name: 'Studio Beta', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Studio Alpha', exact: true })).toHaveCount(0);
  await expect(page.locator('[data-counter="studio:views"]')).toHaveText('3');
});
