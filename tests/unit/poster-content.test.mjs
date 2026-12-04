import test from 'node:test';
import assert from 'node:assert/strict';
import {
  drawPoster,
  colourValue,
  contrastInk,
  resolveLayout,
  artUrl,
} from '../../public/js/poster.js';

function recordingCanvas() {
  const text = [];
  const fills = [];
  const canvas = { width: 0, height: 0, getContext: () => context };
  const gradient = { addColorStop() {} };
  const context = {
    canvas,
    font: '',
    measureText(value) {
      return {
        width: String(value).length * (Number(this.font.match(/(\d+)px/)?.[1]) || 36) * 0.5,
      };
    },
    fillText(value, x, y) {
      text.push({
        value,
        x,
        y,
        font: this.font,
        ink: this.fillStyle,
        width: this.measureText(value).width,
        align: this.textAlign,
      });
    },
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    fillRect(x, y, width, height) {
      fills.push({ x, y, width, height, colour: this.fillStyle });
    },
    save() {},
    restore() {},
    beginPath() {},
    arc() {},
    clip() {},
    drawImage() {},
    fill() {},
  };
  return { canvas, text, fills };
}

test('named link is drawn inside the exported poster with an underline and matching hit area', () => {
  const { canvas, text, fills } = recordingCanvas();
  drawPoster(
    canvas,
    {
      title: 'Title',
      body: 'Description',
      linkUrl: 'https://example.test/map',
      linkLabel: 'Location',
      linkColour: '#e63388',
    },
    'Studio'
  );
  const label = text.find((line) => line.value === 'Location');
  assert.ok(label);
  assert.equal(label.ink, '#e63388');
  assert.ok(label.y > text.find((line) => line.value === 'Description').y);
  const box = canvas.posterLinkBox;
  assert.ok(box.y < label.y && box.y + box.height > label.y);
  assert.ok(box.y + box.height < canvas.height);
  assert.ok(fills.some((fill) => fill.y === label.y + 8 && fill.height === 2));
});

test('labelled prices keep each amount beside its label with a colon', () => {
  const { canvas, text, fills } = recordingCanvas();
  drawPoster(
    canvas,
    {
      title: 'Prices',
      priceItems: JSON.stringify([
        { label: 'Single entry', amount: '80' },
        { label: 'Pass', amount: '330' },
      ]),
    },
    'Studio'
  );
  const first = text.find((line) => line.value === 'Single entry: 80 zł');
  const second = text.find((line) => line.value === 'Pass: 330 zł');
  assert.ok(!fills.some((fill) => fill.height === 1));
  assert.equal(first.x, second.x);
  assert.equal(first.x, 100);
  assert.match(first.font, /64px/);
  assert.ok(second.y > first.y);
  assert.ok(text.every((line) => line.y < canvas.height));
});

test('title and description use independent sizes, weights and italics without clipping', () => {
  for (const [size, titlePixels, bodyPixels] of [
    ['small', 61, 32],
    ['medium', 76, 40],
    ['large', 95, 50],
  ]) {
    const { canvas, text } = recordingCanvas();
    drawPoster(
      canvas,
      {
        title: 'Title',
        body: 'Description',
        titleSize: size,
        bodySize: size,
        titleItalic: true,
        bodyItalic: true,
        headingBold: false,
        bodyBold: false,
      },
      'Studio'
    );
    assert.equal(
      text.find((line) => line.value === 'Title').font,
      `italic 400 ${titlePixels}px Manrope, sans-serif`
    );
    assert.equal(
      text.find((line) => line.value === 'Description').font,
      `italic 400 ${bodyPixels}px Manrope, sans-serif`
    );
    assert.ok(text.every((line) => line.y < canvas.height));
  }
});

