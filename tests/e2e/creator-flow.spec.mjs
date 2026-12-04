import { test, expect } from '@playwright/test';
import { encodeValue } from '../../public/js/rest.js';
import { readFile } from 'node:fs/promises';
import { LAYOUTS } from '../../public/js/poster.js';

for (const kind of ['board', 'new']) {
  test(`all backgrounds and weekly presentation modes render: ${kind}`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`/panel#/${kind === 'board' ? 'board/edit' : 'new'}`);
    await page.getByRole('textbox', { name: 'Tytuł', exact: true }).fill('All layouts');
    await step(page, kind === 'board' ? 4 : 5);
    const canvas = page.getByRole('img', { name: 'Podgląd plakatu na żywo' });
    for (const [index, key] of Object.keys(LAYOUTS).entries()) {
      if (index && index % 6 === 0)
        await page.getByRole('button', { name: 'Następne tła' }).click();
      const thumb = page.locator(`.thumb.${key}`);
      await thumb.click();
      await expect(thumb).toHaveClass(/\bon\b/);
      await expect
        .poll(() => canvas.evaluate((node) => node.toDataURL().length))
        .toBeGreaterThan(5000);
    }
    await step(page, 2);
    await page.getByRole('button', { name: 'Grafik tygodniowy', exact: true }).click();
    await page.getByLabel('Poniedziałek', { exact: true }).check();
    await page.locator('#f-slot-title-0').fill('Monday class');
    await page.locator('#f-time-0').selectOption('10');
    for (const [label, width] of [
      ['Lista dni', 1080],
      ['Tabela na plakacie', 1800],
      ['Osobny grafik · kolorowa tabela', 1800],
    ]) {
      await page.getByRole('combobox', { name: 'Szablon tygodnia', exact: true }).click();
      await page.getByRole('option', { name: label }).click();
      await step(page, kind === 'board' ? 5 : 6);
      await expect
        .poll(() => page.locator('.creator-step:visible canvas').evaluate((node) => node.width))
        .toBe(width);
      await step(page, 2);
    }
    await page.getByRole('button', { name: 'Terminy', exact: true }).click();
    await step(page, kind === 'board' ? 4 : 5);
    await expect(page.getByRole('tab', { name: 'Tło', exact: true })).toBeVisible();
    expect(errors).toEqual([]);
  });
}

