// The poster is drawn in the browser on a canvas. Decorative backgrounds are
// static AI art under /art/ — not stick figures, not a photo the owner uploads.

const WIDTH = 1080;
const HEIGHT = 1350;
const { scheduleRows, weeklyDays, weeklyTable, lessonColours } = await import(`/js/when.js${new URL(import.meta.url).search}`);

export const LAYOUTS = {
  pearlapp: { name: "Perła Tapin", bg: "#E8E9EC", ink: "#46566A", soft: "#A3C8D0", art: null, solid: true, relief: true },
  plants: { name: "Rośliny", bg: "#F6F0E6", ink: "#2A2420", soft: "#8A6A58", art: "plants" },
  night: { name: "Wieczór", bg: "#1A2836", ink: "#F4EDE4", soft: "#C9A66B", art: "night" },
  mat: { name: "Na macie", bg: "#F3E8E1", ink: "#1F3347", soft: "#C45C3E", art: "mat" },
  pearl: { name: "Perła", bg: "#F2F8FB", ink: "#344A59", soft: "#92B0C1", art: "pearl", pureArt: true },
  aura: { name: "Aura", bg: "#FBF4FA", ink: "#57435D", soft: "#BB9DBE", art: "aura", pureArt: true },
  reformer: { name: "Reformer", bg: "#F7F3E9", ink: "#344239", soft: "#859480", art: "reformer" },
  pilates: { name: "Pilates", bg: "#FAF0E6", ink: "#273C51", soft: "#B77D67", art: "pilates" },
  mist: { name: "Mgła", bg: "#E8EEF2", ink: "#2A3540", soft: "#6B7C8A", art: null },
  dusk: { name: "Zmierzch", bg: "#2C3340", ink: "#F4EDE4", soft: "#C9A66B", art: null },
  frost: { name: "Szron", bg: "#EEF4F1", ink: "#1F3347", soft: "#5F9E94", art: null },
  sand: { name: "Piasek", bg: "#F3EDE4", ink: "#3A4150", soft: "#8A6A58", art: null },
  peach: { name: "Brzoskwinia", bg: "#FFF1E7", ink: "#563A34", soft: "#D59782", art: null, gradient: ["#FFF1E7", "#EAB4AE"] },
  lavender: { name: "Lawenda", bg: "#F3EEFC", ink: "#453655", soft: "#AA95C4", art: null, gradient: ["#F3EEFC", "#C3B1DD"] },
  sky: { name: "Błękit", bg: "#EAF7FA", ink: "#254656", soft: "#8BBAC8", art: null, gradient: ["#EAF7FA", "#A8CBDD"] },
  solid: { name: "Jednolity", bg: "#F7F7F5", ink: "#3A4150", soft: "#687180", art: null, solid: true },
};

// Public board wallpaper: plain paper, or the same art as poster layouts.
export const BOARD_LOOKS = {
  plain: { name: "Zwykłe tło", bg: "#F7F7F5", art: null },
  plants: { name: "Rośliny", bg: LAYOUTS.plants.bg, art: "plants" },
  night: { name: "Wieczór", bg: LAYOUTS.night.bg, art: "night" },
  mat: { name: "Na macie", bg: LAYOUTS.mat.bg, art: "mat" },
  mist: { name: "Mgła", bg: LAYOUTS.mist.bg, art: null },
  dusk: { name: "Zmierzch", bg: LAYOUTS.dusk.bg, art: null },
  frost: { name: "Szron", bg: LAYOUTS.frost.bg, art: null },
  sand: { name: "Piasek", bg: LAYOUTS.sand.bg, art: null },
};

export function resolveBoardLayout(key) {
  if (BOARD_LOOKS[key]) return key;
  if (LAYOUTS[key]) return key;
  return "plain";
}

const LAYOUT_ALIASES = { jasny: "plants", ciemny: "night", zdjecie: "plants" };