test('poster keeps all description and schedule lines with a logo and price badge', () => {
  const { canvas, text } = recordingCanvas();
  drawPoster(
    canvas,
    {
      title: 'Weekly classes',
      whenText:
        'Monday 10:00\nTuesday 10:00\nWednesday 10:00\nThursday 10:00\nFriday 10:00\nSaturday 10:00\nSunday 10:00',
      body: 'Description one\nDescription two\nDescription three\nDescription four\nDescription five\nDescription six\nDescription seven',
      signupsUntil: '2026-12-31',
      price: '80',
    },
    'Studio',
    { layout: 'mist', colour: 'turkus' },
    { logo: {}, logoScale: 2 }
  );
  assert.ok(text.some((line) => line.value === 'Sunday 10:00'));
  const description = text.filter((line) => line.value.startsWith('Description'));
  assert.equal(description.length, 7);
  assert.ok(description.every((line) => line.y + 36 < canvas.height - 460));
  assert.ok(canvas.height > 1350);
});

test('weekly posters retain classes with optional day and time fields', () => {
  const { canvas, text } = recordingCanvas();
  drawPoster(
    canvas,
    {
      title: '',
      body: '',
      scheduleStyle: 'calendar',
      whenSlots: JSON.stringify([
        { day: 'sobota', time: '09:00', title: 'Complete class', weekly: true },
        { day: 'sobota', time: '', title: 'No hour', weekly: true },
        { day: '', time: '', title: 'Name only' },
        { day: '', time: ':30' },
      ]),
    },
    'Studio'
  );
  const drawn = text.map(({ value }) => value).join('\n');
  for (const value of ['Complete class', 'No hour', 'Name only', '—:30']) {
    assert.ok(drawn.includes(value), value);
  }
});

test('text prices have a visible cost heading', () => {
  const { canvas, text } = recordingCanvas();
  drawPoster(canvas, { title: 'Title', price: '80 zł', priceMode: 'text' }, 'Studio');
  assert.ok(text.some((line) => line.value === 'KOSZT'));
  assert.ok(text.some((line) => line.value === '80 zł'));
});

test('portrait appointments are centered and studio name has a clear title gap', () => {
  const { canvas, text } = recordingCanvas();
  drawPoster(
    canvas,
    {
      title: 'New classes',
      body: 'Description',
      whenSlots: JSON.stringify([
        { day: 'poniedzialek', time: '17:00', minutes: '60' },
        { day: 'czwartek', time: '13:00', minutes: '60' },
      ]),
    },
    'Studio'
  );
  const brand = text.find((line) => line.value === 'Studio');
  const title = text.find((line) => line.value === 'New classes');
  assert.ok(title.y - brand.y >= 110);
  assert.ok(
    text
      .filter((line) => /17:00|13:00|Poniedziałek|Czwartek/.test(line.value))
      .every((line) => Math.abs(line.x + line.width / 2 - canvas.width / 2) < 0.01)
  );
  const day = text.find((line) => line.value === 'Poniedziałek');
  assert.notEqual(brand.ink, title.ink);
  assert.notEqual(day.ink, title.ink);
  assert.notEqual(day.font, title.font);
});

test('title and description independently support left and center alignment', () => {
  for (const [align, x] of [
    ['left', 100],
    ['center', 540],
  ]) {
    const { canvas, text } = recordingCanvas();
    drawPoster(
      canvas,
      { title: 'Title', body: 'First line\nSecond line', titleAlign: align, bodyAlign: align },
      'Studio'
    );
    for (const value of ['Title', 'First line', 'Second line']) {
      const line = text.find((line) => line.value === value);
      assert.equal(line.x, align === 'center' ? x - line.width / 2 : x);
      assert.equal(line.align, 'left');
    }
  }
});