const studios = new WeakMap();
for (const kind of ['board', 'new']) {
  test(`emoji text and named hyperlink fit the mobile preview: ${kind}`, async ({ page }) => {
    await page.addInitScript(() => {
      const original = globalThis.CanvasRenderingContext2D.prototype.fillText;
      globalThis.posterLines = [];
      globalThis.CanvasRenderingContext2D.prototype.fillText = function (value, x, y, ...args) {
        globalThis.posterLines.push({
          value,
          x,
          width: this.canvas.width,
          textWidth: this.measureText(value).width,
          align: this.textAlign,
        });
        return original.call(this, value, x, y, ...args);
      };
    });
    await page.goto(`/panel#/${kind === 'board' ? 'board/edit' : 'new'}`);
    await page.getByRole('textbox', { name: 'Tytuł', exact: true }).fill('New location! 🏙️🥳');
    await page
      .getByRole('textbox', { name: 'Opis (opcjonalnie)', exact: true })
      .fill('New address, same team 🧘\nSee you in October 🌸');
    await page.getByText('Link na plakacie', { exact: true }).click();
    await page.getByLabel('Adres linku (opcjonalnie)').fill('https://example.test/map');
    await page.getByLabel('Tekst linku (opcjonalnie)').fill('Lokalizacja');
    await step(page, kind === 'board' ? 4 : 5);
    await page.locator('.thumb.night').click();
    const preview = page.locator('.creator-look-preview');
    await expect
      .poll(() =>
        preview
          .locator('canvas')
          .evaluate((node) => node.getContext('2d').getImageData(5, 5, 1, 1).data[0])
      )
      .toBeLessThan(80);
    const link = preview.getByRole('link', { name: 'Lokalizacja' });
    await expect(link).toHaveClass(/poster-link/);
    await expect(link).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(link).toHaveCSS('box-shadow', 'none');
    await expect(link).toHaveAttribute('href', 'https://example.test/map');
    await expect
      .poll(() =>
        page.evaluate(
          () => globalThis.posterLines.filter((line) => line.value.includes('🧘')).length
        )
      )
      .toBeGreaterThan(0);
    expect(
      await page.evaluate(() =>
        globalThis.posterLines
          .filter((line) => /🧘|🌸/u.test(line.value))
          .every((line) => line.x === 100 && line.align === 'left')
      )
    ).toBeTruthy();
    await page.getByRole('tab', { name: 'Treść', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Do prawej', exact: true })).toHaveCount(0);
    await page.evaluate(() => {
      globalThis.posterLines = [];
    });
    await page
      .getByRole('group', { name: 'Wyrównanie opisu' })
      .getByRole('button', { name: 'Środek', exact: true })
      .click();
    await expect
      .poll(() =>
        page.evaluate(() => {
          const lines = globalThis.posterLines.filter((line) => /🧘|🌸/u.test(line.value));
          return (
            lines.length >= 2 &&
            lines.every(
              (line) =>
                Math.abs(line.x + line.textWidth / 2 - line.width / 2) < 0.1 &&
                line.align === 'left'
            )
          );
        })
      )
      .toBeTruthy();
    await preview.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `.local-data/e2e/emoji-link-${kind}.png` });
    await page
      .context()
      .route('https://example.test/map', (route) => route.fulfill({ body: 'Map destination' }));
    const opened = page.waitForEvent('popup');
    await link.click();
    const destination = await opened;
    await expect(destination).toHaveURL('https://example.test/map');
    await destination.close();
    expect(
      await page.evaluate(
        () => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth
      )
    ).toBeTruthy();
  });
}
test.beforeEach(async ({ page, request }) => {
  await page.route('https://firestore.googleapis.com/**', (route) => route.abort());
  const id = 'flow-' + crypto.randomUUID();
  studios.set(page, id);
  const fields = Object.fromEntries(
    Object.entries({
      ownerUid: id,
      name: 'Test Studio',
      standingTitle: 'Published card',
      standingText: 'Published description',
      createdAt: '2026-09-21',
    }).map(([key, value]) => [key, encodeValue(value)])
  );
  await request.post('/__local/documents/studios?documentId=' + id, { data: { fields } });
  await page.route('**/__local/auth.js', async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: (await response.text()).replace(/uid: "[^"]+"/, 'uid: ' + JSON.stringify(id)),
    });
  });
});

test('weekly scheduling keeps its day picker visible while entering classes', async ({ page }) => {
  await page.goto('/panel#/new');
  await page
    .getByRole('navigation', { name: 'Kroki kreatora' })
    .getByRole('button', { name: /^2\./ })
    .click();
  await page.getByRole('button', { name: 'Grafik tygodniowy', exact: true }).click();
  await expect(page.getByRole('group', { name: 'Wybierz dni zajęć' })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Grafik tygodniowy', exact: true })
  ).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('checkbox', { name: 'Poniedziałek', exact: true }).check();
  await expect(page.locator('.slot:visible')).toHaveCount(1);
  await expect(page.getByRole('group', { name: 'Wybierz dni zajęć' })).toBeVisible();
});

async function step(page, number) {
  await page
    .getByRole('navigation', { name: 'Kroki kreatora' })
    .getByRole('button', { name: new RegExp(`^${number}\\.`) })
    .click();
  await expect(page.locator('.creator-step-count')).toHaveText(new RegExp(`Krok ${number} z`));
}

