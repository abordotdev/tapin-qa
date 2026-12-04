import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '@playwright/test';
import { encodeValue } from '../../public/js/rest.js';
import { PUBLIC_STUDIO_FIELDS, PUBLIC_ANNOUNCEMENT_FIELDS } from '../../public/js/public-data.js';

// Automated WCAG 2.1 A/AA checks with axe-core on the key owner and client screens.
// axe finds only part of the real problems, but it catches missing labels, broken ARIA
// and similar regressions. Known violations are marked with test.fail(), not hidden.
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

const scan = (page) => new AxeBuilder({ page }).withTags(WCAG);
const summary = (violations) =>
  violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);

const studios = new WeakMap();
const fields = (data) =>
  Object.fromEntries(Object.entries(data).map(([key, value]) => [key, encodeValue(value)]));

async function post(request, path, data) {
  const response = await request.post('/__local/documents/' + path, { data: { fields: data } });
  expect(response.ok()).toBeTruthy();
  return (await response.json()).fields;
}

// A studio with one live announcement that accepts sign-ups, owned by the fake signed-in user.
async function seedAnnouncement(request, slug, id, title) {
  const entry = await post(
    request,
    `studios/${slug}/announcements?documentId=${id}`,
    fields({
      title,
      body: 'Spokojne zajęcia dla osób, które zaczynają.',
      whenText: 'Sobota 10:00',
      price: '',
      signupsUntil: '2099-01-01',
      signupsEnabled: true,
      visibility: 'live',
      goingCount: 0,
      declinedCount: 0,
      createdAt: '2026-09-12',
    })
  );
  const projection = Object.fromEntries(
    Object.entries(entry).filter(([key]) => PUBLIC_ANNOUNCEMENT_FIELDS.includes(key))
  );
  await post(request, `studios/${slug}/publicAnnouncements?documentId=${id}`, projection);
  await post(
    request,
    `studios/${slug}/publicIndex?documentId=${id}`,
    fields({ visibility: 'live' })
  );
}

test.beforeEach(async ({ page, request }) => {
  await page.route('https://firestore.googleapis.com/**', (route) => route.abort());
  const slug = 'a11y-' + crypto.randomUUID();
  studios.set(page, slug);
  const studio = await post(
    request,
    'studios?documentId=' + slug,
    fields({
      ownerUid: slug,
      name: 'Studio Lotos',
      standingTitle: 'Studio Lotos – pilates i joga',
      standingText: 'Kameralne zajęcia w małych grupach.',
      createdAt: '2026-09-12',
    })
  );
  const publicStudio = Object.fromEntries(
    Object.entries(studio).filter(([key]) => PUBLIC_STUDIO_FIELDS.includes(key))
  );
  await post(request, `studios/${slug}/public?documentId=board`, publicStudio);
  await seedAnnouncement(request, slug, 'joga', 'Joga dla początkujących');
  await page.route('**/__local/auth.js', async (route) => {
    const response = await route.fetch();
    const source = (await response.text()).replace(/uid: "[^"]+"/, 'uid: ' + JSON.stringify(slug));
    await route.fulfill({ response, body: source });
  });
});

// Each screen: how to open it and an element that shows it has finished loading.
const screens = [
  {
    name: 'public board with a sign-up form',
    open: (page) => page.goto('/' + studios.get(page)),
    ready: (page) => page.getByRole('button', { name: 'Idę', exact: true }),
  },
  {
    name: 'owner start screen',
    open: (page) => page.goto('/panel'),
    ready: (page) => page.locator('.screen-start'),
  },
  {
    name: 'announcement creator, first step',
    open: (page) => page.goto('/panel#/new'),
    ready: (page) => page.getByRole('textbox', { name: 'Tytuł', exact: true }),
  },
  {
    name: 'announcement creator, look step with live poster',
    open: async (page) => {
      await page.goto('/panel#/new');
      await page.getByRole('textbox', { name: 'Tytuł', exact: true }).fill('Warsztat');
      await page.getByRole('button', { name: '5. Wygląd' }).click();
    },
    ready: (page) => page.getByRole('img', { name: 'Podgląd plakatu na żywo' }),
  },
  {
    name: 'visit statistics screen',
    open: (page) => page.goto('/panel#/stats'),
    ready: (page) => page.getByText('Wejścia i zapisy'),
  },
  {
    name: '"Więcej" menu',
    open: (page) => page.goto('/panel#/more'),
    ready: (page) => page.getByText('Historia', { exact: true }),
  },
];

for (const screen of screens) {
  // Structure, names, roles and ARIA. Colour contrast is checked separately below.
  test(`${screen.name} has no WCAG A/AA violations (except contrast)`, async ({ page }) => {
    await screen.open(page);
    await expect(screen.ready(page)).toBeVisible();
    const { violations } = await scan(page).disableRules(['color-contrast']).analyze();
    expect(summary(violations)).toEqual([]);
  });

  test(`${screen.name} has enough colour contrast`, async ({ page }) => {
    // Known bug BUG-05 (BUG-REPORTS.md): grey secondary text is below the 4.5:1 ratio.
    test.fail(true, 'BUG-05: low-contrast secondary text');
    await screen.open(page);
    await expect(screen.ready(page)).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
    expect(summary(violations)).toEqual([]);
  });
}

test('history with an untitled announcement gives every entry an accessible name', async ({
  page,
  request,
}) => {
  // Known bug BUG-02 (BUG-REPORTS.md): an untitled announcement is an empty, unnamed button.
  test.fail(true, 'BUG-02: untitled announcement renders as a history tile without a name');
  const slug = studios.get(page);
  const hidden = await request.patch(
    `/__local/documents/studios/${slug}/announcements/joga` +
      '?updateMask.fieldPaths=visibility&updateMask.fieldPaths=title&updateMask.fieldPaths=whenText',
    { data: { fields: fields({ visibility: 'off', title: '', whenText: '' }) } }
  );
  expect(hidden.ok()).toBeTruthy();
  await page.goto('/panel#/history');
  await expect(page.locator('.screen-history .tile')).toHaveCount(1);
  const { violations } = await scan(page).disableRules(['color-contrast']).analyze();
  expect(summary(violations)).toEqual([]);
});