export const COLOURS = {
  turkus: { name: "Turkus", value: "#5F9E94", onIt: "#FFFFFF" },
  szałwia: { name: "Szałwia", value: "#7A9E8E", onIt: "#FFFFFF" },
  mięta: { name: "Mięta", value: "#6BB3A8", onIt: "#FFFFFF" },
  niebieski: { name: "Niebieski", value: "#6B8CAD", onIt: "#FFFFFF" },
  denim: { name: "Denim", value: "#5B7C99", onIt: "#FFFFFF" },
  granat: { name: "Granat", value: "#3A4150", onIt: "#F7F7F5" },
  szary: { name: "Szary", value: "#6B7280", onIt: "#FFFFFF" },
  grafit: { name: "Grafit", value: "#4B5563", onIt: "#FFFFFF" },
  mleko: { name: "Mleko", value: "#E8EEEC", onIt: "#3A4150" },
  krem: { name: "Krem", value: "#F0EBE3", onIt: "#3A4150" },
  wrzos: { name: "Wrzos", value: "#8B7A9E", onIt: "#FFFFFF" },
  śliwka: { name: "Śliwka", value: "#6E5A7A", onIt: "#FFFFFF" },
  ocean: { name: "Ocean", value: "#4A7C8C", onIt: "#FFFFFF" },
  niebo: { name: "Niebo", value: "#7BA3C4", onIt: "#FFFFFF" },
  jade: { name: "Jade", value: "#4F8F7A", onIt: "#FFFFFF" },
  lawenda: { name: "Lawenda", value: "#9B8BB8", onIt: "#FFFFFF" },
  stal: { name: "Stal", value: "#5C6B7A", onIt: "#FFFFFF" },
  kość: { name: "Kość", value: "#F5F2EB", onIt: "#3A4150" },
  atrament: { name: "Atrament", value: "#243447", onIt: "#F7F7F5" },
};

const COLOUR_ALIASES = {
  zielen: "szałwia",
  slonce: "niebieski",
  glina: "turkus",
  piasek: "krem",
  morela: "mięta",
  oliwka: "szałwia",
};

export const DEFAULT_LOOK = { layout: "plants", colour: "turkus" };