for (const kind of ['board', 'new']) {
  test(`private step drafts, schedule switching, labelled prices and publication: ${kind}`, async ({
    page,
    request,
  }) => {
    const slug = studios.get(page);
    await page.goto(`/panel#/${kind === 'board' ? 'board/edit' : 'new'}`);
    await page.getByRole('textbox', { name: 'Tytuł', exact: true }).fill('Private title');
    await step(page, 2);
    let owner = await (await request.get(`/__local/documents/studios/${slug}`)).json();
    expect(owner.fields.standingTitle.stringValue).toBe('Published card');
    const draftPath = `/__local/documents/studios/${slug}/drafts/${kind === 'board' ? 'card' : 'announcement-new'}`;
    const draft = await (await request.get(draftPath)).json();
    expect(JSON.parse(draft.fields.content.stringValue).title).toBe('Private title');
    await page.locator('#f-slot-title-0').fill('One-off class');
    await page.getByRole('button', { name: 'Grafik tygodniowy', exact: true }).click();
    for (const day of ['Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek']) {
      await page.getByRole('checkbox', { name: day, exact: true }).check();
    }
    await page.locator('#f-slot-title-0').fill('Weekly class');
    await page.getByRole('button', { name: 'Dodaj zajęcia w tym dniu' }).click();
    await expect(page.locator('#creator-step-2 .schedule-page-count')).toHaveText('Dzień 1 z 5');
    await page.locator('#f-slot-title-1').fill('Second class');
    await page.getByRole('button', { name: 'Terminy', exact: true }).click();
    await expect(page.locator('#f-slot-title-0')).toHaveValue('One-off class');
    await step(page, 3);
    await page.locator('#price-amount-0').fill('80');
    await page.locator('#price-entries-0').fill('4');
    await page.locator('#price-amount-1').fill('330');
    await step(page, 4);
    await page.reload();
    await expect(page.locator('.creator-step-count')).toHaveText(new RegExp('Krok 4 z'));
    await step(page, 3);
    await expect(page.locator('#price-entries-0')).toHaveValue('4');
    await expect(page.locator('#price-amount-1')).toHaveValue('330');
    await page.screenshot({ path: `.local-data/e2e/pricing-${kind}.png`, fullPage: true });
    await step(page, 2);
    await expect(page.locator('#f-slot-title-0')).toHaveValue('One-off class');
    await page.getByRole('button', { name: 'Grafik tygodniowy', exact: true }).click();
    await expect(page.locator('#f-slot-title-0')).toHaveValue('Weekly class');
    await expect(page.locator('#f-slot-title-1')).toHaveValue('Second class');
    await page.setViewportSize({ width: 320, height: 740 });
    expect(
      await page.evaluate(
        () => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth
      )
    ).toBeTruthy();
    await page.screenshot({ path: `.local-data/e2e/schedule-flow-${kind}.png`, fullPage: true });
    await step(page, kind === 'board' ? 6 : 7);
    await page.getByRole('button', { name: 'Wyślij na WhatsApp', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'WhatsApp', exact: true })).toBeVisible();
    owner = await (await request.get(`/__local/documents/studios/${slug}`)).json();
    const record =
      kind === 'board'
        ? owner
        : (await (await request.get(`/__local/documents/studios/${slug}/announcements`)).json())
            .documents[0];
    const prefix = kind === 'board' ? 'standing' : '';
    const field = (key) =>
      record.fields[prefix ? prefix + key[0].toUpperCase() + key.slice(1) : key].stringValue;
    expect(field('title')).toBe('Private title');
    expect(JSON.parse(field('priceItems'))).toEqual([
      { kind: 'single', label: 'Jedno wejście', amount: '80' },
      { kind: 'pass', entries: '4', label: 'Karnet 4 wejść', amount: '330' },
    ]);
    expect(JSON.parse(field('whenSlots')).every((slot) => slot.weekly)).toBeTruthy();
    expect((await request.get(draftPath)).status()).toBe(404);
    await page.goto('/' + slug);
    await expect(page.getByRole('img', { name: /Private title/ })).toHaveAttribute(
      'aria-label',
      /Karnet 4 wejść — 330 zł/
    );
    await page.screenshot({ path: `.local-data/e2e/pricing-public-${kind}.png`, fullPage: true });
  });
}