for (const align of ['left', 'center'])
  test(`description keeps ${align} alignment despite unreliable emoji ink bounds`, () => {
    const { canvas, text } = recordingCanvas();
    const context = canvas.getContext('2d');
    const measure = context.measureText;
    context.measureText = function (value) {
      const metrics = measure.call(this, value);
      return {
        ...metrics,
        actualBoundingBoxLeft: metrics.width,
        actualBoundingBoxRight: 0,
      };
    };
    drawPoster(canvas, { title: 'Title', body: 'Description', bodyAlign: align }, 'Studio');
    const line = text.find((line) => line.value === 'Description');
    assert.equal(line.x, align === 'center' ? 540 - line.width / 2 : 100);
    assert.equal(line.align, 'left');
  });

test('description and captions use strong text and start nearer the top', () => {
  const { canvas, text } = recordingCanvas();
  drawPoster(canvas, { title: 'Title', whenText: 'Monday 18:00', body: 'Description' }, 'Studio');
  assert.ok(text.find((line) => line.value === 'Title').y < 240);
  assert.equal(
    text.find((line) => line.value === 'Description').font,
    '700 40px Manrope, sans-serif'
  );
  assert.equal(text.find((line) => line.value === 'KIEDY').font, '500 34px Manrope, sans-serif');
});

test('custom palette colours survive resolution and select contrasting text', () => {
  assert.equal(colourValue('#12ab34'), '#12AB34');
  assert.equal(contrastInk('#FFFFFF'), '#18212B');
  assert.equal(contrastInk('#000000'), '#FFFFFF');
});

test('named schedule entries are separated from the next class', () => {
  const { canvas, text } = recordingCanvas();
  drawPoster(
    canvas,
    {
      title: 'Plan',
      whenSlots: JSON.stringify([
        { day: 'poniedzialek', title: 'Reformer', time: '09:00' },
        { day: 'wtorek', title: 'Joga', time: '18:30' },
      ]),
    },
    'Studio'
  );
  const firstHour = text.find((line) => line.value === '09:00');
  const nextClass = text.find((line) => line.value === 'Wtorek — Joga');
  assert.ok(text.some((line) => line.value === 'Poniedziałek — Reformer'));
  assert.ok(nextClass.y - firstHour.y >= 80);
});

test('short posters retain the original image size', () => {
  const { canvas, text } = recordingCanvas();
  drawPoster(canvas, { title: 'Title', body: 'Visible description' }, 'Studio', { layout: 'mist' });
  assert.equal(canvas.height, 1350);
  assert.ok(text.some((line) => line.value === 'Visible description'));
});

test('custom background fills the whole poster with no inner panel', () => {
  const { canvas, text, fills } = recordingCanvas();
  drawPoster(
    canvas,
    { title: 'Title', body: 'Description', backgroundColour: '#112233' },
    'Studio',
    { layout: 'solid' }
  );
  assert.deepEqual(fills, [{ x: 0, y: 0, width: 1080, height: 1350, colour: '#112233' }]);
  assert.equal(text.find((line) => line.value === 'Description').ink, '#FFFFFF');
});

test('custom wallpaper has no inset background behind the text', () => {
  const { canvas, fills } = recordingCanvas();
  drawPoster(
    canvas,
    { title: 'Title', customArt: 'custom' },
    'Studio',
    { layout: 'plants' },
    { artImage: { width: 1080, height: 1350 } }
  );
  assert.ok(
    fills.every(
      (fill) =>
        fill.x === 0 && fill.y === 0 && fill.width === canvas.width && fill.height === canvas.height
    )
  );
});

test('new poster designs remain selectable', () => {
  assert.equal(resolveLayout('peach'), 'peach');
  assert.equal(resolveLayout('lavender'), 'lavender');
  assert.equal(resolveLayout('sky'), 'sky');
  assert.equal(resolveLayout('solid'), 'solid');
});

test('description is painted before the schedule', () => {
  const { canvas, text } = recordingCanvas();
  drawPoster(canvas, { title: 'Title', body: 'Description', whenText: 'Monday 10:00' }, 'Studio');
  assert.ok(
    text.find((line) => line.value === 'Description').y <
      text.find((line) => line.value === 'KIEDY').y
  );
});

