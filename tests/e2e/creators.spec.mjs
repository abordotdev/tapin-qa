import { test, expect } from '@playwright/test';
import { encodeValue } from '../../public/js/rest.js';
import { nextView, nextStandingView } from '../../public/js/statistics.js';
import { fillDate } from '../support/date-input.mjs';

const studios = new WeakMap();
test('uploaded logo retains detail after saving and reopening', async ({ page, request }) => {
  await page.goto('/panel#/studio');
  const source = await page.evaluate(() => {
    const canvas = globalThis.document.createElement('canvas');
    canvas.width = canvas.height = 1024;
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, 1024, 1024);
    context.fillStyle = '#121212';
    for (let x = 100; x < 924; x += 8) context.fillRect(x, 100, 4, 824);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await page.locator('#f-logo').setInputFiles({
    name: 'detail.png',
    mimeType: 'image/png',
    buffer: Buffer.from(source, 'base64'),
  });
  await expect(
    page.getByText('Logo zapisane. Widać je na tablicy i na plakacie.', { exact: true })
  ).toBeVisible();
  const record = await (
    await request.get(`/__local/documents/studios/${studios.get(page)}`)
  ).json();
  const data = record.fields.logoData.stringValue;
  expect(data.length).toBeLessThanOrEqual(190000);
  expect(data).toMatch(/^data:image\/png;/);
  await page.reload();
  const preview = page.locator('.logo-preview');
  await expect(preview).toBeVisible();
  await expect.poll(() => preview.evaluate((image) => image.naturalWidth)).toBe(1024);
  const pixels = await preview.evaluate((image) => {
    const canvas = globalThis.document.createElement('canvas');
    canvas.width = canvas.height = 1024;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);
    return [100, 104].map((x) => context.getImageData(x, 200, 1, 1).data[0]);
  });
  expect(pixels).toEqual([18, 255]);
});

async function goToStep(page, number) {
  await page
    .getByRole('navigation', { name: 'Kroki kreatora' })
    .getByRole('button', { name: new RegExp(`^${number}\\.`) })
    .click();
  await expect(page.locator('.creator-step-count')).toHaveText(new RegExp(`Krok ${number} z`));
}

async function publishCurrent(page) {
  await page.getByRole('button', { name: 'Wyślij na WhatsApp', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'WhatsApp', exact: true });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel('Tekst wiadomości')).toHaveValue(
    new URL('/' + studios.get(page), page.url()).href
  );
  await expect(dialog.getByAltText('Plakat do wysłania')).toBeVisible();
  await dialog.getByRole('button', { name: 'Zamknij', exact: true }).click();
}

