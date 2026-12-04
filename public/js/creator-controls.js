const version = new URL(import.meta.url).search;
const { el } = await import(`./dom.js${version}`);
const { attachPosterLink } = await import(`./content-link.js${version}`);
const {
  COLOURS,
  DEFAULT_LOOK,
  LAYOUTS,
  colourValue,
  drawPoster,
  loadArt,
  loadImage,
  loadPosterFonts,
  resolveLayout,
} = await import(`./poster.js${version}`);
const { formatDate } = await import(`./dates.js${version}`);
const { formatPrice } = await import(`./price.js${version}`);

export function field(id, label, value, opts = {}) {
  const input = opts.multiline
    ? el('textarea', { id, className: 'fld', maxLength: opts.max ?? 1000 }, value ?? '')
    : el('input', {
        id,
        className: 'fld',
        type: opts.type ?? 'text',
        value: value ?? '',
        maxLength: opts.max ?? 200,
        placeholder: opts.placeholder ?? '',
        required: opts.required ?? false,
        min: opts.min,
      });
  return [el('label', { className: 'lbl', htmlFor: id }, label), input];
}

export function check(id, label, checked) {
  return el(
    'label',
    { className: 'check' },
    el('input', { id, type: 'checkbox', checked: Boolean(checked) }),
    label
  );
}

function layoutThumb(key, on, onPick) {
  const layout = LAYOUTS[key];
  const pane = el(
    'div',
    { className: 'pane' },
    el('span', { className: 'bar' }),
    el('span', { className: 'bar small' }),
    el('span', { className: 'dot' })
  );
  if (layout.gradient || layout.solid) {
    pane.style.background = layout.gradient
      ? `linear-gradient(135deg, ${layout.gradient.join(', ')})`
      : layout.bg;
    pane.style.color = layout.ink;
  }
  if (layout.art) {
    pane.style.backgroundImage = `url("/art/art-${layout.art}.png")`;
    pane.style.backgroundSize = 'cover';
    pane.style.backgroundPosition = 'center';
  }
  return el(
    'button',
    { className: `thumb ${key}${on ? ' on' : ''}`, type: 'button', onClick: () => onPick(key) },
    pane,
    el('span', { className: 'name' }, layout.name),
    el(
      'span',
      { className: 'kind' },
      layout.art ? 'Ilustracja' : layout.solid ? 'Kolor' : 'Gradient'
    )
  );
}

function normaliseLook(source = {}) {
  return {
    layout: resolveLayout(source.layout),
    colour: source.colour || DEFAULT_LOOK.colour,
    priceMode: source.priceMode === 'text' ? 'text' : 'circle',
    inkColour: source.inkColour || '',
    linkColour: source.linkColour || '',
    scheduleStyle: ['table', 'calendar'].includes(source.scheduleStyle)
      ? source.scheduleStyle
      : 'agenda',
    headingColour: source.headingColour || '',
    headingBold: source.headingBold !== false,
    bodyBold: source.bodyBold !== false,
    titleAlign: source.titleAlign === 'left' ? 'left' : 'center',
    bodyAlign: source.bodyAlign === 'center' ? 'center' : 'left',
    titleSize: ['small', 'large'].includes(source.titleSize) ? source.titleSize : 'medium',
    bodySize: ['small', 'large'].includes(source.bodySize) ? source.bodySize : 'medium',
    titleItalic: source.titleItalic === true,
    bodyItalic: source.bodyItalic === true,
    backgroundColour: source.backgroundColour || '',
    customArt: source.customArt || '',
  };
}