export function resolveColour(key) {
  if (/^#[0-9a-f]{6}$/i.test(key)) return key.toUpperCase();
  if (COLOURS[key]) return key;
  return COLOUR_ALIASES[key] || "turkus";
}

export function colourValue(key) {
  const resolved = resolveColour(key);
  return COLOURS[resolved]?.value || resolved;
}

export function contrastInk(hex) {
  const channels = hex.slice(1).match(/.{2}/g).map((part) => {
    const value = parseInt(part, 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722 > 0.179 ? "#18212B" : "#FFFFFF";
}

const artCache = new Map();

export function resolveLayout(key) {
  if (LAYOUTS[key]) return key;
  return LAYOUT_ALIASES[key] || "plants";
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
  for (const paragraph of String(text ?? "").split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      if (context.measureText(word).width > maxWidth) {
        if (line) lines.push(line);
        line = "";
        for (const character of word) {
          if (line && context.measureText(line + character).width > maxWidth) {
            lines.push(line);
            line = "";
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

function drawLines(context, lines, x, y, lineHeight) {
  let cursor = y;
  for (const line of lines) {
    context.fillText(line, x, cursor);
    cursor += lineHeight;
  }
  return cursor;
}

function fitFont(context, text, maxWidth, startSize, minSize, weight = "800") {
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
  if (layoutKey === "night" && (key === "granat" || key === "szary")) {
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
  if (!raw || typeof raw !== "string") return layout.ink;
  if (raw.startsWith("#")) return raw;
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
  const isDark = layout.bg === "#2C3340" || layout.bg === "#1A2836";

  const radial = context.createRadialGradient(cx, cy, 40, cx, cy, Math.max(context.canvas.width, context.canvas.height) * 0.72);
  if (isDark) {
    radial.addColorStop(0, withAlpha("#F4EDE4", 0.14));
    radial.addColorStop(0.45, withAlpha(layout.bg, 0.35));
    radial.addColorStop(1, withAlpha("#0E141C", 0.72));
  } else {
    radial.addColorStop(0, withAlpha("#FFFFFF", 0.55));
    radial.addColorStop(0.4, withAlpha(layout.bg, 0.12));
    radial.addColorStop(1, withAlpha(layout.soft || layout.bg, 0.28));
  }
  context.fillStyle = radial;
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);

  const edge = context.createLinearGradient(0, 0, 0, context.canvas.height);
  if (isDark) {
    edge.addColorStop(0, withAlpha("#0E141C", 0.55));
    edge.addColorStop(0.28, withAlpha(layout.bg, 0.2));
    edge.addColorStop(0.65, withAlpha(layout.bg, 0.28));
    edge.addColorStop(1, withAlpha("#0E141C", 0.7));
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
  if (layout.relief && !artImage) {
    pearlPlate(context, 58, 58, context.canvas.width - 116, context.canvas.height - 116, 66, layout.bg);
    return;
  }
  if (layout.solid && !artImage) return;
  if (layout.gradient && !artImage) {
    const gradient = context.createLinearGradient(0, 0, context.canvas.width, context.canvas.height);
    gradient.addColorStop(0, layout.gradient[0]);
    gradient.addColorStop(1, layout.gradient[1]);
    context.fillStyle = gradient;
    context.fillRect(0, 0, context.canvas.width, context.canvas.height);
    return;
  }

  if (artImage) {
    // Cover the poster, then wash the middle so title stays readable.
    const scale = Math.max(context.canvas.width / artImage.width, context.canvas.height / artImage.height);
    const drawWidth = artImage.width * scale;
    const drawHeight = artImage.height * scale;
    context.globalAlpha = layout.pureArt ? 1 : layout.art === "night" ? 0.9 : 0.55;
    context.drawImage(artImage, (context.canvas.width - drawWidth) / 2, (context.canvas.height - drawHeight) / 2, drawWidth, drawHeight);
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
  const value = hex.replace("#", "");
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

export function drawPoster(canvas, announcement, studioName, look = DEFAULT_LOOK, options = {}) {
  const calendarMode = announcement.scheduleStyle === "calendar" && weeklyDays(announcement).length > 0;
  if (calendarMode) {
    announcement = { ...announcement, backgroundColour: "#FFFFFF", headingColour: "#293447", priceMode: "text" };
    options = { ...options, inkColour: "#39465A", priceMode: "text", artImage: null, customArt: null };
  }
  const layoutKey = resolveLayout(look.layout);
  const backgroundColour = announcement.backgroundColour || look.backgroundColour || "";
  const layout = /^#[0-9a-f]{6}$/i.test(backgroundColour)
    ? { ...LAYOUTS[layoutKey], bg: backgroundColour, ink: contrastInk(backgroundColour), solid: true }
    : LAYOUTS[layoutKey];
  const circle = circleColours(layoutKey, look.colour);
  if (layout.relief) {circle.fill="#BDD6E1";circle.text="#355969";}
  const ink = resolveInkColour(options, layout);
  const headingInk = announcement.headingColour ? colourValue(announcement.headingColour) : ink;
  const headingWeight = announcement.headingBold === false ? 400 : 800;
  const bodyWeight = announcement.bodyBold === false ? 400 : 700;
  const priceText = options.priceText || announcement.price || "";
  const priceMode = options.priceMode || announcement.priceMode || "circle";
  const artImage = options.artImage || options.customArt || null;
  const week = weeklyDays(announcement);
  const tableMode = week.length > 0 && ["table", "calendar"].includes(announcement.scheduleStyle);
  const posterWidth = tableMode ? 1800 : WIDTH;
  const margin = 100;
  const maxWidth = posterWidth - margin * 2;
  const cx = posterWidth / 2;
  canvas.width = posterWidth;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d");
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
  const add = (text, { size = 40, weight = bodyWeight, heading = false, gap = 20, lineHeight = 58, align = "center" } = {}) => {
    if (!String(text || "").trim()) return;
    const font = `${heading ? headingWeight : weight} ${size}px Manrope, sans-serif`;
    context.font = font;
    const lines = wrap(context, text, maxWidth);
    blocks.push({ lines, y, font, lineHeight, align, colour: heading ? headingInk : ink });
    y += lines.length * lineHeight + gap;
  };
  add(studioName, { size: 36, heading: true, lineHeight: 48, gap: 28 });
  context.font = `${headingWeight} 76px Manrope, sans-serif`;
  const titleSize = wrap(context, announcement.title, maxWidth).length > 2 ? 64 : 76;
  add(announcement.title, { size: titleSize, heading: true, lineHeight: Math.round(titleSize * 1.18), gap: 40 });
  add(announcement.body, { size: 40, lineHeight: 60, gap: 36 });

  const rows = scheduleRows(announcement);
  if (rows.length || announcement.whenText) {
    add("KIEDY", { size: 34, heading: true, lineHeight: 46, gap: 18 });
    const cellText = (text, x, top, width, size, heading, colour) => {
      const font = `${heading ? headingWeight : bodyWeight} ${size}px Manrope, sans-serif`;
      context.font = font;
      const lines = wrap(context, text, width);
      const lineHeight = Math.round(size * 1.4);
      blocks.push({ lines, y: top, x, font, lineHeight, align: "left", colour: colour || (heading ? headingInk : ink) });
      return top + lines.length * lineHeight;
    };
    if (tableMode) {
      const table = weeklyTable(announcement);
      const hourWidth = 170;
      const width = (maxWidth - hourWidth) / 7;
      const top = y - 36;
      let headerBottom = cellText("Godzina", margin + 12, y, hourWidth - 24, 24, true);
      table.days.forEach((day, index) => {
        headerBottom = Math.max(headerBottom, cellText(day, margin + hourWidth + index * width + 14, y, width - 28, 26, true));
      });
      y = headerBottom + 22;
      rules.push({ x: margin, y, width: maxWidth, height: 2 });
      for (const row of table.rows) {
        const rowTop = y + 38;
        let bottom = cellText(row.time, margin + 12, rowTop, hourWidth - 24, 28, false);
        row.cells.forEach((slots, index) => {
          let cursor = rowTop;
          const x = margin + hourWidth + index * width + 14;
          for (const slot of slots) {
            const colours = calendarMode ? lessonColours(slot) : { ink: headingInk };
            const boxTop = cursor - 26;
            cursor = cellText(slot.title || slot.time, x + 12, cursor + 8, width - 52, 28, true, colours.ink);
            if (slot.minutes) cursor = cellText(`${slot.minutes} min`, x + 12, cursor + 6, width - 52, 25, false, colours.ink);
            if (calendarMode) lessonBoxes.push({ x, y: boxTop, width: width - 28, height: cursor - boxTop + 8, ...colours });
            cursor += 36;
          }
          bottom = Math.max(bottom, cursor);
        });
        y = bottom + 22;
        rules.push({ x: margin, y, width: maxWidth, height: 1 });
      }
      for (let column = 0; column <= 7; column++) {
        rules.push({ x: margin + hourWidth + column * width, y: top, width: 1, height: y - top });
      }
      y += 50;
    } else if (week.length) {
      for (const day of week) {
        const top = y;
        const labelBottom = cellText(day.label, margin, top, 260, 34, true);
        let cursor = top;
        for (const slot of day.slots) {
          const timeBottom = cellText(slot.time, margin + 292, cursor, 140, 36, false);
          let detailBottom = cellText(slot.title, margin + 456, cursor, maxWidth - 456, 36, true);
          if (slot.minutes) detailBottom = cellText(`${slot.minutes} min`, margin + 456, detailBottom + 4, maxWidth - 456, 30, false);
          cursor = Math.max(timeBottom, detailBottom) + 24;
        }
        y = Math.max(labelBottom, cursor) + 10;
        rules.push({ x: margin, y, width: maxWidth, height: 1 });
        y += 46;
      }
    } else if (rows.length) {
      for (const row of rows) {
        add(row.heading, { size: 42, heading: true, lineHeight: 56, gap: 4, align: "left" });
        add(row.detail, { size: 40, lineHeight: 54, gap: 30, align: "left" });
      }
    } else {
      for (const row of String(announcement.whenText).split("\n")) {
        add(row, { size: 42, lineHeight: 58, gap: 24 });
      }
    }
  }
  if (announcement.signupsUntil && announcement.signupsEnabled !== false) {
    add("ZAPISY DO", { size: 34, heading: true, lineHeight: 46, gap: 10 });
    add(options.deadlineText || announcement.signupsUntil, { gap: 30 });
  }
  if (priceText && priceMode === "text") {
    add("KOSZT", { size: 34, heading: true, lineHeight: 46, gap: 10 });
    add(priceText, { size: 48, lineHeight: 64, gap: 0 });
  }
  const badgeReserve = priceText && priceMode !== "text" ? 360 : 0;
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

  if (layout.relief) {
    for (const block of blocks) {
      if (block.lines.length === 1 && ["KIEDY", "KOSZT", "ZAPISY DO"].includes(block.lines[0])) {
        const width = block.lines[0] === "ZAPISY DO" ? 280 : 205;
        pearlPlate(context, cx-width/2, block.y-36, width, 52, 26, "#C2DCE1", 7);
      }
    }
  }
  if (logoBox) drawStudioLogo(context, options.logo, logoBox.x, logoBox.top, logoBox.size);
  context.fillStyle = ink;
  context.textBaseline = "alphabetic";
  for (const block of blocks) {
    context.font = block.font;
    context.fillStyle = block.colour;
    context.textAlign = block.align;
    drawLines(context, block.lines, block.x ?? (block.align === "left" ? margin : cx), block.y, block.lineHeight);
  }
  if (badgeReserve) {
    const radius = 140;
    const priceX = posterWidth - margin - radius;
    const priceY = canvas.height - margin - radius;
    if(layout.relief) pearlPlate(context,priceX-radius,priceY-radius,radius*2,radius*2,radius,circle.fill,13);
    context.fillStyle = circle.fill;
    context.beginPath();
    context.arc(priceX, priceY, radius, 0, Math.PI * 2);
    context.fill();
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillStyle = circle.text;
    context.font = `${headingWeight} 30px Manrope, sans-serif`;
    context.fillText("KOSZT", priceX, priceY - 42);
    fitFont(context, priceText, radius * 1.55, 64, 34, String(bodyWeight));
    context.fillText(priceText, priceX, priceY + 22);
  }
  context.textAlign = "left";
  context.textBaseline = "alphabetic";
  return canvas;
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Nie udało się wczytać obrazka"));
    image.src = src;
  });
}

export function loadPhoto(file) {
  return loadImage(URL.createObjectURL(file));
}

export function posterFileName(announcement) {
  return `${announcement.slug || "ogloszenie"}.png`;
}

export function canvasToBlob(canvas) {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}


// Soft raised canvas surfaces scale to the measured poster height.
function pearlPlate(context,x,y,width,height,radius,fill,blur=22) {
  const shape=()=>{context.beginPath();context.roundRect(x,y,width,height,radius);};
  context.save();
  context.fillStyle=fill;
  context.shadowBlur=blur;context.shadowOffsetX=blur*.55;context.shadowOffsetY=blur*.65;context.shadowColor='#BDC7D1';shape();context.fill();
  context.shadowOffsetX=-blur*.5;context.shadowOffsetY=-blur*.5;context.shadowColor='#FFFFFF';shape();context.fill();
  context.shadowBlur=0;context.shadowOffsetX=0;context.shadowOffsetY=0;
  context.strokeStyle='#FFFFFFB0';context.lineWidth=2;shape();context.stroke();
  context.restore();
}
