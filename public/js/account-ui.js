const version = new URL(import.meta.url).search;
const { el } = await import(`./dom.js${version}`);
const { loadImage } = await import(`./poster.js${version}`);

async function logoDataUrl(file) {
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

  const canvas = document.createElement('canvas');
  // Keep crisp edges losslessly when possible, within the studio document limit.
  const initialSize = Math.min(1024, image.width, image.height);
  for (let size = initialSize; size >= Math.min(128, initialSize); size = Math.floor(size * 0.75)) {
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d');
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.fillStyle = '#F7F7F5';
    context.fillRect(0, 0, size, size);
    const scale = Math.max(size / image.width, size / image.height);
    const drawWidth = image.width * scale;
    const drawHeight = image.height * scale;
    context.drawImage(
      image,
      (size - drawWidth) / 2,
      (size - drawHeight) / 2,
      drawWidth,
      drawHeight
    );
    const png = canvas.toDataURL('image/png');
    if (png.length <= 190000) return png;
    for (const quality of [0.92, 0.85]) {
      const data = canvas.toDataURL('image/jpeg', quality);
      if (data.length <= 190000) return data;
    }
  }
  throw new Error('Plik jest za duży — wgraj mniejszy JPG albo PNG.');
}

// Studio / account: logo, display name, sign-out. Public address never changes here.
export function screenStudio({
  studio,
  host,
  email,
  onSaveName,
  onLogo,
  onLogoTransform,
  onSignOut,
}) {
  const status = el('p', { className: 'note', hidden: true });
  const nameInput = el('input', {
    id: 'f-studio-name',
    className: 'fld',
    type: 'text',
    maxLength: 60,
    value: studio.name ?? '',
    autocomplete: 'organization',
  });
  const saveName = el('button', { className: 'btn main', type: 'button' }, 'Zapisz nazwę');
  saveName.addEventListener('click', async () => {
    const next = nameInput.value.trim();
    if (!next) {
      status.className = 'note bad';
      status.textContent = 'Nazwa nie może być pusta.';
      status.hidden = false;
      return;
    }
    saveName.disabled = true;
    status.hidden = true;
    try {
      const saved = await onSaveName(next);
      nameInput.value = saved;
      status.className = 'note';
      status.textContent = 'Nazwa zapisana. Adres tablicy się nie zmienia.';
    } catch (error) {
      console.error(error);
      const detail = String(error?.message || '').slice(0, 180);
      status.className = 'note bad';
      status.textContent = detail || 'Nie udało się zapisać nazwy.';
    } finally {
      status.hidden = false;
      saveName.disabled = false;
    }
  });

  let logoScale = Number(studio.logoScale);
  if (!Number.isFinite(logoScale)) logoScale = 1;
  logoScale = Math.min(2, Math.max(0.5, logoScale));
  let logoOffsetX = Number(studio.logoOffsetX);
  let logoOffsetY = Number(studio.logoOffsetY);
  if (!Number.isFinite(logoOffsetX)) logoOffsetX = 0;
  if (!Number.isFinite(logoOffsetY)) logoOffsetY = 0;

  const preview = el('img', {
    className: 'logo-preview',
    alt: 'Logo studia',
    draggable: false,
    hidden: !studio.logoData,
    src: studio.logoData || '',
  });
  const stage = el('div', { className: 'logo-stage', hidden: !studio.logoData }, preview);
  const scaleInput = el('input', {
    className: 'logo-scale',
    type: 'range',
    min: '0.5',
    max: '2',
    step: '0.05',
    value: String(logoScale),
    disabled: !studio.logoData,
  });
  const scaleLabel = el('p', { className: 'empty' }, `Skala: ${logoScale.toFixed(2)}`);
  const saveTransform = el(
    'button',
    {
      className: 'btn second',
      type: 'button',
      disabled: !studio.logoData || !onLogoTransform,
    },
    'Zapisz położenie logo'
  );

  const applyLogoTransform = () => {
    preview.style.transform = `translate(${logoOffsetX * 0.35}px, ${logoOffsetY * 0.35}px) scale(${logoScale})`;
    scaleLabel.textContent = `Skala: ${logoScale.toFixed(2)}`;
  };
  applyLogoTransform();

  let drag = null;
  const onPointerDown = (event) => {
    if (!studio.logoData) return;
    drag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: logoOffsetX,
      originY: logoOffsetY,
    };
    stage.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  };
  const onPointerMove = (event) => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    logoOffsetX = drag.originX + (event.clientX - drag.startX) / 0.35;
    logoOffsetY = drag.originY + (event.clientY - drag.startY) / 0.35;
    applyLogoTransform();
  };
  const onPointerUp = (event) => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    drag = null;
  };
  stage.addEventListener('pointerdown', onPointerDown);
  stage.addEventListener('pointermove', onPointerMove);
  stage.addEventListener('pointerup', onPointerUp);
  stage.addEventListener('pointercancel', onPointerUp);

  scaleInput.addEventListener('input', () => {
    logoScale = Number(scaleInput.value);
    applyLogoTransform();
  });

  saveTransform.addEventListener('click', async () => {
    if (!onLogoTransform) return;
    saveTransform.disabled = true;
    status.hidden = true;
    try {
      const saved = await onLogoTransform({ logoScale, logoOffsetX, logoOffsetY });
      if (saved) {
        logoScale = Number(saved.logoScale ?? logoScale);
        logoOffsetX = Number(saved.logoOffsetX ?? logoOffsetX);
        logoOffsetY = Number(saved.logoOffsetY ?? logoOffsetY);
        scaleInput.value = String(logoScale);
        applyLogoTransform();
      }
      status.className = 'note';
      status.textContent = 'Położenie logo zapisane.';
    } catch (error) {
      console.error(error);
      status.className = 'note bad';
      status.textContent = error?.message || 'Nie udało się zapisać położenia logo.';
    } finally {
      status.hidden = false;
      saveTransform.disabled = false;
    }
  });

  const fileInput = el('input', {
    type: 'file',
    accept: 'image/jpeg,image/png,image/webp',
    id: 'f-logo',
    className: 'file-input',
  });
  const pickLogo = el('button', { className: 'btn second', type: 'button' }, 'Wgraj logo');
  pickLogo.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file || !onLogo) return;
    pickLogo.disabled = true;
    status.hidden = true;
    try {
      const data = await logoDataUrl(file);
      await onLogo(data);
      preview.src = data;
      preview.hidden = false;
      stage.hidden = false;
      scaleInput.disabled = false;
      saveTransform.disabled = !onLogoTransform;
      logoScale = 1;
      logoOffsetX = 0;
      logoOffsetY = 0;
      scaleInput.value = '1';
      applyLogoTransform();
      status.className = 'note';
      status.textContent = 'Logo zapisane. Widać je na tablicy i na plakacie.';
    } catch (error) {
      console.error(error);
      const detail = String(error?.message || '').slice(0, 180);
      status.className = 'note bad';
      status.textContent = detail
        ? `Nie udało się wgrać logo: ${detail}`
        : 'Nie udało się wgrać logo. Spróbuj zwykłego JPG albo PNG.';
    } finally {
      status.hidden = false;
      pickLogo.disabled = false;
      fileInput.value = '';
    }
  });

  return el(
    'div',
    { className: 'screen studio-settings' },
    el('h1', {}, 'Konto'),
    el('p', { className: 'sub' }, email || 'Zalogowane konto Google'),
    el('span', { className: 'section-label' }, 'Studio'),
    el('p', { className: 'meta' }, `Adres: ${host}/${studio.slug}`),
    el('label', { className: 'lbl', htmlFor: 'f-studio-name' }, 'Nazwa na tablicy'),
    nameInput,
    el('div', { className: 'actions' }, saveName),
    el('span', { className: 'section-label' }, 'Logo'),
    el(
      'div',
      { className: 'logo-row' },
      stage,
      el(
        'div',
        {},
        pickLogo,
        el(
          'p',
          { className: 'empty' },
          'JPG albo PNG. Na iPhonie: bez HEIC. Przeciągnij logo, żeby je przesunąć.'
        )
      ),
      fileInput
    ),
    el('label', { className: 'lbl' }, 'Powiększenie logo'),
    scaleInput,
    scaleLabel,
    el('div', { className: 'actions' }, saveTransform),
    status,
    el(
      'div',
      { className: 'actions' },
      el('button', { className: 'btn third', type: 'button', onClick: onSignOut }, 'Wyloguj się')
    )
  );
}

// ---------------------------------------------------------------- reuse
