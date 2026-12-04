const version = new URL(import.meta.url).search;
const { el, linkLine } = await import(`./dom.js${version}`);
const { field, check, createLookPickers, createLivePoster } = await import(
  `./creator-controls.js${version}`
);
const { createScheduleEditor } = await import(`./schedule-editor.js${version}`);
const { DEFAULT_LOOK } = await import(`./poster.js${version}`);
const { SIGNUP_DEFAULTS } = await import(`./studio.js${version}`);
const { boardFullMessage } = await import(`./dates.js${version}`);
const { contentLink, safeLink } = await import(`./content-link.js${version}`);
const { contentActions } = await import(`./content-actions.js${version}`);
const { createCreatorSteps } = await import(`./creator-steps.js${version}`);
const { composeWhenText, parseSlots, slotsToJson, assignLessonColours } = await import(
  `./when.js${version}`
);
const { createPriceEditor } = await import(`./price-editor.js${version}`);

export function screenNew({
  existing,
  draft,
  todayIso,
  savedDraft,
  onAutoSave,
  onSave,
  onWhatsApp,
  onPoster,
  canPublish = true,
  studio = null,
}) {
  const source = {
    ...SIGNUP_DEFAULTS,
    ...DEFAULT_LOOK,
    ...(draft ?? {}),
    ...(existing ?? {}),
    ...(savedDraft?.fields ?? {}),
  };
  if (draft && !existing && !savedDraft) {
    source.signupsUntil = '';
    source.visibility = 'live';
  }
  let slots = assignLessonColours(parseSlots(source));

  const form = el('form', { className: 'screen', noValidate: false });
  const status = el('p', { className: 'note', hidden: true });
  const slotsBox = el('div', { className: 'slots' });
  const previewCanvas = el('canvas');
  const previewBox = el('div', { className: 'preview live-preview' }, previewCanvas);
  const lookPreviewCanvas = el('canvas', { role: 'img', 'aria-label': 'Podgląd plakatu na żywo' });
  const lookPreview = el(
    'div',
    { className: 'creator-look-preview' },
    el('div', { className: 'preview live-preview' }, lookPreviewCanvas)
  );
  const titleInput = el('input', {
    id: 'f-title',
    className: 'fld',
    type: 'text',
    value: source.title ?? '',
    maxLength: 200,
    placeholder: 'np. Warsztat oddechu',
  });
  const bodyInput = el(
    'textarea',
    { id: 'f-body', className: 'fld', maxLength: 1000 },
    source.body ?? ''
  );
  let live = { schedule() {}, redraw: async () => {} };
  const prices = createPriceEditor(source, () => live.schedule());
  const lookEditor = createLookPickers(source, {
    onChange: () => live.schedule(),
    paged: true,
  });

  const signupToggle = el('input', {
    id: 'f-signups',
    type: 'checkbox',
    checked: source.signupsEnabled !== false,
  });

  const read = (visibility) => {
    const composed = composeWhenText(slots);
    const nextVisibility = visibility || 'live';
    const look = lookEditor.getLook();
    return {
      title: form.querySelector('#f-title').value,
      whenText: composed || (!source.whenSlots ? source.whenText : '') || '',
      whenSlots: slotsToJson(slots),
      scheduleState: schedule.getState(),
      body: form.querySelector('#f-body').value,
      ...prices.read(),
      signupsUntil: form.querySelector('#f-until')?.value || '',
      signupsEnabled: signupToggle.checked,
      buttonText: form.querySelector('#f-button')?.value || '',
      declineText: form.querySelector('#f-decline')?.value || '',
      askName: form.querySelector('#f-askname')?.checked !== false,
      doneText: form.querySelector('#f-done')?.value || '',
      layout: look.layout,
      colour: look.colour,
      priceMode: look.priceMode,
      inkColour: look.inkColour,
      linkColour: look.linkColour,
      backgroundColour: look.backgroundColour,
      scheduleStyle: ['table', 'calendar'].includes(look.scheduleStyle)
        ? look.scheduleStyle
        : 'agenda',
      headingColour: look.headingColour,
      headingBold: look.headingBold,
      bodyBold: look.bodyBold,
      titleAlign: look.titleAlign,
      bodyAlign: look.bodyAlign,
      titleSize: look.titleSize,
      bodySize: look.bodySize,
      titleItalic: look.titleItalic,
      bodyItalic: look.bodyItalic,
      linkUrl: form.querySelector('#f-link-url').value,
      linkLabel: form.querySelector('#f-link-label').value,
      customArt: look.customArt,
      visibility: nextVisibility,
    };
  };

  live = createLivePoster({
    canvas: previewCanvas,
    mirrors: [lookPreviewCanvas],
    getStudio: () => studio,
    getFields: () => read(),
  });

  const schedule = createScheduleEditor(
    slotsBox,
    () => slots,
    (next) => {
      slots = next;
    },
    lookEditor,
    () => live.schedule(),
    { paged: true, savedState: source.scheduleState }
  );

  const signupFields = el(
    'details',
    { className: 'signup-options' },
    el('summary', {}, 'Edytuj ankietę'),
    field('f-button', 'Napis na przycisku „tak”', source.buttonText, { max: 30 }),
    field('f-decline', 'Napis na przycisku „nie”', source.declineText, { max: 30 }),
    check('f-askname', 'Poproś klientkę o imię', source.askName !== false),
    field('f-done', 'Tekst po kliknięciu', source.doneText, { max: 80 })
  );
  const syncSignup = () => {
    signupFields.hidden = !signupToggle.checked;
  };
  signupToggle.addEventListener('change', syncSignup);
  syncSignup();

  for (const input of [titleInput, bodyInput]) {
    input.addEventListener('input', () => live.schedule());
  }

  async function submit(action) {
    if (wizard.isSaving() || !wizard.validate()) return;
    actions.node.before(status);
    if (action !== 'download' && !canPublish) {
      status.className = 'note bad';
      status.textContent = boardFullMessage();
      status.hidden = false;
      return;
    }
    status.hidden = true;
    wizard.setBusy(true);
    try {
      await lookEditor.ready();
      if (action === 'publish') await onWhatsApp(read());
      else if (action === 'download') await onPoster(read());
      else {
        await onSave(read(), wizard.current());
        status.className = 'note';
        status.textContent = 'Zapisano. Zmiany są widoczne na stronie.';
        status.hidden = false;
      }
    } catch (error) {
      console.error(error);
      status.className = 'note bad';
      status.textContent = error?.message || 'Nie udało się zapisać. Spróbuj ponownie.';
      status.hidden = false;
    } finally {
      wizard.setBusy(false);
    }
  }
  const actions = contentActions({
    onPublish: onWhatsApp ? () => submit('publish') : null,
    onSave: () => submit('save'),
    onDownload: onPoster ? () => submit('download') : null,
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (wizard.isLast()) actions.save();
    else wizard.advance();
  });

  const wizard = createCreatorSteps({
    form,
    title: existing ? 'Popraw ogłoszenie' : 'Nowe ogłoszenie',
    onPreview: () => live.redraw().catch((error) => console.error(error)),
    initialStep: savedDraft?.step || 0,
    onStepSave: onAutoSave
      ? async (step) => {
          await lookEditor.ready();
          await onAutoSave(read(), step);
        }
      : null,
    steps: [
      {
        title: 'Tytuł i opis',
        nodes: [
          el('label', { className: 'lbl', htmlFor: 'f-title' }, 'Tytuł'),
          titleInput,
          el('label', { className: 'lbl', htmlFor: 'f-body' }, 'Opis (opcjonalnie)'),
          bodyInput,
          linkEditor(source),
        ],
      },
      { title: 'Kiedy', nodes: [schedule.node, slotsBox], flow: true },
      {
        title: 'Cena i ważne do',
        flow: true,
        nodes: [
          prices.node,
          ...field('f-until', 'Ważne do (opcjonalnie)', source.signupsUntil, {
            type: 'date',
            min: todayIso,
          }),
        ],
      },
      {
        title: 'Ankieta',
        nodes: [
          el(
            'fieldset',
            { className: 'settings' },
            el('legend', {}, 'Zapisy klientek'),
            el(
              'label',
              { className: 'check' },
              signupToggle,
              'Na stronie ogłoszenia są przyciski do zapisu'
            ),
            signupFields
          ),
        ],
      },
      {
        title: 'Wygląd',
        flow: true,
        preview: true,
        nodes: [lookPreview, lookEditor.nodes.controls],
      },
      { title: 'Podgląd', nodes: [previewBox], preview: true },
      { title: 'Zapisz lub udostępnij', nodes: [status, actions.node] },
    ],
  });

  const untilInput = form.querySelector('#f-until');
  if (untilInput) untilInput.addEventListener('input', () => live.schedule());
  live.redraw().catch((error) => console.error(error));
  return form;
}

