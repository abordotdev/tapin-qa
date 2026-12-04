// The poster is drawn in the browser on a canvas. Decorative backgrounds are
// static AI art under /art/ — not stick figures, not a photo the owner uploads.

const WIDTH = 1080;
const HEIGHT = 1350;
const { safeLink } = await import(`./content-link.js${new URL(import.meta.url).search}`);
const { priceItems, formatPrice } = await import(`./price.js${new URL(import.meta.url).search}`);
const { scheduleRows, weeklyDays, weeklyTable, lessonColours } = await import(
  `./when.js${new URL(import.meta.url).search}`
);

let fontsReady;
export function loadPosterFonts() {
  // The panel uses a different UI font, so fonts.ready alone does not request
  // the poster's weights before measuring and wrapping its text.
  fontsReady ||= Promise.all(
    [400, 500, 600, 700, 800].flatMap((weight) =>
      ['', 'italic '].map((style) => document.fonts.load(`${style}${weight} 40px Manrope`))
    )
  ).catch((error) => console.warn('Poster font unavailable; using fallback.', error));
  return fontsReady;
}

export const LAYOUTS = {
  plants: { name: 'Rośliny', bg: '#F6F0E6', ink: '#2A2420', soft: '#8A6A58', art: 'plants' },
  night: { name: 'Wieczór', bg: '#1A2836', ink: '#F4EDE4', soft: '#C9A66B', art: 'night' },
  mat: { name: 'Na macie', bg: '#F3E8E1', ink: '#1F3347', soft: '#C45C3E', art: 'mat' },
  pearl: {
    name: 'Perła',
    bg: '#F2F8FB',
    ink: '#344A59',
    soft: '#92B0C1',
    art: 'pearl',
    pureArt: true,
  },
  aura: {
    name: 'Aura',
    bg: '#FBF4FA',
    ink: '#57435D',
    soft: '#BB9DBE',
    art: 'aura',
    pureArt: true,
  },
  reformer: { name: 'Reformer', bg: '#F7F3E9', ink: '#344239', soft: '#859480', art: 'reformer' },
  pilates: { name: 'Pilates', bg: '#FAF0E6', ink: '#273C51', soft: '#B77D67', art: 'pilates' },
  mist: { name: 'Mgła', bg: '#E8EEF2', ink: '#2A3540', soft: '#6B7C8A', art: null },
  dusk: { name: 'Zmierzch', bg: '#2C3340', ink: '#F4EDE4', soft: '#C9A66B', art: null },
  frost: { name: 'Szron', bg: '#EEF4F1', ink: '#1F3347', soft: '#5F9E94', art: null },
  sand: { name: 'Piasek', bg: '#F3EDE4', ink: '#3A4150', soft: '#8A6A58', art: null },
  peach: {
    name: 'Brzoskwinia',
    bg: '#FFF1E7',
    ink: '#563A34',
    soft: '#D59782',
    art: null,
    gradient: ['#FFF1E7', '#EAB4AE'],
  },
  lavender: {
    name: 'Lawenda',
    bg: '#F3EEFC',
    ink: '#453655',
    soft: '#AA95C4',
    art: null,
    gradient: ['#F3EEFC', '#C3B1DD'],
  },
  sky: {
    name: 'Błękit',
    bg: '#EAF7FA',
    ink: '#254656',
    soft: '#8BBAC8',
    art: null,
    gradient: ['#EAF7FA', '#A8CBDD'],
  },
  solid: {
    name: 'Jednolity',
    bg: '#F7F7F5',
    ink: '#3A4150',
    soft: '#687180',
    art: null,
    solid: true,
  },
};

// Public board wallpaper: plain paper, or the same art as poster layouts.
export const BOARD_LOOKS = {
  plain: { name: 'Zwykłe tło', bg: '#F7F7F5', art: null },
  plants: { name: 'Rośliny', bg: LAYOUTS.plants.bg, art: 'plants' },
  night: { name: 'Wieczór', bg: LAYOUTS.night.bg, art: 'night' },
  mat: { name: 'Na macie', bg: LAYOUTS.mat.bg, art: 'mat' },
  mist: { name: 'Mgła', bg: LAYOUTS.mist.bg, art: null },
  dusk: { name: 'Zmierzch', bg: LAYOUTS.dusk.bg, art: null },
  frost: { name: 'Szron', bg: LAYOUTS.frost.bg, art: null },
  sand: { name: 'Piasek', bg: LAYOUTS.sand.bg, art: null },
};