test('card entry offers blank creation and editing without changing the public card', async ({
  page,
  request,
}) => {
  await page.goto('/panel#/board');
  await expect(page.getByRole('img', { name: 'Aktualna wizytówka' })).toBeVisible();
  await expect(page.locator('.card-choice')).toHaveCount(2);
  await page.screenshot({ path: '.local-data/e2e/card-single-draft.png', fullPage: true });
  await expect(page.getByRole('button', { name: 'Zobacz wizytówkę' })).toHaveCount(0);
  await page.getByRole('button', { name: /Utwórz nową/ }).click();
  await expect(page.getByRole('textbox', { name: 'Tytuł', exact: true })).toHaveValue('');
  await page.getByRole('textbox', { name: 'Tytuł', exact: true }).fill('New draft');
  await step(page, 2);
  await page.goto('/panel#/board');
  await expect(page.getByRole('img', { name: 'Aktualna wizytówka' })).toHaveAttribute(
    'aria-description',
    'New draft'
  );
  await expect(page.getByText(/Szkic — widoczny tylko dla Ciebie/)).toBeVisible();
  await page.getByRole('button', { name: /^Edytuj/ }).click();
  await expect(page.locator('.creator-step-count')).toHaveText('Krok 2 z 6');
  await step(page, 1);
  await expect(page.getByRole('textbox', { name: 'Tytuł', exact: true })).toHaveValue('New draft');
  const owner = await (await request.get(`/__local/documents/studios/${studios.get(page)}`)).json();
  expect(owner.fields.standingTitle.stringValue).toBe('Published card');
  await page.goto('/panel#/board');
  await page.getByRole('button', { name: /Utwórz nową/ }).click();
  let dialog = page.getByRole('dialog', { name: 'Zacząć od czystego formularza?' });
  await dialog.getByRole('button', { name: 'Wróć do szkicu' }).click();
  await step(page, 1);
  await expect(page.getByRole('textbox', { name: 'Tytuł', exact: true })).toHaveValue('New draft');
  await page.goto('/panel#/board');
  await page.getByRole('button', { name: /Utwórz nową/ }).click();
  dialog = page.getByRole('dialog', { name: 'Zacząć od czystego formularza?' });
  await dialog.getByRole('button', { name: 'Utwórz nową', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Tytuł', exact: true })).toHaveValue('');
});

test('legacy card drafts become one draft with the most recent content', async ({
  page,
  request,
}) => {
  const slug = studios.get(page);
  for (const [key, title] of [
    ['card-edit', 'Older content'],
    ['card-new', 'Latest content'],
  ]) {
    await request.post(`/__local/documents/studios/${slug}/drafts?documentId=${key}`, {
      data: { fields: { content: encodeValue(JSON.stringify({ title })), step: encodeValue(2) } },
    });
  }
  await page.goto('/panel#/board');
  await expect(page.getByRole('img', { name: 'Aktualna wizytówka' })).toBeVisible();
  await expect(page.locator('.card-choice')).toHaveCount(2);
  await page.getByRole('button', { name: /^Edytuj/ }).click();
  await step(page, 1);
  await expect(page.getByRole('textbox', { name: 'Tytuł', exact: true })).toHaveValue(
    'Latest content'
  );
  for (const key of ['card-new', 'card-edit']) {
    expect((await request.get(`/__local/documents/studios/${slug}/drafts/${key}`)).status()).toBe(
      404
    );
  }
  expect((await request.get(`/__local/documents/studios/${slug}/drafts/card`)).status()).toBe(200);
});

for (const kind of ['board', 'new']) {
  test(`save publishes immediately without opening WhatsApp: ${kind}`, async ({
    page,
    request,
  }) => {
    const slug = studios.get(page);
    await page.goto(`/panel#/${kind === 'board' ? 'board/edit' : 'new'}`);
    await page.getByRole('textbox', { name: 'Tytuł', exact: true }).fill('Saved changes');
    await step(page, kind === 'board' ? 6 : 7);
    const root = `/__local/documents/studios/${slug}`;
    const before = await (await request.get(root)).json();
    expect(before.fields.standingTitle.stringValue).toBe('Published card');
    await page.getByRole('button', { name: 'Zapisz', exact: true }).click();
    await expect(
      page.getByText('Zapisano. Zmiany są widoczne na stronie.', { exact: true }).first()
    ).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'WhatsApp', exact: true })).toHaveCount(0);
    const publicRecord = await (
      await request.get(kind === 'board' ? root + '/public/board' : root + '/publicAnnouncements')
    ).json();
    const fields = kind === 'board' ? publicRecord.fields : publicRecord.documents[0].fields;
    expect(fields[kind === 'board' ? 'standingTitle' : 'title'].stringValue).toBe('Saved changes');
    await page.reload();
    await page.getByRole('textbox', { name: 'Tytuł', exact: true }).fill('Updated again');
    await step(page, kind === 'board' ? 6 : 7);
    await page.getByRole('button', { name: 'Zapisz', exact: true }).click();
    await expect(
      page.getByText('Zapisano. Zmiany są widoczne na stronie.', { exact: true }).first()
    ).toBeVisible();
    if (kind === 'new')
      expect((await (await request.get(root + '/announcements')).json()).documents).toHaveLength(1);
  });
}