async function wallpaperDataUrl(file) {
  if (!file || !file.size) throw new Error('Nie wybrano pliku.');
  const name = String(file.name || '').toLowerCase();
  const type = String(file.type || '').toLowerCase();
  if (
    name.endsWith('.heic') ||
    name.endsWith('.heif') ||
    type.includes('heic') ||
    type.includes('heif')
  ) {
    throw new Error(
      'HEIC nie działa tutaj. Na iPhonie wybierz „Najbardziej kompatybilny” albo zapisz jako JPG.'
    );
  }
  if (type && !type.startsWith('image/')) {
    throw new Error('To nie jest obrazek. Wgraj JPG, PNG albo WebP.');
  }
  if (!type && !/\.(jpe?g|png|webp)$/i.test(name)) {
    throw new Error('Wgraj JPG, PNG albo WebP.');
  }

  let image;
  const objectUrl = URL.createObjectURL(file);
  try {
    image = await loadImage(objectUrl);
  } catch (error) {
    console.error(error);
    throw new Error('Nie udało się odczytać obrazka. Spróbuj zwykłego JPG albo PNG.', {
      cause: error,
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
  if (!image?.width || !image?.height) {
    throw new Error('Plik jest pusty albo uszkodzony.');
  }

  const maxSide = 900;
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext('2d');
  context.fillStyle = '#F7F7F5';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  for (const quality of [0.72, 0.58, 0.45, 0.32, 0.22]) {
    const data = canvas.toDataURL('image/jpeg', quality);
    if (data.length <= 80000) return data;
  }
  throw new Error('Plik jest za duży — wgraj mniejszy JPG albo PNG.');
}

export function createLookPickers(initialLook, { onChange, paged = false }) {
  let look = normaliseLook(initialLook);
  let layoutPage = Math.floor(Object.keys(LAYOUTS).indexOf(look.layout) / 6);
  let artPending = Promise.resolve();
  const thumbs = el('div', { className: 'thumbs' });
  const layoutCount = el('span', { className: 'schedule-page-count', 'aria-live': 'polite' });
  const previousLayouts = el(
    'button',
    {
      className: 'btn second',
      type: 'button',
      'aria-label': 'Poprzednie tła',
      onClick: () => {
        layoutPage--;
        render();
      },
    },
    '‹'
  );
  const nextLayouts = el(
    'button',
    {
      className: 'btn second',
      type: 'button',
      'aria-label': 'Następne tła',
      onClick: () => {
        layoutPage++;
        render();
      },
    },
    '›'
  );
  const layoutPager = el(
    'div',
    { className: 'schedule-pagination' },
    previousLayouts,
    layoutCount,
    nextLayouts
  );
  const swatches = el('div', { className: 'swatches' });
  const inkSwatches = el('div', { className: 'swatches ink-swatches' });
  const priceModes = el('div', {
    className: 'mode-toggle',
    role: 'group',
    'aria-label': 'Sposób ceny',
  });
  const customArtNote = el('p', { className: 'empty custom-art-note' });
  const fileInput = el('input', {
    type: 'file',
    accept: 'image/*',
    className: 'file-input',
    hidden: true,
  });
  const pickArt = el('button', { className: 'btn third', type: 'button' }, 'Własna tapeta');
  const clearArt = el('button', { className: 'btn third', type: 'button' }, 'Usuń tapetę');
  const customArtRow = el(
    'div',
    { className: 'custom-art-row' },
    pickArt,
    clearArt,
    fileInput,
    customArtNote
  );
  const palette = ['turkus', 'granat', 'lawenda', 'śliwka', 'krem', 'grafit'];
  const paletteEntries = (selected) =>
    [...new Set([...palette, ...(COLOURS[selected] ? [selected] : [])])].map((key) => [
      key,
      COLOURS[key],
    ]);
  const customColour = el('input', { type: 'color', 'aria-label': 'Własny kolor ceny' });
  const customInk = el('input', { type: 'color', 'aria-label': 'Własny kolor tekstu' });
  const linkColour = el('input', { type: 'color', 'aria-label': 'Kolor napisu linku' });
  const headingColour = el('input', { type: 'color', 'aria-label': 'Kolor nagłówków' });
  const headingBold = el('input', { type: 'checkbox' });
  const bodyBold = el('input', { type: 'checkbox' });
  const titleItalic = el('input', { type: 'checkbox' });
  const bodyItalic = el('input', { type: 'checkbox' });
  const sizeControls = {};
  const sizePicker = (key, label) => {
    const buttons = ['small', 'medium', 'large'].map((value, index) =>
      el(
        'button',
        {
          type: 'button',
          'aria-pressed': 'false',
          onClick: () => setLook({ [key]: value }),
        },
        ['Mały', 'Średni', 'Duży'][index]
      )
    );
    sizeControls[key] = buttons;
    return el(
      'div',
      { className: 'text-size-picker', role: 'group', 'aria-label': label },
      buttons
    );
  };
  const alignmentControls = {};
  const alignmentPicker = (key, label) => {
    const buttons = ['left', 'center'].map((value, index) =>
      el(
        'button',
        {
          type: 'button',
          'aria-pressed': 'false',
          onClick: () => setLook({ [key]: value }),
        },
        ['Do lewej', 'Środek'][index]
      )
    );
    alignmentControls[key] = buttons;
    return el(
      'div',
      { className: 'text-size-picker', role: 'group', 'aria-label': label },
      buttons
    );
  };
  const titleAlignment = alignmentPicker('titleAlign', 'Wyrównanie tytułu');
  const bodyAlignment = alignmentPicker('bodyAlign', 'Wyrównanie opisu');
  const titleSizes = sizePicker('titleSize', 'Wielkość tytułu');
  const bodySizes = sizePicker('bodySize', 'Wielkość opisu');
  const customBackground = el('input', { type: 'color', 'aria-label': 'Własny kolor tła' });

  const setLook = (patch) => {
    look = normaliseLook({ ...look, ...patch });
    render();
    onChange(look);
  };

  const syncCustomNote = () => {
    customArtNote.textContent = look.customArt
      ? 'Własna tapeta włączona.'
      : 'Bez własnej tapety — layout z listy.';
    clearArt.disabled = !look.customArt;
  };

  const render = () => {
    customColour.value = colourValue(look.colour);
    customBackground.value = look.backgroundColour || LAYOUTS[look.layout].bg;
    customInk.value = look.inkColour ? colourValue(look.inkColour) : LAYOUTS[look.layout].ink;
    linkColour.value = look.linkColour || customInk.value;
    headingColour.value = look.headingColour ? colourValue(look.headingColour) : customInk.value;
    headingBold.checked = look.headingBold;
    bodyBold.checked = look.bodyBold;
    titleItalic.checked = look.titleItalic;
    bodyItalic.checked = look.bodyItalic;
    for (const [key, buttons] of Object.entries(sizeControls)) {
      buttons.forEach((button, index) =>
        button.setAttribute(
          'aria-pressed',
          String(look[key] === ['small', 'medium', 'large'][index])
        )
      );
    }
    for (const [key, buttons] of Object.entries(alignmentControls)) {
      buttons.forEach((button, index) =>
        button.setAttribute('aria-pressed', String(look[key] === ['left', 'center'][index]))
      );
    }
    thumbs.replaceChildren(
      ...Object.keys(LAYOUTS)
        .filter((key, index) => !paged || Math.floor(index / 6) === layoutPage)
        .map((key) =>
          layoutThumb(key, key === look.layout, (picked) =>
            setLook({ layout: picked, backgroundColour: '', customArt: '' })
          )
        )
    );
    layoutCount.textContent = `${layoutPage + 1} z ${Math.ceil(Object.keys(LAYOUTS).length / 6)}`;
    previousLayouts.disabled = layoutPage === 0;
    nextLayouts.disabled = layoutPage >= Math.ceil(Object.keys(LAYOUTS).length / 6) - 1;
    swatches.replaceChildren(
      ...paletteEntries(look.colour).map(([key, colour]) =>
        el('button', {
          className: `swatch${key === look.colour ? ' on' : ''}`,
          type: 'button',
          title: colour.name,
          'aria-label': colour.name,
          'aria-pressed': String(key === look.colour),
          style: `background:${colour.value}`,
          onClick: () => setLook({ colour: key }),
        })
      )
    );
    inkSwatches.replaceChildren(
      el(
        'button',
        {
          className: `swatch ink-auto${!look.inkColour ? ' on' : ''}`,
          type: 'button',
          title: 'Auto (domyślny kolor layoutu)',
          onClick: () => setLook({ inkColour: '' }),
        },
        'A'
      ),
      ...paletteEntries(look.inkColour).map(([key, colour]) =>
        el('button', {
          className: `swatch${key === look.inkColour ? ' on' : ''}`,
          type: 'button',
          title: colour.name,
          'aria-label': colour.name,
          'aria-pressed': String(key === look.inkColour),
          style: `background:${colour.value}`,
          onClick: () => setLook({ inkColour: key }),
        })
      )
    );
    priceModes.replaceChildren(
      el(
        'button',
        {
          className: `mode-btn${look.priceMode !== 'text' ? ' on' : ''}`,
          type: 'button',
          onClick: () => setLook({ priceMode: 'circle' }),
        },
        'Cena jako kółko'
      ),
      el(
        'button',
        {
          className: `mode-btn${look.priceMode === 'text' ? ' on' : ''}`,
          type: 'button',
          onClick: () => setLook({ priceMode: 'text' }),
        },
        'Cena w tekście'
      )
    );
    syncCustomNote();
  };

  pickArt.addEventListener('click', () => fileInput.click());
  customColour.addEventListener('input', () => setLook({ colour: customColour.value }));
  customInk.addEventListener('input', () => setLook({ inkColour: customInk.value }));
  linkColour.addEventListener('input', () => setLook({ linkColour: linkColour.value }));
  headingColour.addEventListener('input', () => setLook({ headingColour: headingColour.value }));
  headingBold.addEventListener('change', () => setLook({ headingBold: headingBold.checked }));
  bodyBold.addEventListener('change', () => setLook({ bodyBold: bodyBold.checked }));
  titleItalic.addEventListener('change', () => setLook({ titleItalic: titleItalic.checked }));
  bodyItalic.addEventListener('change', () => setLook({ bodyItalic: bodyItalic.checked }));
  customBackground.addEventListener('input', () =>
    setLook({ backgroundColour: customBackground.value, layout: 'solid', customArt: '' })
  );
  clearArt.addEventListener('click', () => setLook({ customArt: '' }));
  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;
    pickArt.disabled = true;
    artPending = (async () => {
      try {
        const data = await wallpaperDataUrl(file);
        setLook({ customArt: data, backgroundColour: '' });
      } catch (error) {
        console.error(error);
        customArtNote.textContent = error?.message || 'Nie udało się wczytać tapety.';
      } finally {
        pickArt.disabled = false;
      }
    })();
  });

  const controls = el('div', { className: 'look-controls' });
  const tabs = el('div', {
    className: 'look-tabs',
    role: 'tablist',
    'aria-label': 'Wygląd plakatu',
  });
  const sections = [
    {
      key: 'background',
      label: 'Tło',
      nodes: [
        thumbs,
        el('label', { className: 'custom-colour' }, 'Własny kolor tła', customBackground),
        customArtRow,
      ],
    },
    {
      key: 'text',
      label: 'Tekst',
      nodes: [
        el(
          'fieldset',
          { className: 'type-settings' },
          el('legend', {}, 'Nagłówki'),
          titleSizes,
          titleAlignment,
          el('label', { className: 'check' }, titleItalic, 'Pochylenie tytułu'),
          el('label', { className: 'custom-colour' }, 'Kolor nagłówków', headingColour),
          el('label', { className: 'check' }, headingBold, 'Pogrubienie nagłówków'),
          el(
            'button',
            {
              className: 'btn third',
              type: 'button',
              onClick: () => setLook({ headingColour: '' }),
            },
            'Kolor jak treść'
          )
        ),
        el(
          'fieldset',
          { className: 'type-settings' },
          el('legend', {}, 'Treść'),
          bodySizes,
          bodyAlignment,
          el('label', { className: 'check' }, bodyItalic, 'Pochylenie opisu'),
          inkSwatches,
          el('label', { className: 'custom-colour' }, 'Własny kolor treści', customInk),
          el('label', { className: 'check' }, bodyBold, 'Pogrubienie treści')
        ),
      ],
    },
    {
      key: 'link',
      label: 'Link',
      nodes: [
        el('label', { className: 'custom-colour' }, 'Kolor napisu linku', linkColour),
        el(
          'button',
          { className: 'btn third', type: 'button', onClick: () => setLook({ linkColour: '' }) },
          'Kolor jak opis'
        ),
      ],
    },
    {
      key: 'price',
      label: 'Cena',
      nodes: [
        priceModes,
        swatches,
        el('label', { className: 'custom-colour' }, 'Własny kolor ceny', customColour),
      ],
    },
  ];
  if (paged) {
    const background = sections[0];
    const text = sections[1];
    const wallpaper = { key: 'wallpaper', label: 'Tapeta', nodes: background.nodes.slice(1) };
    background.nodes = [thumbs, layoutPager];
    const body = { key: 'body', label: 'Treść', nodes: [text.nodes[1]] };
    text.label = 'Nagłówki';
    text.nodes = [text.nodes[0]];
    sections.splice(1, 0, wallpaper);
    sections.splice(3, 0, body);
  }
  const panels = sections.map((section, index) =>
    el(
      'div',
      {
        id: `look-panel-${section.key}`,
        className: 'look-panel',
        role: 'tabpanel',
        'aria-labelledby': `look-tab-${section.key}`,
        hidden: index !== 0,
      },
      section.nodes
    )
  );
  const selectTab = (index) => {
    [...tabs.children].forEach((tab, item) => {
      tab.setAttribute('aria-selected', String(item === index));
      tab.tabIndex = item === index ? 0 : -1;
      panels[item].hidden = item !== index;
    });
  };
  sections.forEach((section, index) =>
    tabs.append(
      el(
        'button',
        {
          id: `look-tab-${section.key}`,
          type: 'button',
          role: 'tab',
          tabIndex: index === 0 ? 0 : -1,
          'aria-controls': `look-panel-${section.key}`,
          'aria-selected': String(index === 0),
          onClick: () => selectTab(index),
          onKeydown: (event) => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
            event.preventDefault();
            const next =
              event.key === 'Home'
                ? 0
                : event.key === 'End'
                  ? sections.length - 1
                  : (index + (event.key === 'ArrowRight' ? 1 : sections.length - 1)) %
                    sections.length;
            selectTab(next);
            tabs.children[next].focus();
          },
        },
        section.label
      )
    )
  );
  controls.append(tabs, ...panels);
  render();
  return {
    getLook: () => look,
    ready: () => artPending,
    setLook,
    render,
    nodes: {
      controls,
      thumbs,
      swatches,
      inkLabel: el('label', { className: 'lbl' }, 'Kolor tekstu'),
      inkSwatches,
      priceLabel: el('label', { className: 'lbl' }, 'Cena na plakacie'),
      priceModes,
      customLabel: el('label', { className: 'lbl' }, 'Tapeta'),
      customArtRow,
      colourLabel: el('label', { className: 'lbl' }, 'Kolor ceny'),
      layoutLabel: el('label', { className: 'lbl' }, 'Układ'),
    },
  };
}