export function resolveBoardLayout(key) {
  if (BOARD_LOOKS[key]) return key;
  if (LAYOUTS[key]) return key;
  return 'plain';
}

const LAYOUT_ALIASES = { jasny: 'plants', ciemny: 'night', zdjecie: 'plants' };

export const COLOURS = {
  turkus: { name: 'Turkus', value: '#5F9E94', onIt: '#FFFFFF' },
  szałwia: { name: 'Szałwia', value: '#7A9E8E', onIt: '#FFFFFF' },
  mięta: { name: 'Mięta', value: '#6BB3A8', onIt: '#FFFFFF' },
  niebieski: { name: 'Niebieski', value: '#6B8CAD', onIt: '#FFFFFF' },
  denim: { name: 'Denim', value: '#5B7C99', onIt: '#FFFFFF' },
  granat: { name: 'Granat', value: '#3A4150', onIt: '#F7F7F5' },
  szary: { name: 'Szary', value: '#6B7280', onIt: '#FFFFFF' },
  grafit: { name: 'Grafit', value: '#4B5563', onIt: '#FFFFFF' },
  mleko: { name: 'Mleko', value: '#E8EEEC', onIt: '#3A4150' },
  krem: { name: 'Krem', value: '#F0EBE3', onIt: '#3A4150' },
  wrzos: { name: 'Wrzos', value: '#8B7A9E', onIt: '#FFFFFF' },
  śliwka: { name: 'Śliwka', value: '#6E5A7A', onIt: '#FFFFFF' },
  ocean: { name: 'Ocean', value: '#4A7C8C', onIt: '#FFFFFF' },
  niebo: { name: 'Niebo', value: '#7BA3C4', onIt: '#FFFFFF' },
  jade: { name: 'Jade', value: '#4F8F7A', onIt: '#FFFFFF' },
  lawenda: { name: 'Lawenda', value: '#9B8BB8', onIt: '#FFFFFF' },
  stal: { name: 'Stal', value: '#5C6B7A', onIt: '#FFFFFF' },
  kość: { name: 'Kość', value: '#F5F2EB', onIt: '#3A4150' },
  atrament: { name: 'Atrament', value: '#243447', onIt: '#F7F7F5' },
};

const COLOUR_ALIASES = {
  zielen: 'szałwia',
  slonce: 'niebieski',
  glina: 'turkus',
  piasek: 'krem',
  morela: 'mięta',
  oliwka: 'szałwia',
};

export const DEFAULT_LOOK = { layout: 'plants', colour: 'turkus' };