test('failed autosave keeps content and retries without publishing', async ({ page, request }) => {
  await page.goto('/panel#/new');
  await page.getByRole('textbox', { name: 'Tytuł', exact: true }).fill('Retry me');
  let fail = true;
  await page.route('**/documents:commit*', async (route) => {
    if (fail) {
      fail = false;
      return route.fulfill({ status: 503, body: 'Unavailable' });
    }
    await route.continue();
  });
  await page.getByRole('button', { name: 'Dalej', exact: true }).click();
  await expect(page.getByText(/Nie udało się zapisać szkicu/)).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Tytuł', exact: true })).toHaveValue('Retry me');
  await page.getByRole('button', { name: 'Dalej', exact: true }).click();
  await expect(page.locator('.creator-step-count')).toHaveText('Krok 2 z 7');
  const entries = await (
    await request.get(`/__local/documents/studios/${studios.get(page)}/announcements`)
  ).json();
  expect(entries.documents || []).toHaveLength(0);
});

test('publishing a new card does not reopen an older editing draft', async ({ page }) => {
  await page.goto('/panel#/board/edit');
  await page.getByRole('textbox', { name: 'Tytuł', exact: true }).fill('Obsolete edit');
  await step(page, 2);
  await page.goto('/panel#/board');
  await page.getByRole('button', { name: /Utwórz nową/ }).click();
  await page
    .getByRole('dialog', { name: 'Zacząć od czystego formularza?' })
    .getByRole('button', { name: 'Utwórz nową', exact: true })
    .click();
  await page.getByRole('textbox', { name: 'Tytuł', exact: true }).fill('Replacement card');
  await step(page, 6);
  await page.getByRole('button', { name: 'Wyślij na WhatsApp', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'WhatsApp', exact: true })).toBeVisible();
  await page.reload();
  await step(page, 1);
  await expect(page.getByRole('textbox', { name: 'Tytuł', exact: true })).toHaveValue(
    'Replacement card'
  );
});

const polishGlyphs = 'ąćęłńóśźżĄĆĘŁŃÓŚŹŻ';

async function loadPolishPosterGlyphs(page) {
  await page.evaluate((text) => {
    const faces = [400, 500, 600, 700, 800].flatMap((weight) =>
      ['', 'italic '].map((style) => `${style}${weight} 40px Manrope`)
    );
    return Promise.all(faces.map((face) => globalThis.document.fonts.load(face, text)));
  }, polishGlyphs);
  expect(
    await page.evaluate(
      (text) => globalThis.document.fonts.check('400 40px Manrope', text),
      polishGlyphs
    )
  ).toBe(true);
}

test('live preview redraws when the Polish glyphs of the poster font arrive', async ({ page }) => {
  let release;
  const held = new Promise((resolve) => {
    release = resolve;
  });
  let polishFont = '';
  await page.route('https://fonts.googleapis.com/**', async (route) => {
    const response = await route.fetch();
    const css = await response.text();
    polishFont = css.match(/\/\* latin-ext \*\/[^}]*?url\((https:[^)]+)\)/)?.[1] || '';
    if (polishFont)
      await page.route(polishFont, async (font) => {
        await held;
        await font.continue();
      });
    await route.fulfill({ response, body: css });
  });
  await page.addInitScript(() => {
    const original = globalThis.CanvasRenderingContext2D.prototype.fillText;
    globalThis.titleDraws = 0;
    globalThis.CanvasRenderingContext2D.prototype.fillText = function (value, ...args) {
      if (String(value).includes('Zajęcia')) globalThis.titleDraws++;
      return original.call(this, value, ...args);
    };
  });
  const titleDraws = () => page.evaluate(() => globalThis.titleDraws);
  await page.goto('/panel#/board/edit');
  expect(polishFont).toMatch(/^https:\/\/fonts\.gstatic\.com\//);
  await page.getByRole('textbox', { name: 'Tytuł', exact: true }).fill('Zajęcia: ś ć ł ż');
  await expect.poll(titleDraws).toBeGreaterThan(0);
  const before = await titleDraws();
  await step(page, 5);
  // The step's own redraw has finished while the Polish glyphs were still unavailable.
  await expect.poll(titleDraws).toBeGreaterThan(before);
  const preview = page.locator('#creator-step-5 .preview canvas');
  release();
  await loadPolishPosterGlyphs(page);
  await step(page, 6);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Pobierz', exact: true }).click();
  const bytes = await readFile(await (await download).path());
  await expect
    .poll(() =>
      preview.evaluate(
        (canvas, expected) => canvas.toDataURL('image/png').split(',')[1] === expected,
        bytes.toString('base64')
      )
    )
    .toBe(true);
});