export function createLivePoster({ canvas, mirrors = [], getStudio, getFields }) {
  const renderedCanvas = document.createElement('canvas');
  let logo = null;
  let customImage = null;
  let customKey = '';
  let timer = 0;
  let generation = 0;

  const redraw = async () => {
    const mine = ++generation;
    await loadPosterFonts();
    const studioInfo = getStudio() || {};
    const fields = getFields();
    if (!logo && studioInfo.logoData) {
      try {
        logo = await loadImage(studioInfo.logoData);
      } catch (error) {
        console.error(error);
        logo = null;
      }
    }

    let artImage;
    if (fields.customArt) {
      if (fields.customArt !== customKey) {
        customKey = fields.customArt;
        try {
          customImage = await loadImage(fields.customArt);
        } catch (error) {
          console.error(error);
          customImage = null;
        }
      }
      artImage = customImage;
    } else {
      customKey = '';
      artImage = await loadArt(fields.layout);
    }
    if (mine !== generation) return;

    const logoScale = Number(studioInfo.logoScale);
    drawPoster(
      renderedCanvas,
      fields,
      studioInfo.name || '',
      { layout: fields.layout, colour: fields.colour },
      {
        logo,
        artImage,
        priceMode: fields.priceMode === 'text' ? 'text' : 'circle',
        inkColour: fields.inkColour || '',
        deadlineText: fields.signupsUntil ? formatDate(fields.signupsUntil) : '',
        priceText: formatPrice(fields.price),
        logoScale: Number.isFinite(logoScale) ? logoScale : undefined,
        logoOffsetX: studioInfo.logoOffsetX,
        logoOffsetY: studioInfo.logoOffsetY,
      }
    );
    // The look editor and final preview display the same completed render.
    for (const target of [canvas, ...mirrors]) {
      if (target.width !== renderedCanvas.width) target.width = renderedCanvas.width;
      if (target.height !== renderedCanvas.height) target.height = renderedCanvas.height;
      const context = target.getContext('2d');
      context.clearRect(0, 0, target.width, target.height);
      context.drawImage(renderedCanvas, 0, 0);
      target.posterLinkBox = renderedCanvas.posterLinkBox;
      attachPosterLink(target, fields);
    }
    // Font faces load per unicode range, so drawing Polish letters can start a
    // load that ends after this draw. Draw again once those faces have arrived.
    if (document.fonts.status === 'loading') {
      document.fonts.ready.then(() => {
        if (canvas.isConnected) schedule();
      });
    }
  };

  const schedule = () => {
    generation++;
    clearTimeout(timer);
    timer = setTimeout(() => {
      redraw().catch((error) => console.error(error));
    }, 200);
  };

  return { redraw, schedule };
}