// ---------------------------------------------------------------- screen 3

export function screenBoard({ studio, onSave, onWhatsApp, onPoster, savedDraft, onAutoSave }) {
  const source = {
    title: studio.standingTitle ?? '',
    whenText: studio.standingWhenText || '',
    whenSlots: studio.standingWhenSlots || '',
    body: studio.standingText || '',
    titleAlign: studio.standingTitleAlign,
    bodyAlign: studio.standingBodyAlign,
    titleSize: studio.standingTitleSize,
    bodySize: studio.standingBodySize,
    titleItalic: studio.standingTitleItalic,
    bodyItalic: studio.standingBodyItalic,
    linkUrl: studio.standingLinkUrl,
    linkLabel: studio.standingLinkLabel,
    linkColour: studio.standingLinkColour,
    price: studio.standingPrice || '',
    priceItems: studio.standingPriceItems || '',
    scheduleState: studio.standingScheduleState || '',
    signupsUntil: '',
    layout: studio.standingLayout || studio.boardLayout || DEFAULT_LOOK.layout,
    colour: studio.standingColour || DEFAULT_LOOK.colour,
    priceMode: studio.standingPriceMode,
    inkColour: studio.standingInkColour || '',
    backgroundColour: studio.standingBackgroundColour || '',
    scheduleStyle: studio.standingScheduleStyle || 'agenda',
    headingColour: studio.standingHeadingColour || '',
    headingBold: studio.standingHeadingBold !== false,
    bodyBold: studio.standingBodyBold !== false,
    customArt: studio.standingCustomArt || '',
    ...(savedDraft?.fields ?? {}),
  };
  // Old free-text boards have body but no slots — parseSlots keeps one empty row.
  let slots = assignLessonColours(parseSlots(source));

  const form = el('form', { className: 'screen board-edit', noValidate: false });
  const status = el('p', { className: 'note', hidden: true });
  const slotsBox = el('div', { className: 'slots' });
  const previewCanvas = el('canvas');
  const previewBox = el('div', { className: 'preview live-preview' }, previewCanvas);
  const lookPreviewCanvas = el('canvas', { role: 'img', 'aria-label': 'Podgląd plakatu na żywo' });
  const lookPreview = el(
    'div',
    { className: 'creator-look-preview' },
    el('div', { className: 'preview live-preview' }, lookPreviewCanvas)
  );

  let live = { schedule() {}, redraw: async () => {} };
  const prices = createPriceEditor(source, () => live.schedule());
  const lookEditor = createLookPickers(source, {
    onChange: () => live.schedule(),
    paged: true,
  });

  const read = () => {
    const composed = composeWhenText(slots);
    const look = lookEditor.getLook();
    return {
      title: form.querySelector('#f-standing-title').value,
      whenText: composed || (!source.whenSlots ? source.whenText : '') || '',
      whenSlots: slotsToJson(slots),
      scheduleState: schedule.getState(),
      body: form.querySelector('#f-standing-body').value,
      ...prices.read(),
      signupsUntil: '',
      signupsEnabled: false,
      layout: look.layout,
      colour: look.colour,
      priceMode: look.priceMode,
      inkColour: look.inkColour,
      linkColour: look.linkColour,
      backgroundColour: look.backgroundColour,
      scheduleStyle: ['table', 'calendar'].includes(look.scheduleStyle)
        ? look.scheduleStyle
        : 'agenda',
      headingColour: look.headingColour,
      headingBold: look.headingBold,
      bodyBold: look.bodyBold,
      titleAlign: look.titleAlign,
      bodyAlign: look.bodyAlign,
      titleSize: look.titleSize,
      bodySize: look.bodySize,
      titleItalic: look.titleItalic,
      bodyItalic: look.bodyItalic,
      linkUrl: form.querySelector('#f-link-url').value,
      linkLabel: form.querySelector('#f-link-label').value,
      customArt: look.customArt,
      standingOnBoard: true,
    };
  };

  live = createLivePoster({
    canvas: previewCanvas,
    mirrors: [lookPreviewCanvas],
    getStudio: () => studio,
    getFields: () => ({ ...read(), signupsEnabled: false }),
  });

  const schedule = createScheduleEditor(
    slotsBox,
    () => slots,
    (next) => {
      slots = next;
    },
    lookEditor,
    () => live.schedule(),
    { paged: true, savedState: source.scheduleState }
  );

  async function submit(action) {
    if (wizard.isSaving() || !wizard.validate()) return;
    status.hidden = true;
    wizard.setBusy(true);
    try {
      await lookEditor.ready();
      if (action === 'publish') await onWhatsApp(read());
      else if (action === 'download') await onPoster(read());
      else {
        await onSave(read(), wizard.current());
        status.className = 'note';
        status.textContent = 'Zapisano. Zmiany są widoczne na stronie.';
        status.hidden = false;
      }
    } catch (error) {
      console.error(error);
      status.className = 'note bad';
      status.textContent = error?.message || 'Nie udało się zapisać. Spróbuj ponownie.';
      status.hidden = false;
    } finally {
      wizard.setBusy(false);
    }
  }
  const actions = contentActions({
    onPublish: onWhatsApp ? () => submit('publish') : null,
    onSave: () => submit('save'),
    onDownload: onPoster ? () => submit('download') : null,
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (wizard.isLast()) actions.save();
    else wizard.advance();
  });

  const wizard = createCreatorSteps({
    form,
    title: 'Wizytówka',
    onPreview: () => live.redraw().catch((error) => console.error(error)),
    initialStep: savedDraft?.step || 0,
    onStepSave: onAutoSave
      ? async (step) => {
          await lookEditor.ready();
          await onAutoSave(read(), step);
        }
      : null,
    steps: [
      {
        title: 'Tytuł i opis',
        nodes: [
          ...field('f-standing-title', 'Tytuł', source.title, {
            max: 200,
            placeholder: 'Co u nas teraz',
          }),
          ...field('f-standing-body', 'Opis (opcjonalnie)', source.body, {
            multiline: true,
            max: 1000,
          }),
          linkEditor(source),
          el('p', { className: 'sub' }, 'Wizytówka jest bezterminowa i nie ma zapisów.'),
        ],
      },
      { title: 'Kiedy', nodes: [schedule.node, slotsBox], flow: true },
      { title: 'Cena', nodes: [prices.node], flow: true },
      {
        title: 'Wygląd',
        flow: true,
        preview: true,
        nodes: [lookPreview, lookEditor.nodes.controls],
      },
      { title: 'Podgląd', nodes: [previewBox], preview: true },
      {
        title: 'Zapisz lub udostępnij',
        nodes: [
          linkLine(`${location.origin}/${studio.slug}`),
          el('p', { className: 'note' }, 'Link dla klientek'),
          status,
          actions.node,
        ],
      },
    ],
  });

  for (const id of ['#f-standing-title', '#f-standing-body']) {
    const input = form.querySelector(id);
    if (input) input.addEventListener('input', () => live.schedule());
  }
  live.redraw().catch((error) => console.error(error));
  return form;
}

function linkEditor(source) {
  const [urlLabel, url] = field('f-link-url', 'Adres linku (opcjonalnie)', source.linkUrl, {
    max: 2000,
    type: 'url',
    placeholder: 'https://',
  });
  const [nameLabel, name] = field('f-link-label', 'Tekst linku (opcjonalnie)', source.linkLabel, {
    max: 60,
    placeholder: 'np. Lokalizacja',
  });
  const preview = el('div', { className: 'content-link-preview' });
  const update = () => {
    url.setCustomValidity(
      url.value.trim() && !safeLink(url.value)
        ? 'Wklej pełny link zaczynający się od https:// lub http://.'
        : ''
    );
    const link = contentLink({ linkUrl: url.value, linkLabel: name.value });
    preview.replaceChildren(...(link ? [link] : []));
  };
  url.addEventListener('input', update);
  name.addEventListener('input', update);
  update();
  return el(
    'details',
    { className: 'content-link-editor', open: Boolean(source.linkUrl || source.linkLabel) },
    el('summary', {}, 'Link na plakacie'),
    urlLabel,
    url,
    nameLabel,
    name,
    preview
  );
}