for (const kind of ['board', 'new']) {
  test(`custom wallpaper, long text, typography and exported image agree: ${kind}`, async ({
    page,
  }) => {
    await page.goto(`/panel#/${kind === 'board' ? 'board/edit' : 'new'}`);
    // Late Polish glyphs are covered by the regression test above (BUG-01).
    await loadPolishPosterGlyphs(page);
    await page.getByRole('textbox', { name: 'Tytuł', exact: true }).fill('Long title '.repeat(18));
    await page
      .getByRole('textbox', { name: 'Opis (opcjonalnie)', exact: true })
      .fill('Full description. '.repeat(55));
    await step(page, 3);
    await page.locator('#price-description').fill('Single entry with a long price description');
    await page.locator('#price-amount-0').fill('80,50');
    await page.locator('#price-entries-0').fill('4');
    await page.locator('#price-amount-1').fill('330');
    await step(page, kind === 'board' ? 4 : 5);
    await page.getByRole('tab', { name: 'Tapeta', exact: true }).click();
    const upload = page.locator('input[type=file]').first();
    await upload.setInputFiles({
      name: 'unsupported.heic',
      mimeType: 'image/heic',
      buffer: Buffer.from('invalid'),
    });
    await expect(page.getByText(/HEIC nie działa tutaj/)).toBeVisible();
    const source = await page.evaluate(() => {
      const canvas = globalThis.document.createElement('canvas');
      canvas.width = 900;
      canvas.height = 1200;
      const context = canvas.getContext('2d');
      context.fillStyle = '#aaccff';
      context.fillRect(0, 0, 900, 1200);
      return canvas.toDataURL().split(',')[1];
    });
    await upload.setInputFiles({
      name: 'wallpaper.png',
      mimeType: 'image/png',
      buffer: Buffer.from(source, 'base64'),
    });
    await page.getByRole('tab', { name: 'Nagłówki', exact: true }).click();
    for (const size of ['Mały', 'Średni', 'Duży']) {
      const button = page
        .getByRole('group', { name: 'Wielkość tytułu' })
        .getByRole('button', { name: size });
      await button.click();
      await expect(button).toHaveAttribute('aria-pressed', 'true');
    }
    await page.getByLabel('Pochylenie tytułu').check();
    await page.getByRole('tab', { name: 'Treść', exact: true }).click();
    await page
      .getByRole('group', { name: 'Wielkość opisu' })
      .getByRole('button', { name: 'Duży' })
      .click();
    await page.getByLabel('Pochylenie opisu').check();
    await page.getByLabel('Pogrubienie treści').uncheck();
    const previewStep = kind === 'board' ? 5 : 6;
    await step(page, previewStep);
    const preview = page.locator(`#creator-step-${previewStep} .preview canvas`);
    await expect.poll(() => preview.evaluate((canvas) => canvas.height)).toBeGreaterThan(1350);
    await page.screenshot({ path: `.local-data/e2e/long-preview-${kind}.png`, fullPage: true });
    await step(page, kind === 'board' ? 6 : 7);
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Pobierz', exact: true }).click();
    const downloaded = await download;
    expect(await downloaded.failure()).toBeNull();
    const bytes = await readFile(await downloaded.path());
    // The preview redraws after a short debounce, so wait for its last render to settle.
    await expect
      .poll(() =>
        preview.evaluate(
          (canvas, expected) => canvas.toDataURL('image/png').split(',')[1] === expected,
          bytes.toString('base64')
        )
      )
      .toBe(true);
    await page.reload();
    await step(page, kind === 'board' ? 4 : 5);
    await page.getByRole('tab', { name: 'Nagłówki', exact: true }).click();
    await expect(page.getByLabel('Pochylenie tytułu')).toBeChecked();
  });

  test(`removing all prices, links and schedule entries stays empty after publishing: ${kind}`, async ({
    page,
    request,
  }) => {
    await page.goto(`/panel#/${kind === 'board' ? 'board/edit' : 'new'}`);
    await page.getByText('Link na plakacie', { exact: true }).click();
    await page.getByLabel('Adres linku (opcjonalnie)').fill('https://example.test/map');
    await page.getByLabel('Tekst linku (opcjonalnie)').fill('Location');
    await step(page, 2);
    await page.locator('#f-slot-title-0').fill('Temporary class');
    await page.getByRole('button', { name: 'Usuń termin 1', exact: true }).click();
    await expect(page.locator('#f-slot-title-0')).toHaveValue('');
    await page.getByRole('button', { name: 'Grafik tygodniowy', exact: true }).click();
    await page.getByLabel('Poniedziałek', { exact: true }).check();
    await page.getByRole('button', { name: 'Usuń termin 1', exact: true }).click();
    await expect(page.getByLabel('Poniedziałek', { exact: true })).not.toBeChecked();
    await step(page, 3);
    await page.locator('#price-amount-0').fill('80');
    await page.locator('#price-amount-0').fill('');
    await page.getByRole('button', { name: 'Usuń karnet', exact: true }).click();
    await expect(page.locator('#price-amount-0')).toHaveValue('');
    await step(page, 1);
    await page.getByLabel('Adres linku (opcjonalnie)').fill('');
    await page.getByLabel('Tekst linku (opcjonalnie)').fill('');
    await step(page, kind === 'board' ? 6 : 7);
    await page.getByRole('button', { name: 'Zapisz', exact: true }).click();
    await page.reload();
    await step(page, 2);
    await expect(
      page.getByRole('button', { name: 'Grafik tygodniowy', exact: true })
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.slot:visible')).toHaveCount(0);
    await step(page, kind === 'board' ? 6 : 7);
    await page.getByRole('button', { name: 'Wyślij na WhatsApp', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'WhatsApp', exact: true })).toBeVisible();
    const root = `/__local/documents/studios/${studios.get(page)}`;
    const record = await (
      await request.get(kind === 'board' ? root : root + '/announcements')
    ).json();
    const fields = kind === 'board' ? record.fields : record.documents[0].fields;
    for (const [key, value] of [
      ['priceItems', '[]'],
      ['whenSlots', '[]'],
      ['linkUrl', ''],
    ]) {
      expect(
        fields[kind === 'board' ? 'standing' + key[0].toUpperCase() + key.slice(1) : key]
          .stringValue
      ).toBe(value);
    }
  });
}