async function chooseOption(page, root, name, option) {
  if (name === 'Rodzaj grafiku')
    return page
      .getByRole('button', {
        name: option === 'Pojedyncze terminy' ? 'Terminy' : 'Grafik tygodniowy',
        exact: true,
      })
      .click();
  await root.getByRole('combobox', { name, exact: true }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}

for (const kind of ['board', 'new']) {
  test(`named link and text styles persist on the public board: ${kind}`, async ({ page }) => {
    test.setTimeout(60000);
    await page.goto(`/panel#/${kind === 'board' ? 'board/edit' : 'new'}`);
    await page.getByRole('textbox', { name: 'Tytuł', exact: true }).fill('Styled title');
    await page
      .getByRole('textbox', { name: 'Opis (opcjonalnie)', exact: true })
      .fill('Styled description');
    await page.getByText('Link na plakacie', { exact: true }).click();
    await page.getByLabel('Adres linku (opcjonalnie)').fill('https://example.test/map');
    await page.getByLabel('Tekst linku (opcjonalnie)').fill('Lokalizacja');
    await expect(page.getByRole('link', { name: 'Lokalizacja', exact: true })).toHaveAttribute(
      'href',
      'https://example.test/map'
    );
    await goToStep(page, kind === 'board' ? 4 : 5);
    await page.getByRole('tab', { name: 'Link', exact: true }).click();
    await page.getByLabel('Kolor napisu linku', { exact: true }).fill('#e63388');
    await page.getByRole('tab', { name: 'Nagłówki', exact: true }).click();
    await page
      .getByRole('group', { name: 'Wyrównanie tytułu' })
      .getByRole('button', { name: 'Do lewej', exact: true })
      .click();
    await page
      .getByRole('group', { name: 'Wielkość tytułu' })
      .getByRole('button', { name: 'Duży' })
      .click();
    await page.getByLabel('Pochylenie tytułu').check();
    await page.getByLabel('Pogrubienie nagłówków').uncheck();
    await page.getByRole('tab', { name: 'Treść', exact: true }).click();
    for (const label of ['Do lewej', 'Środek']) {
      const button = page
        .getByRole('group', { name: 'Wyrównanie opisu' })
        .getByRole('button', { name: label, exact: true });
      await button.click();
      await expect(button).toHaveAttribute('aria-pressed', 'true');
    }
    await page
      .getByRole('group', { name: 'Wielkość opisu' })
      .getByRole('button', { name: 'Mały' })
      .click();
    await page.getByLabel('Pochylenie opisu').check();
    await page.getByLabel('Pogrubienie treści').uncheck();
    const visiblePreview = page.locator('.creator-look-preview .preview');
    await expect
      .poll(async () =>
        visiblePreview.evaluate((node) => {
          const canvas = node.querySelector('canvas').getBoundingClientRect();
          const link = node.querySelector('.content-link')?.getBoundingClientRect();
          return Boolean(link && link.top >= canvas.top && link.bottom <= canvas.bottom + 1);
        })
      )
      .toBeTruthy();
    await page.getByRole('group', { name: 'Wielkość opisu' }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: `.local-data/e2e/text-styles-${kind}.png` });
    await goToStep(page, kind === 'board' ? 6 : 7);
    await publishCurrent(page);
    await page.reload();
    await expect(page.getByLabel('Adres linku (opcjonalnie)')).toHaveValue(
      'https://example.test/map'
    );
    await goToStep(page, kind === 'board' ? 4 : 5);
    await page.getByRole('tab', { name: 'Link', exact: true }).click();
    await expect(page.getByLabel('Kolor napisu linku', { exact: true })).toHaveValue('#e63388');
    await page.getByRole('tab', { name: 'Nagłówki', exact: true }).click();
    await expect(
      page
        .getByRole('group', { name: 'Wyrównanie tytułu' })
        .getByRole('button', { name: 'Do lewej', exact: true })
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(
      page.getByRole('group', { name: 'Wielkość tytułu' }).getByRole('button', { name: 'Duży' })
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByLabel('Pochylenie tytułu')).toBeChecked();
    await expect(page.getByLabel('Pogrubienie nagłówków')).not.toBeChecked();
    await page.getByRole('tab', { name: 'Treść', exact: true }).click();
    await expect(
      page
        .getByRole('group', { name: 'Wyrównanie opisu' })
        .getByRole('button', { name: 'Środek', exact: true })
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(
      page.getByRole('group', { name: 'Wielkość opisu' }).getByRole('button', { name: 'Mały' })
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByLabel('Pochylenie opisu')).toBeChecked();
    await expect(page.getByLabel('Pogrubienie treści')).not.toBeChecked();
    await goToStep(page, 1);
    await page.getByLabel('Adres linku (opcjonalnie)').fill('javascript:alert(1)');
    await page.getByRole('button', { name: 'Dalej', exact: true }).click();
    await expect(page.getByLabel('Adres linku (opcjonalnie)')).toBeVisible();
    await page.getByLabel('Adres linku (opcjonalnie)').fill('https://example.test/map');
    await page.goto('/' + studios.get(page));
    const link = page.getByRole('link', { name: 'Lokalizacja', exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveClass(/poster-link/);
    await expect(link).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(link).toHaveCSS('box-shadow', 'none');
    await expect(link).toHaveAttribute('href', 'https://example.test/map');
    await page.screenshot({ path: `.local-data/e2e/content-link-${kind}.png` });
    expect(
      await page.evaluate(
        () => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth
      )
    ).toBeTruthy();
  });

  test(`partially filled schedule survives save and reopen: ${kind}`, async ({ page, request }) => {
    await page.goto(`/panel#/${kind === 'board' ? 'board/edit' : 'new'}`);
    await page.getByRole('textbox', { name: 'Tytuł', exact: true }).fill('');
    await goToStep(page, 2);

    await page.locator('#f-slot-title-0').fill('Class without day or hour');
    await chooseOption(page, page.locator('.slot:visible'), 'Minuty', '30');
    await goToStep(page, kind === 'board' ? 5 : 6);
    await expect(page.locator('.creator-step:visible canvas')).toBeVisible();
    await goToStep(page, kind === 'board' ? 6 : 7);
    await publishCurrent(page);
    const path = `/__local/documents/studios/${studios.get(page)}`;
    const record = await (
      await request.get(kind === 'board' ? path : `${path}/announcements`)
    ).json();
    const fields = kind === 'board' ? record.fields : record.documents[0].fields;
    const [slot] = JSON.parse(
      fields[kind === 'board' ? 'standingWhenSlots' : 'whenSlots'].stringValue
    );
    expect(slot).toMatchObject({ day: '', time: ':30', title: 'Class without day or hour' });
    await page.reload();
    await goToStep(page, 2);

    await expect(page.locator('#f-slot-title-0')).toHaveValue('Class without day or hour');
    await expect(page.locator('#f-time-0')).toHaveValue('');
    await expect(page.locator('#f-time-0-minute')).toHaveValue('30');
  });

  for (const mode of ['single', 'weekly']) {
    test(`all empty fields support next, download, save and publish: ${kind} ${mode}`, async ({
      page,
      request,
    }) => {
      await page.goto(`/panel#/${kind === 'board' ? 'board/edit' : 'new'}`);
      await page.getByRole('textbox', { name: 'Tytuł', exact: true }).fill('');
      await page.getByRole('textbox', { name: 'Opis (opcjonalnie)', exact: true }).fill('');
      await page.getByRole('button', { name: 'Dalej', exact: true }).click();
      if (mode === 'weekly') await chooseOption(page, page, 'Rodzaj grafiku', 'Grafik tygodniowy');
      const steps = kind === 'board' ? 6 : 7;
      for (let step = 2; step < steps; step++) {
        await expect(page.locator('.creator-step-count')).toHaveText(`Krok ${step} z ${steps}`);
        await page.getByRole('button', { name: 'Dalej', exact: true }).click();
      }
      await expect(page.locator('.creator-step-count')).toHaveText(`Krok ${steps} z ${steps}`);
      const download = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Pobierz', exact: true }).click();
      expect((await download).suggestedFilename()).toMatch(/\.png$/);
      await page.getByRole('button', { name: 'Zapisz', exact: true }).click();
      await expect(
        page.locator('.creator-step:visible .note').filter({ hasText: 'Zapisano.' }).first()
      ).toBeVisible();
      await page.getByRole('button', { name: 'Wyślij na WhatsApp', exact: true }).click();
      await expect(page.getByRole('dialog', { name: 'WhatsApp', exact: true })).toBeVisible();
      const path = `/__local/documents/studios/${studios.get(page)}`;
      const record = await (
        await request.get(kind === 'board' ? path : `${path}/announcements`)
      ).json();
      if (kind === 'new') expect(record.documents).toHaveLength(1);
      const fields = kind === 'board' ? record.fields : record.documents[0].fields;
      expect(fields[kind === 'board' ? 'standingTitle' : 'title'].stringValue).toBe('');
      expect(fields[kind === 'board' ? 'standingText' : 'body'].stringValue).toBe('');
      expect(fields[kind === 'board' ? 'standingWhenText' : 'whenText'].stringValue).toBe('');
      expect(
        JSON.parse(fields[kind === 'board' ? 'standingWhenSlots' : 'whenSlots'].stringValue)
      ).toEqual([]);
      await page.reload();
      await expect(page.getByRole('textbox', { name: 'Tytuł', exact: true })).toHaveValue('');
    });
  }
}

test('schedule controls and navigation fit a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/panel#/board/edit');
  await goToStep(page, 2);
  await chooseOption(page, page, 'Rodzaj grafiku', 'Grafik tygodniowy');
  await page.getByLabel('Poniedziałek', { exact: true }).check();
  await page.evaluate(() =>
    globalThis.scrollTo(0, globalThis.document.documentElement.scrollHeight)
  );
  const next = await page.getByRole('button', { name: 'Dalej', exact: true }).boundingBox();
  const menu = await page.getByRole('navigation', { name: 'Menu', exact: true }).boundingBox();
  expect(next.y + next.height).toBeLessThanOrEqual(menu.y);

  await chooseOption(page, page.locator('.slot:visible'), 'Godzina · 24 h', '09');
  for (const selector of ['.slot', '.time-picker', '.pearl-select-trigger']) {
    const boxes = await page.locator(`${selector}:visible`).evaluateAll((nodes) =>
      nodes.map((node) => {
        const rect = node.getBoundingClientRect();
        return { left: rect.left, right: rect.right };
      })
    );
    for (const box of boxes) {
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(320);
    }
  }
  await page.screenshot({ path: '.local-data/e2e/schedule-narrow.png', fullPage: true });
});

test('removing classes and leaving an hour blank still saves selected days', async ({
  page,
  request,
}) => {
  await page.goto('/panel#/board/edit');
  await goToStep(page, 2);
  await chooseOption(page, page, 'Rodzaj grafiku', 'Grafik tygodniowy');
  for (const day of ['Poniedziałek', 'Środa']) await page.getByLabel(day, { exact: true }).check();

  await chooseOption(page, page.locator('.slot:visible'), 'Godzina · 24 h', '09');
  await page.getByRole('button', { name: 'Dodaj zajęcia w tym dniu', exact: true }).click();
  await page.getByRole('button', { name: 'Usuń termin 2', exact: true }).click();
  await expect(page.locator('#creator-step-2 .schedule-page-count')).toHaveText('Dzień 1 z 2');
  await goToStep(page, 6);
  await publishCurrent(page);
  const partial = await (
    await request.get(`/__local/documents/studios/${studios.get(page)}`)
  ).json();
  expect(
    JSON.parse(partial.fields.standingWhenSlots.stringValue).map(({ day, time }) => ({ day, time }))
  ).toEqual([
    { day: 'poniedzialek', time: '09:00' },
    { day: 'sroda', time: '' },
  ]);
  await goToStep(page, 2);
  await page.getByRole('button', { name: 'Następny dzień', exact: true }).click();
  await chooseOption(page, page.locator('.slot:visible'), 'Godzina · 24 h', '12');

  await chooseOption(page, page, 'Rodzaj grafiku', 'Pojedyncze terminy');
  await chooseOption(page, page, 'Rodzaj grafiku', 'Grafik tygodniowy');

  await goToStep(page, 6);
  await publishCurrent(page);
  const record = await (
    await request.get(`/__local/documents/studios/${studios.get(page)}`)
  ).json();
  const slots = JSON.parse(record.fields.standingWhenSlots.stringValue);
  expect(slots.map(({ day, time }) => ({ day, time }))).toEqual([
    { day: 'poniedzialek', time: '09:00' },
    { day: 'sroda', time: '12:00' },
  ]);
});

for (const kind of ['board', 'new']) {
  test(`five selected days retain multiple classes and save: ${kind}`, async ({
    page,
    request,
  }) => {
    await page.goto(`/panel#/${kind === 'board' ? 'board/edit' : 'new'}`);
    await page.getByRole('textbox', { name: 'Tytuł', exact: true }).fill('Five day schedule');
    await goToStep(page, 2);
    await chooseOption(page, page, 'Rodzaj grafiku', 'Grafik tygodniowy');
    for (const day of ['Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek']) {
      await page.getByRole('group', { name: 'Wybierz dni zajęć' }).getByLabel(day).check();
    }
    await page.screenshot({ path: `.local-data/e2e/schedule-${kind}-setup.png`, fullPage: true });

    await expect(page.locator('#creator-step-2 .schedule-page-count')).toHaveText('Dzień 1 z 5');
    await chooseOption(page, page.locator('.slot:visible').first(), 'Godzina · 24 h', '09');
    for (const hour of ['12', '18']) {
      await page
        .getByRole('button', { name: 'Dodaj zajęcia w tym dniu', exact: true })
        .last()
        .click();
      await expect(page.locator('#creator-step-2 .schedule-page-count')).toHaveText('Dzień 1 z 5');
      await chooseOption(page, page.locator('.slot:visible').last(), 'Godzina · 24 h', hour);
    }
    await expect(page.locator('.slot:visible')).toHaveCount(3);
    await page.screenshot({ path: `.local-data/e2e/schedule-${kind}-classes.png`, fullPage: true });
    for (let day = 2; day <= 5; day++) {
      await page.getByRole('button', { name: 'Następny dzień', exact: true }).click();
      await expect(page.locator('#creator-step-2 .schedule-page-count')).toHaveText(
        `Dzień ${day} z 5`
      );
      await chooseOption(page, page.locator('.slot:visible'), 'Godzina · 24 h', '10');
    }
    expect(
      await page.evaluate(
        () => globalThis.document.documentElement.scrollWidth - globalThis.innerWidth
      )
    ).toBeLessThanOrEqual(1);
    await goToStep(page, kind === 'board' ? 6 : 7);
    await publishCurrent(page);
    const path = `/__local/documents/studios/${studios.get(page)}`;
    const record = await (
      await request.get(kind === 'board' ? path : `${path}/announcements`)
    ).json();
    const fields = kind === 'board' ? record.fields : record.documents[0].fields;
    const slots = JSON.parse(
      fields[kind === 'board' ? 'standingWhenSlots' : 'whenSlots'].stringValue
    );
    expect(slots).toHaveLength(7);
    expect(new Set(slots.map((slot) => slot.day)).size).toBe(5);
    expect(slots.filter((slot) => slot.day === 'poniedzialek').map((slot) => slot.time)).toEqual([
      '09:00',
      '12:00',
      '18:00',
    ]);
    await page.reload();
    await goToStep(page, 2);

    await expect(page.locator('#creator-step-2 .schedule-page-count')).toHaveText('Dzień 1 z 5');
    await expect(page.locator('.slot:visible')).toHaveCount(3);
  });
}

test.beforeEach(async ({ page, request }) => {
  await page.route('https://firestore.googleapis.com/**', (route) => route.abort());
  const id = 'creator-' + crypto.randomUUID();
  studios.set(page, id);
  const fields = Object.fromEntries(
    Object.entries({
      ownerUid: id,
      name: 'Test Studio',
      standingText: 'Test description',
      standingTitle: 'Test card',
      ...nextView({ views: 20 }),
      ...nextStandingView({ standingViews: 3 }),
      createdAt: '2026-09-12',
    }).map(([key, value]) => [key, encodeValue(value)])
  );
  expect(
    (await request.post('/__local/documents/studios?documentId=' + id, { data: { fields } })).ok()
  ).toBeTruthy();
  await page.route('**/__local/auth.js', async (route) => {
    const response = await route.fetch();
    const source = (await response.text()).replace(/uid: "[^"]+"/, 'uid: ' + JSON.stringify(id));
    await route.fulfill({ response, body: source });
  });
});

test('loading uses a chart track and hides technical connection messages', async ({
  page,
  browserName,
}) => {
  let release;
  const ready = new Promise((resolve) => {
    release = resolve;
  });
  await page.route('**/js/panel.js*', async (route) => {
    await ready;
    await route.continue();
  });
  await page.goto('/panel', { waitUntil: 'commit' });
  await expect(page.getByRole('status', { name: 'Ładowanie aplikacji' })).toBeVisible();
  await expect(page.locator('.loading-track')).toBeVisible();
  await expect(page.locator('body')).not.toContainText(/Firebase|wczytuję pliki|pytam o logowanie/);
  // WebKit holds the load event for the pending panel.js import, and its screenshots wait
  // for load, so the review screenshot can only be taken in Chromium.
  if (browserName !== 'webkit') await page.screenshot({ path: '.local-data/e2e/loading.png' });
  release();
  await expect(page.locator('.screen-start')).toBeVisible();
  await expect(page.getByRole('status', { name: 'Ładowanie aplikacji' })).toHaveCount(0);
});

test('cards open current charts and actions, and returning to the app refreshes results', async ({
  page,
  request,
}) => {
  const slug = studios.get(page);
  const path = `/__local/documents/studios/${slug}/announcements`;
  const fields = (data) =>
    Object.fromEntries(Object.entries(data).map(([key, value]) => [key, encodeValue(value)]));
  expect(
    (
      await request.post(path + '?documentId=event', {
        data: {
          fields: fields({
            title: 'Current announcement',
            body: 'Test event',
            visibility: 'live',
            expiresAtMillis: 253402300799999,
            goingCount: 2,
            declinedCount: 1,
            ...nextView({ views: 6 }),
          }),
        },
      })
    ).ok()
  ).toBeTruthy();
  for (const [id, status] of [
    ['yes-1', 'yes'],
    ['yes-2', 'yes'],
    ['no-1', 'no'],
  ]) {
    expect(
      (
        await request.post(path + '/event/signups?documentId=' + id, {
          data: { fields: fields({ name: 'Test', status, createdAt: '2026-09-16' }) },
        })
      ).ok()
    ).toBeTruthy();
  }
  await page.goto('/panel');
  await page.getByRole('button', { name: 'Zobacz ogłoszenie', exact: true }).click();
  await expect(page.locator('[data-metrics="event"]')).toContainText('7');
  await expect(page.getByRole('group', { name: 'Zapisy' })).toContainText('2');
  await expect(page.getByRole('button', { name: 'Edytuj', exact: true })).toBeVisible();
  expect(
    (
      await request.patch(path + '/event?updateMask.fieldPaths=views', {
        data: { fields: fields({ views: 12 }) },
      })
    ).ok()
  ).toBeTruthy();
  for (const id of ['yes-3', 'yes-4', 'yes-5']) {
    expect(
      (
        await request.post(path + '/event/signups?documentId=' + id, {
          data: { fields: fields({ name: 'Test', status: 'yes', createdAt: '2026-09-16' }) },
        })
      ).ok()
    ).toBeTruthy();
  }
  await page.evaluate(() => globalThis.dispatchEvent(new Event('focus')));
  await expect(page.locator('[data-metrics="event"] .views-chart-value').nth(3)).toHaveText('12');
  await expect(page.locator('[data-metrics="event"]')).not.toContainText('W tym roku');
  await expect(page.locator('.content-actions')).toHaveCount(0);
  await expect(
    page.getByRole('group', { name: 'Zapisy' }).locator('.views-chart-value').first()
  ).toHaveText('5');
  await page.screenshot({ path: '.local-data/e2e/announcement-stats.png', fullPage: true });
  await page.getByRole('button', { name: 'Edytuj', exact: true }).click();
  await expect(page.locator('#f-title')).toHaveValue('Current announcement');
  await page.goto('/panel#/stats');
  await expect(page.locator('[data-metrics="event"] .views-chart-value').nth(3)).toHaveText('12');
  await expect(page.locator('[data-metrics="standing"] .views-chart-value').nth(4)).toHaveText('4');
  await page.screenshot({ path: '.local-data/e2e/stats.png', fullPage: true });
  await page.getByRole('button', { name: /Wizytówka Test card/ }).click();
  await expect(page.getByRole('heading', { name: 'Wizytówka', exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Zapisy' })).toHaveCount(0);
  await expect(page.locator('.content-actions')).toHaveCount(0);
  await expect(page.getByText('Link dla klientek', { exact: true })).toBeVisible();
  await page.screenshot({ path: '.local-data/e2e/card-stats.png', fullPage: true });
  await page.getByRole('button', { name: 'Edytuj', exact: true }).click();
  await expect(page.locator('#f-standing-title')).toHaveValue('Test card');
});

test('both creators load without script errors and only announcements offer expiry', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/panel#/board/edit');
  await expect(page.getByRole('heading', { name: 'Wizytówka', exact: true })).toBeVisible();
  await expect(page.locator('#f-standing-until')).toHaveCount(0);
  await expect(page.getByText('Wizytówka jest bezterminowa', { exact: false })).toBeVisible();
  await expect(page.getByLabel('Pokazuj także obok ogłoszenia')).toHaveCount(0);
  await expect(page.locator('#f-signups, #f-button, #f-done')).toHaveCount(0);
  await page.goto('/panel#/new');
  await expect(page.getByRole('heading', { name: 'Nowe ogłoszenie' })).toBeVisible();
  await expect(page.locator('#f-until')).toHaveAttribute('type', 'date');
  await expect(page.locator('#f-until')).not.toHaveAttribute('required', '');
  await expect(page.locator('label[for="f-until"]')).toContainText('Ważne do');
  expect(errors).toEqual([]);
});

test('the shared schedule editor preserves a weekly class on save and reopen', async ({ page }) => {
  await page.goto('/panel#/board/edit');
  await expect(page.locator('#f-standing-title')).toBeVisible();
  await page.locator('#f-standing-title').fill('Weekly card');
  await expect(page.locator('.creator-progress button')).toHaveCount(6);
  await goToStep(page, 2);
  await page.getByRole('button', { name: 'Grafik tygodniowy', exact: true }).click();
  // The same controls are used in both creator screens.
  await page.getByRole('group', { name: 'Wybierz dni zajęć' }).getByLabel('Poniedziałek').check();
  await expect(page.locator('.slots .slot')).toHaveCount(1);

  await page.locator('#f-slot-title-0').fill('Test class');
  await page.locator('#f-time-0').selectOption('10');
  await page.locator('#f-time-0-minute').selectOption('30');
  await goToStep(page, 4);
  await expect(page.getByRole('img', { name: 'Podgląd plakatu na żywo' })).toBeVisible();
  await goToStep(page, 6);
  await publishCurrent(page);
  await page.reload();
  await expect(page.locator('#f-standing-title')).toHaveValue('Weekly card');
  await expect(page.locator('#f-slot-title-0')).toHaveValue('Test class');
  await expect(page.locator('#f-time-0')).toHaveValue('10');
  await expect(page.locator('#f-time-0-minute')).toHaveValue('30');
  await goToStep(page, 5);
  await expect(page.locator('#creator-step-5 .preview canvas')).toBeVisible();
});

test('announcement steps preserve all fields, show one page and save the complete record', async ({
  page,
  request,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/panel#/new');
  await page.locator('#f-title').fill('Stepped announcement');
  await page.locator('#f-body').fill('Description retained across all seven steps');
  await goToStep(page, 2);
  await page.getByRole('button', { name: 'Grafik tygodniowy', exact: true }).click();
  await page.getByRole('group', { name: 'Wybierz dni zajęć' }).getByLabel('Poniedziałek').check();
  await page.getByRole('group', { name: 'Wybierz dni zajęć' }).getByLabel('Środa').check();

  await page.locator('#f-slot-title-0').fill('First class');
  await page.locator('#f-time-0').selectOption('10');
  await page.getByRole('button', { name: 'Następny dzień', exact: true }).click();
  await expect(page.locator('#f-slot-title-0')).toBeHidden();
  await page.locator('#f-slot-title-1').fill('Second class');
  await page.locator('#f-time-1').selectOption('12');
  await goToStep(page, 3);
  await page.locator('#price-amount-0').fill('85');
  await fillDate(page.locator('#f-until'), '2099-12-31');
  await goToStep(page, 4);
  await page.getByText('Edytuj ankietę', { exact: true }).click();
  await page.locator('#f-button').fill('Zapisuję się');
  await page.locator('#f-done').fill('Dziękuję');
  await goToStep(page, 5);
  const livePreview = page.getByRole('img', { name: 'Podgląd plakatu na żywo' });
  for (const tab of ['Tło', 'Tapeta', 'Nagłówki', 'Treść', 'Cena']) {
    await page.getByRole('tab', { name: tab, exact: true }).click();
    await expect(livePreview).toBeVisible();
  }
  await page.getByRole('tab', { name: 'Tapeta', exact: true }).click();
  await page.getByLabel('Własny kolor tła', { exact: true }).fill('#e0f0ff');
  await expect
    .poll(() =>
      livePreview.evaluate((canvas) => [...canvas.getContext('2d').getImageData(0, 0, 1, 1).data])
    )
    .toEqual([224, 240, 255, 255]);
  const beforeTextColour = await livePreview.evaluate((canvas) => canvas.toDataURL());
  await page.getByRole('tab', { name: 'Treść', exact: true }).click();
  await page.getByLabel('Własny kolor tekstu', { exact: true }).fill('#123456');
  await expect
    .poll(() => livePreview.evaluate((canvas) => canvas.toDataURL()))
    .not.toBe(beforeTextColour);
  await goToStep(page, 6);
  await expect(page.locator('#creator-step-6 .preview canvas')).toBeVisible();
  await expect
    .poll(() => page.locator('#creator-step-6 .preview canvas').evaluate((canvas) => canvas.width))
    .toBeGreaterThan(0);
  await goToStep(page, 1);
  await expect(page.locator('#f-title')).toHaveValue('Stepped announcement');
  await expect(page.locator('#f-body')).toHaveValue('Description retained across all seven steps');
  for (let step = 1; step <= 7; step++) {
    await goToStep(page, step);
    await expect(page.locator('.creator-step:visible')).toHaveCount(1);
    await expect(page.locator('.creator-step-count')).toHaveText(`Krok ${step} z 7`);
    const overflow = await page.evaluate(() => ({
      horizontal: globalThis.document.documentElement.scrollWidth - globalThis.innerWidth,
      vertical: globalThis.document.documentElement.scrollHeight - globalThis.innerHeight,
    }));
    expect(overflow.horizontal).toBeLessThanOrEqual(1);
    if ([2, 5].includes(step)) {
      await expect(page.locator('.creator-step:visible')).toHaveCSS('overflow-y', 'visible');
      await expect(page.locator('.creator-wizard')).toHaveClass(/creator-flow/);
    }
    await page.screenshot({ path: `.local-data/e2e/creator-step-${step}.png` });
  }
  await publishCurrent(page);
  const data = await (
    await request.get(`/__local/documents/studios/${studios.get(page)}/announcements`)
  ).json();
  expect(data.documents).toHaveLength(1);
  const fields = data.documents[0].fields;
  expect(fields.title.stringValue).toBe('Stepped announcement');
  expect(fields.price.stringValue).toBe('85');
  expect(fields.signupsUntil.stringValue).toBe('2099-12-31');
  expect(fields.buttonText.stringValue).toBe('Zapisuję się');
  expect(fields.doneText.stringValue).toBe('Dziękuję');
  expect(fields.backgroundColour.stringValue).toBe('#e0f0ff');
  expect(fields.inkColour.stringValue).toBe('#123456');
  expect(JSON.parse(fields.whenSlots.stringValue)).toHaveLength(2);
  expect(errors).toEqual([]);
});

test('validation reveals an invalid supplied expiry without requiring optional fields', async ({
  page,
  request,
}) => {
  await page.goto('/panel#/new');
  await goToStep(page, 3);
  const until = page.locator('#f-until');
  // The expiry check is the browser's own min validation, which needs a real date input.
  test.skip(
    (await until.evaluate((node) => node.type)) !== 'date',
    'This browser build has no date input, so it cannot validate the expiry.'
  );
  await until.fill('2000-01-01');
  await expect.poll(() => until.evaluate((node) => node.validity.rangeUnderflow)).toBe(true);
  await page.getByRole('button', { name: 'Dalej', exact: true }).click();
  // A rejected step never starts the step autosave, which is set synchronously on success.
  await expect(page.locator('.creator-autosave')).not.toHaveText(/Zapisuję szkic|Szkic zapisany/);
  await expect(page.locator('.creator-step-count')).toHaveText('Krok 3 z 7');
  await expect(page.locator('#creator-step-3')).toBeVisible();
  const result = await (
    await request.get(`/__local/documents/studios/${studios.get(page)}/announcements`)
  ).json();
  expect(result.documents || []).toHaveLength(0);
});

for (const mode of ['new', 'live', 'draft', 'off', 'reuse']) {
  test(`publication updates the current announcement without duplicates: ${mode}`, async ({
    page,
    request,
  }) => {
    const slug = studios.get(page);
    const path = `/__local/documents/studios/${slug}/announcements`;
    if (mode !== 'new') {
      const fields = Object.fromEntries(
        Object.entries({
          title: 'Previous title',
          whenText: 'Monday 10:00',
          visibility: mode === 'reuse' ? 'off' : mode,
          expiresAtMillis: 253402300799999,
          createdAt: '2026-09-12',
        }).map(([key, value]) => [key, encodeValue(value)])
      );
      expect(
        (await request.post(path + '?documentId=event', { data: { fields } })).ok()
      ).toBeTruthy();
    }
    await page.goto(
      mode === 'new'
        ? '/panel#/new'
        : mode === 'reuse'
          ? '/panel#/new?from=event'
          : '/panel#/edit/event'
    );
    if (mode === 'reuse') {
      await expect(page.locator('#f-until')).toHaveValue('');
    }
    await expect(
      page.locator('.content-actions').getByRole('button', { includeHidden: true })
    ).toHaveText(['Zapisz', 'Wyślij na WhatsApp', 'Pobierz']);
    await page.locator('#f-title').fill('Published title');
    await page.locator('#f-body').fill('Published description');
    if (mode === 'new') {
      await goToStep(page, 2);
      await page.getByRole('button', { name: 'Grafik tygodniowy', exact: true }).click();
      await page
        .getByRole('group', { name: 'Wybierz dni zajęć' })
        .getByLabel('Poniedziałek')
        .check();

      await page.locator('#f-time-0').selectOption('10');
    }
    await goToStep(page, 7);
    await publishCurrent(page);
    await expect(page.getByRole('dialog', { name: 'WhatsApp', exact: true })).toHaveCount(0);
    const result = await (await request.get(path)).json();
    const published = result.documents.filter(
      (entry) => entry.fields.visibility.stringValue === 'live'
    );
    expect(published).toHaveLength(1);
    expect(published[0].fields.title.stringValue).toBe('Published title');
    expect(published[0].fields.body.stringValue).toBe('Published description');
    if (mode === 'reuse') expect(published[0].name).not.toMatch(/\/event$/);
    // A second save in the same form must update, not create another copy.
    await goToStep(page, 1);
    await page.locator('#f-body').fill('Second edit');
    await goToStep(page, 7);
    await publishCurrent(page);
    await expect
      .poll(async () => {
        const data = await (await request.get(path)).json();
        return data.documents.find((entry) => entry.name === published[0].name)?.fields.body
          .stringValue;
      })
      .toBe('Second edit');
    const afterSecondSave = await (await request.get(path)).json();
    expect(afterSecondSave.documents).toHaveLength(mode === 'reuse' ? 2 : 1);
    if (mode === 'reuse') {
      const original = afterSecondSave.documents.find((entry) => entry.name.endsWith('/event'));
      expect(original.fields.title.stringValue).toBe('Previous title');
    }
    await page.goto('/' + slug);
    await expect(page.getByRole('img', { name: /Published title/ }).first()).toBeVisible();
  });
}

test('new and visiting-card forms share actions and keep optional signup text collapsed', async ({
  page,
}) => {
  for (const route of ['/panel#/new', '/panel#/board/edit']) {
    await page.goto(route);
    const actions = page.locator('.content-actions');
    await expect(actions.getByRole('button', { includeHidden: true })).toHaveText([
      'Zapisz',
      'Wyślij na WhatsApp',
      'Pobierz',
    ]);
    await expect(actions.locator('.action-description')).toHaveText([
      'Zapisz zmiany na stronie.',
      'Zapisz na stronie i przygotuj wiadomość.',
      'Pobierz obrazek na telefon.',
    ]);
    if (route.endsWith('new')) {
      await goToStep(page, 4);
      await expect(page.locator('#f-button')).not.toBeVisible();
      await page.getByText('Edytuj ankietę', { exact: true }).click();
      await expect(page.locator('#f-button')).toBeVisible();
    } else {
      await expect(page.locator('input[type=date], #f-signups, .signup-options')).toHaveCount(0);
    }
  }
});

test('download does not save, and publish saves before opening WhatsApp preparation', async ({
  page,
  request,
}) => {
  const slug = studios.get(page);
  await page.goto('/panel#/board/edit');
  await page.locator('#f-standing-title').fill('Unsaved download');
  await goToStep(page, 6);
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Pobierz', exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.png$/);
  const before = await (await request.get('/__local/documents/studios/' + slug)).json();
  expect(before.fields.standingTitle.stringValue).toBe('Test card');
  await page.getByRole('button', { name: 'Wyślij na WhatsApp', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'WhatsApp', exact: true })).toBeVisible();
  const after = await (await request.get('/__local/documents/studios/' + slug)).json();
  expect(after.fields.standingTitle.stringValue).toBe('Unsaved download');
  expect(after.fields.standingOnBoard.booleanValue).toBe(true);
  await page.getByRole('button', { name: 'Zamknij', exact: true }).click();
  await page.goto('/' + slug);
  await expect(page.locator('#visiting-card')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Idę', exact: true })).toHaveCount(0);
});

test('visibility changes require confirmation and never promote drafts into the home slot', async ({
  page,
  request,
}) => {
  const slug = studios.get(page);
  const path = `/__local/documents/studios/${slug}/announcements`;
  for (const [id, visibility, title] of [
    ['event', 'live', 'Current event'],
    ['draft', 'draft', 'Queued draft'],
  ]) {
    const fields = Object.fromEntries(
      Object.entries({
        title,
        visibility,
        expiresAtMillis: 253402300799999,
        createdAt: '2026-09-12',
      }).map(([key, value]) => [key, encodeValue(value)])
    );
    expect(
      (await request.post(`${path}?documentId=${id}`, { data: { fields } })).ok()
    ).toBeTruthy();
  }
  await page.goto('/panel');
  const card = page.getByRole('switch', { name: 'Wizytówka na tablicy' });
  await card.click();
  const cardDialog = page.getByRole('dialog', { name: 'Ukryć wizytówkę obok ogłoszenia?' });
  await expect(cardDialog).toContainText('wizytówka pojawi się automatycznie');
  await cardDialog.getByRole('button', { name: 'Anuluj', exact: true }).click();
  await expect(card).toBeChecked();
  await card.click();
  await cardDialog.getByRole('button', { name: 'Ukryj obok ogłoszenia', exact: true }).click();
  await expect(card).not.toBeChecked();
  const toggle = page.getByRole('switch', { name: 'Ogłoszenie na tablicy' });
  await toggle.click();
  const dialog = page.getByRole('dialog', { name: 'Zdjąć ogłoszenie z tablicy?' });
  await expect(dialog).toContainText('żaden szkic');
  expect((await (await request.get(path + '/event')).json()).fields.visibility.stringValue).toBe(
    'live'
  );
  await dialog.getByRole('button', { name: 'Anuluj', exact: true }).click();
  await expect(toggle).toBeChecked();
  await toggle.click();
  await dialog.getByRole('button', { name: 'Zdejmij ogłoszenie', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Brak ogłoszenia', exact: true })).toBeVisible();
  await expect(page.locator('.screen-start')).not.toContainText('Queued draft');
  await expect(card).toBeChecked();
  await expect(card).toBeDisabled();
  await expect(page.locator('.screen-start')).toContainText(
    'Wizytówka jest widoczna automatycznie'
  );
  expect((await (await request.get(path + '/draft')).json()).fields.visibility.stringValue).toBe(
    'draft'
  );
  expect(
    (await (await request.get(`/__local/documents/studios/${slug}`)).json()).fields.standingOnBoard
      .booleanValue
  ).toBe(false);
  await page.getByRole('button', { name: '+ Dodaj nowe ogłoszenie', exact: true }).click();
  await expect(page.locator('#f-title')).toHaveValue('');
  await page.goto('/' + slug);
  await expect(page.locator('#visiting-card')).toBeVisible();
  await expect(page.locator('#event, #draft')).toHaveCount(0);
});

for (const kind of ['board', 'new']) {
  test(`preset and custom class durations survive save and reopen: ${kind}`, async ({ page }) => {
    test.setTimeout(60000);
    await page.goto(`/panel#/${kind === 'board' ? 'board/edit' : 'new'}`);
    await goToStep(page, 2);
    await page.getByRole('button', { name: 'Terminy', exact: true }).click();
    const duration = page.getByLabel('Czas zajęć', { exact: true }).first();
    await duration.selectOption('55');
    await expect(duration).toHaveValue('55');
    await duration.selectOption('custom');
    await page.getByLabel('Własny czas (min)', { exact: true }).first().fill('50');
    await goToStep(page, kind === 'board' ? 6 : 7);
    await publishCurrent(page);
    await page.reload();
    await goToStep(page, 2);
    await expect(page.getByLabel('Czas zajęć', { exact: true }).first()).toHaveValue('custom');
    await expect(page.getByLabel('Własny czas (min)', { exact: true }).first()).toHaveValue('50');
  });
}

for (const kind of ['board', 'new']) {
  test(`calendar exposes shared personalisation and keeps colours after save: ${kind}`, async ({
    page,
  }) => {
    test.setTimeout(60000);
    await page.goto(`/panel#/${kind === 'board' ? 'board/edit' : 'new'}`);
    await page.getByRole('textbox', { name: 'Tytuł', exact: true }).fill('Personalised schedule');
    await goToStep(page, 2);
    await page.getByRole('button', { name: 'Grafik tygodniowy', exact: true }).click();
    await page.getByRole('checkbox', { name: 'Poniedziałek', exact: true }).check();
    await page.getByLabel('Godzina · 24 h', { exact: true }).first().selectOption('09');
    await chooseOption(page, page, 'Szablon tygodnia', 'Osobny grafik · kolorowa tabela');
    await goToStep(page, kind === 'board' ? 4 : 5);
    await page.getByRole('tab', { name: 'Nagłówki', exact: true }).click();
    await page.getByLabel('Kolor nagłówków', { exact: true }).fill('#ab1256');
    await page.getByRole('tab', { name: 'Treść', exact: true }).click();
    await page.getByLabel('Własny kolor tekstu', { exact: true }).fill('#1234ab');
    await page.getByRole('tab', { name: 'Cena', exact: true }).click();
    await page.getByLabel('Własny kolor ceny', { exact: true }).fill('#7812ab');
    await goToStep(page, kind === 'board' ? 6 : 7);
    await publishCurrent(page);
    await page.reload();
    await goToStep(page, kind === 'board' ? 4 : 5);
    await page.getByRole('tab', { name: 'Nagłówki', exact: true }).click();
    await expect(page.getByLabel('Kolor nagłówków', { exact: true })).toHaveValue(/^#ab1256$/i);
    await page.getByRole('tab', { name: 'Treść', exact: true }).click();
    await expect(page.getByLabel('Własny kolor tekstu', { exact: true })).toHaveValue(/^#1234ab$/i);
    if (kind === 'new') {
      const slug = page.url().split('#/edit/')[1];
      await page.goto('/panel#/ann/' + slug);
      await page.getByRole('button', { name: 'Opublikuj na WhatsApp', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'WhatsApp', exact: true });
      await expect(dialog.getByAltText('Plakat do wysłania')).toBeVisible();
      await expect(dialog.getByLabel('Tekst wiadomości')).toHaveValue(
        new URL('/' + studios.get(page), page.url()).href
      );
    }
    await page.goto('/' + studios.get(page));
    const poster = page.locator('.rendered-timetable canvas').first();
    await expect(poster).toBeVisible();
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await expect
        .poll(() =>
          poster.evaluate((canvas) => {
            const card = canvas.parentElement;
            return (
              canvas.getBoundingClientRect().width <= card.clientWidth + 1 &&
              card.scrollWidth <= card.clientWidth + 1 &&
              globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth
            );
          })
        )
        .toBeTruthy();
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `.local-data/e2e/calendar-public-${kind}.png`, fullPage: true });
  });
}

for (const kind of ['board', 'new']) {
  test(`structured pricing persists description, entry and multiple passes: ${kind}`, async ({
    page,
  }) => {
    test.setTimeout(60000);
    await page.goto(`/panel#/${kind === 'board' ? 'board/edit' : 'new'}`);
    await goToStep(page, 3);
    await page.getByLabel('Opis ceny', { exact: true }).fill('Price details');
    await page.getByLabel('Jedno wejście', { exact: true }).fill('80,50');
    await page.getByLabel('Liczba wejść', { exact: true }).first().fill('4');
    await page.getByLabel('Cena karnetu', { exact: true }).first().fill('330');
    await page.getByRole('button', { name: 'Dodaj karnet', exact: true }).click();
    await page.getByLabel('Liczba wejść', { exact: true }).nth(1).fill('8');
    await page.getByLabel('Cena karnetu', { exact: true }).nth(1).fill('600');
    await goToStep(page, kind === 'board' ? 4 : 5);
    await page.getByRole('tab', { name: 'Cena', exact: true }).click();
    await page.getByLabel('Własny kolor ceny', { exact: true }).fill('#a12345');
    await goToStep(page, kind === 'board' ? 6 : 7);
    await publishCurrent(page);
    await page.reload();
    await goToStep(page, 3);
    await expect(page.getByLabel('Opis ceny', { exact: true })).toHaveValue('Price details');
    await expect(page.getByLabel('Jedno wejście', { exact: true })).toHaveValue('80.50');
    await expect(page.getByLabel('Liczba wejść', { exact: true }).nth(1)).toHaveValue('8');
    await expect(page.getByLabel('Cena karnetu', { exact: true }).nth(1)).toHaveValue('600');
    await page.goto('/' + studios.get(page));
    await expect(page.getByRole('img', { name: /Price details/ })).toHaveAttribute(
      'aria-label',
      /Jedno wejście — 80.50 zł.*Karnet 4 wejść — 330 zł.*Karnet 8 wejść — 600 zł/s
    );
    await page.screenshot({
      path: `.local-data/e2e/structured-pricing-${kind}.png`,
      fullPage: true,
    });
  });
}

test('large seven-day timetable and prices fit the public mobile card', async ({
  page,
  request,
}) => {
  const slug = studios.get(page);
  const slots = [
    'poniedzialek',
    'wtorek',
    'sroda',
    'czwartek',
    'piatek',
    'sobota',
    'niedziela',
  ].flatMap((day, index) => [
    { day, time: '09:00', title: index % 2 ? 'Pilates' : 'Reformer', minutes: '55', weekly: true },
    { day, time: '18:00', title: 'Joga', minutes: '55', weekly: true },
  ]);
  const fields = Object.fromEntries(
    Object.entries({
      title: 'Weekly schedule',
      body: '',
      priceItems: JSON.stringify([
        { label: 'Jedno wejście', amount: '80' },
        { label: 'Karnet 4 wejść', amount: '330' },
      ]),
      whenText: '',
      whenSlots: JSON.stringify(slots),
      scheduleStyle: 'calendar',
      backgroundColour: '#FFFFFF',
      visibility: 'live',
      expiresAtMillis: 253402300799999,
      createdAt: '2026-09-21',
      signupsEnabled: false,
    }).map(([key, value]) => [key, encodeValue(value)])
  );
  expect(
    (
      await request.post(
        '/__local/documents/studios/' + slug + '/announcements?documentId=schedule',
        { data: { fields } }
      )
    ).ok()
  ).toBeTruthy();
  for (const [collection, id, data] of [
    ['public', 'board', { name: encodeValue('Test Studio'), standingText: encodeValue('') }],
    ['publicAnnouncements', 'schedule', fields],
    ['publicIndex', 'schedule', { visibility: encodeValue('live') }],
  ]) {
    expect(
      (
        await request.post(
          '/__local/documents/studios/' + slug + '/' + collection + '?documentId=' + id,
          { data: { fields: data } }
        )
      ).ok()
    ).toBeTruthy();
  }
  await page.goto('/' + slug);
  const canvas = page.locator('.rendered-timetable canvas').first();
  await expect(canvas).toBeVisible({ timeout: 15000 });
  expect(
    await canvas.evaluate(
      (node) =>
        node.clientWidth <= node.parentElement.clientWidth &&
        node.parentElement.scrollWidth <= node.parentElement.clientWidth
    )
  ).toBeTruthy();
  await canvas.screenshot({ path: '.local-data/e2e/seven-day-table-prices.png' });
});