export function resolveColour(key) {
  if (/^#[0-9a-f]{6}$/i.test(key)) return key.toUpperCase();
  if (COLOURS[key]) return key;
  return COLOUR_ALIASES[key] || 'turkus';
}

export function colourValue(key) {
  const resolved = resolveColour(key);
  return COLOURS[resolved]?.value || resolved;
}

export function contrastInk(hex) {
  const channels = hex
    .slice(1)
    .match(/.{2}/g)
    .map((part) => {
      const value = parseInt(part, 16) / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722 > 0.179
    ? '#18212B'
    : '#FFFFFF';
}

const artCache = new Map();

export function resolveLayout(key) {
  if (LAYOUTS[key]) return key;
  return LAYOUT_ALIASES[key] || 'plants';
}

export function layoutIsArt(key) {
  return Boolean(LAYOUTS[resolveLayout(key)]?.art);
}

export function artUrl(layoutKey) {
  const art = LAYOUTS[resolveLayout(layoutKey)]?.art;
  return art ? `/art/art-${art}.png` : null;
}

export async function loadArt(layoutKey) {
  const url = artUrl(layoutKey);
  if (!url) return null;
  if (artCache.has(url)) return artCache.get(url);
  try {
    const image = await loadImage(url);
    artCache.set(url, image);
    return image;
  } catch (error) {
    console.error(error);
    artCache.set(url, null);
    return null;
  }
}

function wrap(context, text, maxWidth) {
  const lines = [];
  for (const paragraph of String(text ?? '').split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      if (context.measureText(word).width > maxWidth) {
        if (line) lines.push(line);
        line = '';
        for (const character of word) {
          if (line && context.measureText(line + character).width > maxWidth) {
            lines.push(line);
            line = '';
          }
          line += character;
        }
        continue;
      }
      const candidate = line ? `${line} ${word}` : word;
      if (context.measureText(candidate).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

function mixInk(first, second, amount) {
  const a = first.replace('#', ''),
    b = second.replace('#', '');
  return (
    '#' +
    [0, 2, 4]
      .map((i) =>
        Math.round(
          parseInt(a.slice(i, i + 2), 16) * amount + parseInt(b.slice(i, i + 2), 16) * (1 - amount)
        )
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
  );
}

function drawLines(context, lines, x, y, lineHeight) {
  const alignment = context.textAlign;
  let cursor = y;
  for (const line of lines) {
    // Use one explicit left origin for the whole line, including emoji fallback
    // glyphs. Ink bounding boxes and browser-native centering are not reliable.
    const width = context.measureText(line).width;
    const left = alignment === 'center' ? x - width / 2 : alignment === 'right' ? x - width : x;
    context.textAlign = 'left';
    context.fillText(line, left, cursor);
    cursor += lineHeight;
  }
  context.textAlign = alignment;
  return cursor;
}

function fitFont(context, text, maxWidth, startSize, minSize, weight = '800') {
  let size = startSize;
  context.font = `${weight} ${size}px Manrope, sans-serif`;
  while (size > minSize && context.measureText(text).width > maxWidth) {
    size -= 2;
    context.font = `${weight} ${size}px Manrope, sans-serif`;
  }
  return size;
}

function circleColours(layoutKey, colour) {
  const key = resolveColour(colour);
  const chosen = COLOURS[key] ?? { value: colourValue(key), onIt: contrastInk(colourValue(key)) };
  if (layoutKey === 'night' && (key === 'granat' || key === 'szary')) {
    return { fill: COLOURS.turkus.value, text: COLOURS.turkus.onIt };
  }
  return { fill: chosen.value, text: chosen.onIt };
}

function drawStudioLogo(context, logo, x, y, size) {
  if (!logo) return;
  context.save();
  context.beginPath();
  context.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  context.clip();
  context.drawImage(logo, x, y, size, size);
  context.restore();
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function resolveInkColour(options, layout) {
  const raw = options.inkColour;
  if (!raw || typeof raw !== 'string') return layout.ink;
  if (raw.startsWith('#')) return raw;
  if (COLOURS[raw]) return COLOURS[raw].value;
  if (COLOUR_ALIASES[raw]) return COLOURS[COLOUR_ALIASES[raw]].value;
  return layout.ink;
}

function drawWashStops(context, wash) {
  const gradient = context.createLinearGradient(0, 180, 0, 980);
  for (const [stop, color] of wash) {
    gradient.addColorStop(stop, color);
  }
  context.fillStyle = gradient;
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);
}

function drawGradientLayoutWash(context, layout) {
  const cx = context.canvas.width / 2;
  const cy = context.canvas.height * 0.42;
  const isDark = layout.bg === '#2C3340' || layout.bg === '#1A2836';

  const radial = context.createRadialGradient(
    cx,
    cy,
    40,
    cx,
    cy,
    Math.max(context.canvas.width, context.canvas.height) * 0.72
  );
  if (isDark) {
    radial.addColorStop(0, withAlpha('#F4EDE4', 0.14));
    radial.addColorStop(0.45, withAlpha(layout.bg, 0.35));
    radial.addColorStop(1, withAlpha('#0E141C', 0.72));
  } else {
    radial.addColorStop(0, withAlpha('#FFFFFF', 0.55));
    radial.addColorStop(0.4, withAlpha(layout.bg, 0.12));
    radial.addColorStop(1, withAlpha(layout.soft || layout.bg, 0.28));
  }
  context.fillStyle = radial;
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);

  const edge = context.createLinearGradient(0, 0, 0, context.canvas.height);
  if (isDark) {
    edge.addColorStop(0, withAlpha('#0E141C', 0.55));
    edge.addColorStop(0.28, withAlpha(layout.bg, 0.2));
    edge.addColorStop(0.65, withAlpha(layout.bg, 0.28));
    edge.addColorStop(1, withAlpha('#0E141C', 0.7));
  } else {
    edge.addColorStop(0, withAlpha(layout.soft || layout.bg, 0.22));
    edge.addColorStop(0.3, withAlpha(layout.bg, 0.05));
    edge.addColorStop(0.7, withAlpha(layout.bg, 0.18));
    edge.addColorStop(1, withAlpha(layout.soft || layout.bg, 0.38));
  }
  context.fillStyle = edge;
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);
}

function drawBackground(context, layout, artImage) {
  context.fillStyle = layout.bg;
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);
  if (layout.solid && !artImage) return;
  if (layout.gradient && !artImage) {
    const gradient = context.createLinearGradient(
      0,
      0,
      context.canvas.width,
      context.canvas.height
    );
    gradient.addColorStop(0, layout.gradient[0]);
    gradient.addColorStop(1, layout.gradient[1]);
    context.fillStyle = gradient;
    context.fillRect(0, 0, context.canvas.width, context.canvas.height);
    return;
  }

  if (artImage) {
    // Cover the poster, then wash the middle so title stays readable.
    const scale = Math.max(
      context.canvas.width / artImage.width,
      context.canvas.height / artImage.height
    );
    const drawWidth = artImage.width * scale;
    const drawHeight = artImage.height * scale;
    context.globalAlpha = layout.pureArt ? 1 : layout.art === 'night' ? 0.9 : 0.55;
    context.drawImage(
      artImage,
      (context.canvas.width - drawWidth) / 2,
      (context.canvas.height - drawHeight) / 2,
      drawWidth,
      drawHeight
    );
    context.globalAlpha = 1;
    if (layout.pureArt) return;
  }

  if (Array.isArray(layout.wash)) {
    drawWashStops(context, layout.wash);
    return;
  }

  if (!artImage) {
    drawGradientLayoutWash(context, layout);
    return;
  }

  const wash = context.createLinearGradient(0, 180, 0, 980);
  wash.addColorStop(0, withAlpha(layout.bg, 0.15));
  wash.addColorStop(0.35, withAlpha(layout.bg, 0.82));
  wash.addColorStop(0.7, withAlpha(layout.bg, 0.88));
  wash.addColorStop(1, withAlpha(layout.bg, 0.55));
  context.fillStyle = wash;
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);
}

function withAlpha(hex, alpha) {
  const value = hex.replace('#', '');
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

export function drawPoster(canvas, announcement, studioName, look = DEFAULT_LOOK, options = {}) {
  const calendarMode =
    announcement.scheduleStyle === 'calendar' && weeklyDays(announcement).length > 0;
  const layoutKey = resolveLayout(look.layout);
  const backgroundColour = announcement.backgroundColour || look.backgroundColour || '';
  const layout = /^#[0-9a-f]{6}$/i.test(backgroundColour)
    ? {
        ...LAYOUTS[layoutKey],
        bg: backgroundColour,
        ink: contrastInk(backgroundColour),
        solid: true,
      }
    : LAYOUTS[layoutKey];
  const circle = circleColours(layoutKey, look.colour);
  const priceInk = colourValue(look.colour || announcement.colour || DEFAULT_LOOK.colour);
  const ink = resolveInkColour(options, layout);
  const headingInk = announcement.headingColour ? colourValue(announcement.headingColour) : ink;
  const headingWeight = announcement.headingBold === false ? 400 : 800;
  const darkSurface = contrastInk(layout.bg) === '#FFFFFF';
  const captionInk = mixInk(headingInk, darkSurface ? '#d3dae2' : '#687582', 0.12);
  const dayInk = mixInk(headingInk, darkSurface ? '#e1e5ea' : '#465568', 0.22);
  const captionWeight = announcement.headingBold === false ? 400 : 500;
  const dayWeight = announcement.headingBold === false ? 400 : 600;
  const bodyWeight = announcement.bodyBold === false ? 400 : 700;
  const priceText = options.priceText || announcement.price || '';
  const prices = priceItems(announcement);
  const priceList = prices.length > 1 || prices.some((item) => item.label);
  const priceMode = options.priceMode || announcement.priceMode || 'circle';
  const artImage = options.artImage || options.customArt || null;
  const week = weeklyDays(announcement);
  const tableMode = week.length > 0 && ['table', 'calendar'].includes(announcement.scheduleStyle);
  const posterWidth = tableMode ? 1800 : WIDTH;
  const margin = 100;
  const maxWidth = posterWidth - margin * 2;
  const cx = posterWidth / 2;
  canvas.width = posterWidth;
  canvas.height = HEIGHT;
  const context = canvas.getContext('2d');
  const blocks = [];
  const rules = [];
  const lessonBoxes = [];
  let y = 110;
  let logoBox = null;
  if (options.logo) {
    const size = 120 * clamp(Number(options.logoScale) || 1, 0.5, 2);
    const x = clamp(cx - size / 2 + (Number(options.logoOffsetX) || 0), 0, posterWidth - size);
    const top = Math.max(40, 76 + (Number(options.logoOffsetY) || 0));
    logoBox = { x, top, size };
    y = top + size + 48;
  }
  // Measure and paint the same blocks, so no text is cut off by guessed limits.
  const add = (
    text,
    {
      size = 40,
      weight = bodyWeight,
      heading = false,
      italic = false,
      gap = 20,
      lineHeight = 58,
      align = 'center',
      colour,
    } = {}
  ) => {
    if (!String(text || '').trim()) return;
    const font = `${italic ? 'italic ' : ''}${heading ? headingWeight : weight} ${size}px Manrope, sans-serif`;
    context.font = font;
    const lines = wrap(context, text, maxWidth);
    blocks.push({
      lines,
      y,
      font,
      lineHeight,
      align,
      colour: colour || (heading ? headingInk : ink),
    });
    y += lines.length * lineHeight + gap;
  };
  add(studioName, { size: 32, weight: captionWeight, colour: captionInk, lineHeight: 48, gap: 62 });
  const titleScale = { small: 0.8, medium: 1, large: 1.25 }[announcement.titleSize] || 1;
  const bodyScale = { small: 0.8, medium: 1, large: 1.25 }[announcement.bodySize] || 1;
  context.font = `${announcement.titleItalic ? 'italic ' : ''}${headingWeight} ${Math.round(76 * titleScale)}px Manrope, sans-serif`;
  const titleSize = Math.round(
    (wrap(context, announcement.title, maxWidth).length > 2 ? 64 : 76) * titleScale
  );
  add(announcement.title, {
    size: titleSize,
    align: announcement.titleAlign === 'left' ? 'left' : 'center',
    italic: announcement.titleItalic,
    heading: true,
    lineHeight: Math.round(titleSize * 1.18),
    gap: 40,
  });
  add(announcement.body, {
    size: Math.round(40 * bodyScale),
    lineHeight: Math.round(60 * bodyScale),
    italic: announcement.bodyItalic,
    gap: 36,
    align: announcement.bodyAlign === 'center' ? 'center' : 'left',
  });

  canvas.posterLinkBox = null;
  if (safeLink(announcement.linkUrl)) {
    const label =
      String(announcement.linkLabel || '').trim() || new URL(announcement.linkUrl).hostname;
    const top = y - 42;
    add(label, {
      size: 40,
      lineHeight: 58,
      gap: 28,
      colour: /^#[0-9a-f]{6}$/i.test(announcement.linkColour || '') ? announcement.linkColour : ink,
    });
    const block = blocks[blocks.length - 1];
    block.underline = true;
    const width = Math.min(
      maxWidth,
      Math.max(...block.lines.map((line) => context.measureText(line).width)) + 24
    );
    canvas.posterLinkBox = {
      x: cx - width / 2,
      y: top,
      width,
      height: block.lines.length * 58 + 12,
    };
  }

  const rows = scheduleRows(announcement);
  if (rows.length || announcement.whenText) {
    add('KIEDY', { size: 34, weight: captionWeight, colour: captionInk, lineHeight: 46, gap: 18 });
    const cellText = (text, x, top, width, size, heading, colour) => {
      const font = `${heading ? headingWeight : bodyWeight} ${size}px Manrope, sans-serif`;
      context.font = font;
      const lines = wrap(context, text, width);
      const lineHeight = Math.round(size * 1.4);
      blocks.push({
        lines,
        y: top,
        x,
        font,
        lineHeight,
        align: 'left',
        colour: colour || (heading ? headingInk : ink),
      });
      return top + lines.length * lineHeight;
    };
    if (tableMode) {
      const fullTable = weeklyTable(announcement);
      const columns = fullTable.days
        .map((_, index) => index)
        .filter((index) => fullTable.rows.some((row) => row.cells[index].length));
      const table = {
        days: columns.map((index) => fullTable.days[index]),
        rows: fullTable.rows.map((row) => ({
          ...row,
          cells: columns.map((index) => row.cells[index]),
        })),
      };
      const hourFontSize = 40;
      context.font = `${bodyWeight} ${hourFontSize}px Manrope, sans-serif`;
      const hourWidth =
        Math.ceil(Math.max(...table.rows.map((row) => context.measureText(row.time).width))) + 16;
      const width = (maxWidth - hourWidth) / table.days.length;
      const top = y - 36;
      let headerBottom = cellText('Godz.', margin + 8, y, hourWidth - 16, 32, true);
      table.days.forEach((day, index) => {
        headerBottom = Math.max(
          headerBottom,
          cellText(
            {
              Poniedziałek: 'Pon.',
              Wtorek: 'Wt.',
              Środa: 'Śr.',
              Czwartek: 'Czw.',
              Piątek: 'Pt.',
              Sobota: 'Sob.',
              Niedziela: 'Niedz.',
            }[day] || day,
            margin + hourWidth + index * width + 14,
            y,
            width - 28,
            44,
            true
          )
        );
      });
      y = headerBottom + 22;
      rules.push({ x: margin, y, width: maxWidth, height: 2 });
      for (const row of table.rows) {
        const rowTop = y + 38;
        let bottom = cellText(row.time, margin + 8, rowTop, hourWidth - 16, hourFontSize, false);
        row.cells.forEach((slots, index) => {
          let cursor = rowTop;
          const x = margin + hourWidth + index * width + 14;
          for (const slot of slots) {
            const colours = calendarMode ? lessonColours(slot) : { ink: headingInk };
            const boxTop = cursor - 26;
            cursor = cellText(
              slot.title || slot.time,
              x + 6,
              cursor + 8,
              width - 40,
              48,
              true,
              announcement.headingColour ? headingInk : colours.ink
            );
            if (slot.minutes)
              cursor = cellText(
                `${slot.minutes} min`,
                x + 6,
                cursor + 6,
                width - 40,
                48,
                false,
                options.inkColour || announcement.inkColour ? ink : colours.ink
              );
            if (calendarMode)
              lessonBoxes.push({
                x,
                y: boxTop,
                width: width - 28,
                height: cursor - boxTop + 8,
                ...colours,
              });
            cursor += 36;
          }
          bottom = Math.max(bottom, cursor);
        });
        y = bottom + 22;
        rules.push({ x: margin, y, width: maxWidth, height: 1 });
      }
      for (let column = 0; column <= table.days.length; column++) {
        rules.push({ x: margin + hourWidth + column * width, y: top, width: 1, height: y - top });
      }
      y += 50;
    } else if (week.length) {
      for (const day of week) {
        add(day.label, { size: 40, weight: dayWeight, colour: dayInk, lineHeight: 56, gap: 8 });
        for (const slot of day.slots) {
          if (slot.title)
            add(slot.title, {
              size: 40,
              weight: dayWeight,
              colour: dayInk,
              lineHeight: 54,
              gap: 4,
            });
          add([slot.time, slot.minutes ? slot.minutes + ' min' : ''].filter(Boolean).join(' · '), {
            size: 40,
            lineHeight: 54,
            gap: 24,
          });
        }
        y += 24;
      }
    } else if (rows.length) {
      for (const row of rows) {
        add(row.heading, {
          size: 40,
          weight: dayWeight,
          colour: dayInk,
          lineHeight: 56,
          gap: 4,
          align: 'center',
        });
        add(row.detail, { size: 40, lineHeight: 54, gap: 30, align: 'center' });
      }
    } else {
      for (const row of String(announcement.whenText).split('\n')) {
        add(row, { size: 42, lineHeight: 58, gap: 24 });
      }
    }
  }
  if (announcement.signupsUntil) {
    add('WAŻNE DO', {
      size: 34,
      weight: captionWeight,
      colour: captionInk,
      lineHeight: 46,
      gap: 10,
    });
    add(options.deadlineText || announcement.signupsUntil, { gap: 30 });
  }
  if (priceList) {
    add('CENNIK', {
      size: 44,
      weight: captionWeight,
      colour: priceInk,
      lineHeight: 60,
      gap: 24,
    });
    for (const item of prices) {
      const line = [item.label, formatPrice(item.amount)].filter(Boolean).join(': ');
      add(line, { size: 64, lineHeight: 84, align: 'left', colour: priceInk, gap: 20 });
    }
  } else if (priceText && priceMode === 'text') {
    add('KOSZT', { size: 34, weight: captionWeight, colour: priceInk, lineHeight: 46, gap: 10 });
    add(priceText, { size: 64, lineHeight: 84, gap: 0, colour: priceInk });
  }
  const badgeReserve = !priceList && priceText && priceMode !== 'text' ? 360 : 0;
  canvas.height = Math.max(tableMode ? 1120 : HEIGHT, Math.ceil(y + margin + badgeReserve));
  drawBackground(context, layout, artImage);
  context.fillStyle = withAlpha(headingInk, 0.24);
  for (const rule of rules) context.fillRect(rule.x, rule.y, rule.width, rule.height);
  for (const box of lessonBoxes) {
    context.fillStyle = box.fill;
    context.fillRect(box.x, box.y, box.width, box.height);
    context.fillStyle = box.accent;
    context.fillRect(box.x, box.y, 4, box.height);
  }

  if (logoBox) drawStudioLogo(context, options.logo, logoBox.x, logoBox.top, logoBox.size);
  context.fillStyle = ink;
  context.textBaseline = 'alphabetic';
  for (const block of blocks) {
    context.font = block.font;
    context.fillStyle = block.colour;
    context.textAlign = block.align;
    drawLines(
      context,
      block.lines,
      block.x ??
        (block.align === 'left' ? margin : block.align === 'right' ? posterWidth - margin : cx),
      block.y,
      block.lineHeight
    );
    if (block.underline) {
      block.lines.forEach((line, index) => {
        const width = context.measureText(line).width;
        context.fillRect(cx - width / 2, block.y + index * block.lineHeight + 8, width, 2);
      });
    }
  }
  if (badgeReserve) {
    const radius = 140;
    const priceX = posterWidth - margin - radius;
    const priceY = canvas.height - margin - radius;
    context.fillStyle = circle.fill;
    context.beginPath();
    context.arc(priceX, priceY, radius, 0, Math.PI * 2);
    context.fill();
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = circle.text;
    context.font = `${headingWeight} 30px Manrope, sans-serif`;
    context.fillText('KOSZT', priceX, priceY - 42);
    fitFont(context, priceText, radius * 1.55, 64, 34, String(bodyWeight));
    context.fillText(priceText, priceX, priceY + 22);
  }
  context.textAlign = 'left';
  context.textBaseline = 'alphabetic';
  return canvas;
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Nie udało się wczytać obrazka'));
    image.src = src;
  });
}

export function loadPhoto(file) {
  return loadImage(URL.createObjectURL(file));
}

export function posterFileName(announcement) {
  return `${announcement.slug || 'ogloszenie'}.png`;
}

export function canvasToBlob(canvas) {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}