test('card entry shares the published card without publishing its draft', async ({
  page,
  request,
}) => {
  const slug = studios.get(page);
  const path = '/__local/documents/studios/' + slug + '/drafts/card';
  const created = await request.post(
    '/__local/documents/studios/' + slug + '/drafts?documentId=card',
    {
      data: {
        fields: {
          content: encodeValue(
            JSON.stringify({ title: 'Private unfinished card', body: 'Private draft' })
          ),
          step: encodeValue(1),
        },
      },
    }
  );
  expect(created.ok()).toBeTruthy();
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async (data) => {
        globalThis.sharedCard = {
          title: data.title,
          text: data.text,
          files: data.files.map((file) => ({ type: file.type, size: file.size })),
        };
      },
    });
  });
  await page.goto('/panel#/board');
  const button = page.getByRole('button', { name: 'Opublikuj na WhatsApp', exact: true });
  await expect(button).toBeVisible();
  await button.click();
  const dialog = page.getByRole('dialog', { name: 'WhatsApp', exact: true });
  await expect(dialog.getByAltText('Plakat do wysłania')).toBeVisible();
  await dialog.getByRole('button', { name: 'Otwórz WhatsApp', exact: true }).click();
  await expect.poll(() => page.evaluate(() => globalThis.sharedCard?.title)).toBe('Published card');
  const shared = await page.evaluate(() => globalThis.sharedCard);
  expect(shared.text).toBe(new URL('/' + slug, page.url()).href);
  expect(shared.files).toEqual([{ type: 'image/png', size: expect.any(Number) }]);
  expect(shared.files[0].size).toBeGreaterThan(0);
  expect((await request.get(path)).status()).toBe(200);
  const owner = await (await request.get('/__local/documents/studios/' + slug)).json();
  expect(owner.fields.standingTitle.stringValue).toBe('Published card');
});