test('heading and content colours and weights are independent', () => {
  const { canvas, text } = recordingCanvas();
  drawPoster(
    canvas,
    {
      title: 'Title',
      body: 'Description',
      whenText: 'Monday 10:00',
      headingColour: '#AA1122',
      headingBold: false,
      bodyBold: false,
    },
    'Studio',
    { layout: 'mist' },
    { inkColour: '#1122AA' }
  );
  assert.equal(text.find((line) => line.value === 'Title').ink, '#AA1122');
  assert.equal(text.find((line) => line.value === 'KIEDY').font, '400 34px Manrope, sans-serif');
  assert.equal(text.find((line) => line.value === 'Description').ink, '#1122AA');
  assert.equal(
    text.find((line) => line.value === 'Description').font,
    '400 40px Manrope, sans-serif'
  );
});

test('illustrated Pilates layouts point to the bundled artwork', () => {
  assert.equal(artUrl('reformer'), '/art/art-reformer.png');
  assert.equal(artUrl('pilates'), '/art/art-pilates.png');
});

test('weekly agenda aligns day labels and keeps long class names', () => {
  const { canvas, text } = recordingCanvas();
  drawPoster(
    canvas,
    {
      title: 'Plan',
      whenSlots: JSON.stringify([
        { day: 'poniedzialek', title: 'Reformer', time: '09:00', weekly: true },
        {
          day: 'wtorek',
          title: 'A very long class name that wraps across several lines',
          time: '18:30',
          weekly: true,
        },
        { day: 'sroda', title: 'Joga', time: '12:00', weekly: true },
      ]),
    },
    'Studio'
  );
  const monday = text.find((line) => line.value === 'Poniedziałek');
  const tuesday = text.find((line) => line.value === 'Wtorek');
  const wednesday = text.find((line) => line.value === 'Środa');
  assert.ok(tuesday.y > monday.y);
  assert.equal(tuesday.x + tuesday.width / 2, monday.x + monday.width / 2);
  assert.ok(wednesday.y > text.find((line) => line.value === '18:30').y + 40);
  assert.ok(text.some((line) => line.value.includes('lines')));
  assert.ok(text.every((line) => line.y < canvas.height));
});

test('table poster uses a wide canvas and puts classes in the matching day and hour', () => {
  const { canvas, text, fills } = recordingCanvas();
  drawPoster(
    canvas,
    {
      title: 'Plan',
      scheduleStyle: 'table',
      backgroundColour: '#FFFFFF',
      whenSlots: JSON.stringify([
        { day: 'poniedzialek', title: 'Reformer', time: '09:00', minutes: '60', weekly: true },
        { day: 'wtorek', title: 'Joga', time: '09:00', weekly: true },
        { day: 'poniedzialek', title: 'Pilates', time: '18:00', weekly: true },
      ]),
    },
    'Studio'
  );
  assert.equal(canvas.width, 1800);
  assert.ok(canvas.width > canvas.height);
  assert.equal(fills[0].width, canvas.width);
  const reformer = text.find((line) => line.value === 'Reformer');
  const yoga = text.find((line) => line.value === 'Joga');
  const pilates = text.find((line) => line.value === 'Pilates');
  assert.equal(reformer.y, yoga.y);
  assert.ok(yoga.x > reformer.x);
  assert.equal(pilates.x, reformer.x);
  assert.ok(pilates.y > reformer.y);
  assert.ok(!text.some((line) => line.value === 'Niedziela'));
  assert.match(reformer.font, /48px/);
  assert.match(text.find((line) => line.value === '09:00').font, /40px/);
  assert.ok(reformer.x - 100 < 170);
  assert.ok(text.every((line) => line.x >= 0 && line.x < canvas.width && line.y < canvas.height));
});

test('table preference leaves single appointments in portrait format', () => {
  const { canvas } = recordingCanvas();
  drawPoster(
    canvas,
    {
      title: 'Plan',
      scheduleStyle: 'table',
      whenSlots: JSON.stringify([{ day: 'poniedzialek', time: '09:00' }]),
    },
    'Studio'
  );
  assert.equal(canvas.width, 1080);
});

test('coloured table wraps full long titles and keeps each lesson inside its growing card', () => {
  const { canvas, text, fills } = recordingCanvas();
  const longTitle = 'Reformer spokojne zajęcia wzmacniające dla początkujących oraz rozciąganie';
  drawPoster(
    canvas,
    {
      title: 'Plan',
      scheduleStyle: 'calendar',
      whenSlots: JSON.stringify([
        { day: 'poniedzialek', title: longTitle, time: '09:00', minutes: '60', weekly: true },
        {
          day: 'poniedzialek',
          title: 'Drugie zajęcia',
          time: '09:00',
          minutes: '45',
          weekly: true,
        },
        { day: 'poniedzialek', title: 'Wieczorne', time: '18:00', weekly: true },
      ]),
    },
    'Studio'
  );
  assert.ok(text.some((line) => line.value === 'Godz.'));
  const cards = fills.filter((fill) =>
    ['#E9E2F5', '#DDEEE9', '#F8E5DA', '#E0EBF7', '#F4E0E9'].includes(fill.colour)
  );
  assert.equal(cards.length, 3);
  const first = cards[0];
  const lines = text.filter(
    (line) =>
      line.x > first.x &&
      line.x < first.x + first.width &&
      line.y > first.y &&
      line.y < first.y + first.height
  );
  assert.equal(
    lines
      .filter((line) => line.value !== '60 min')
      .map((line) => line.value)
      .join('')
      .replace(/\s/g, ''),
    longTitle.replace(/\s/g, '')
  );
  assert.ok(cards[1].y > first.y + first.height);
  assert.ok(cards[2].y > cards[1].y + cards[1].height);
  for (const line of lines) {
    const fontSize = Number(line.font.match(/(\d+)px/)[1]);
    assert.ok(line.x + line.value.length * fontSize * 0.5 <= first.x + first.width);
  }
});

test('calendar and poster tables both respect personalised background and heading colours', () => {
  const fields = {
    title: 'Plan',
    body: 'Description',
    priceItems: JSON.stringify([
      { label: 'Entry', amount: '80' },
      { label: 'Pass', amount: '330' },
    ]),
    backgroundColour: '#112233',
    headingColour: '#FFFFFF',
    whenSlots: JSON.stringify([
      { day: 'poniedzialek', title: 'Reformer', time: '09:00', minutes: '55', weekly: true },
    ]),
  };
  const plain = recordingCanvas();
  drawPoster(plain.canvas, { ...fields, scheduleStyle: 'table' }, 'Studio');
  assert.equal(plain.fills[0].colour, '#112233');
  assert.ok(!plain.fills.some((fill) => fill.colour === '#E9E2F5'));
  const calendar = recordingCanvas();
  drawPoster(
    calendar.canvas,
    { ...fields, scheduleStyle: 'calendar' },
    'Studio',
    { layout: 'plants', colour: '#7812ab' },
    { artImage: { width: 100, height: 100 }, inkColour: '#1234ab' }
  );
  assert.equal(calendar.fills[0].colour, '#112233');
  assert.equal(calendar.text.find((line) => line.value === 'Plan').ink, '#FFFFFF');
  assert.equal(calendar.text.find((line) => line.value === 'Reformer').ink, '#FFFFFF');
  for (const value of ['Description', '55 min'])
    assert.equal(calendar.text.find((line) => line.value === value).ink, '#1234ab');
  for (const value of ['CENNIK', 'Entry: 80 zł', 'Pass: 330 zł'])
    assert.equal(calendar.text.find((line) => line.value === value).ink.toLowerCase(), '#7812ab');
  const pricesTop = calendar.text.find((line) => line.value === 'CENNIK').y;
  assert.ok(!calendar.fills.some((fill) => fill.height === 1 && fill.y > pricesTop));
});
