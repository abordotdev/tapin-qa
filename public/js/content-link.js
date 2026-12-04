export function safeLink(value) {
  const text = String(value ?? '').trim();
  if (!text || text.length > 2000) return '';
  try {
    const url = new URL(text);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password
      ? url.href
      : '';
  } catch {
    return '';
  }
}

export function linkData(fields) {
  const linkUrl = safeLink(fields.linkUrl);
  if (String(fields.linkUrl ?? '').trim() && !linkUrl) {
    throw new Error('Wklej pełny link zaczynający się od https:// lub http://.');
  }
  return {
    linkUrl,
    linkColour: /^#[0-9a-f]{6}$/i.test(fields.linkColour || '') ? fields.linkColour : '',
    linkLabel: String(fields.linkLabel ?? '')
      .trim()
      .slice(0, 60),
  };
}

export function contentLink(fields) {
  const url = safeLink(fields.linkUrl);
  if (!url) return null;
  const link = document.createElement('a');
  link.className = 'content-link';
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = String(fields.linkLabel || '').trim() || new URL(url).hostname;
  return link;
}

// The visible label is painted into the exported image. This anchor makes
// precisely that part of the poster interactive on the web page.
export function attachPosterLink(canvas, fields) {
  canvas.disposePosterLink?.();
  const parent = canvas.parentElement;
  const link = contentLink(fields);
  const box = canvas.posterLinkBox;
  if (!parent || !link || !box) return;
  parent.classList.add('poster-link-host');
  link.classList.add('poster-link');
  parent.append(link);
  const position = () => {
    const scale = Math.min(canvas.clientWidth / canvas.width, canvas.clientHeight / canvas.height);
    const left = canvas.offsetLeft + (canvas.clientWidth - canvas.width * scale) / 2;
    const top = canvas.offsetTop + (canvas.clientHeight - canvas.height * scale) / 2;
    Object.assign(link.style, {
      left: `${left + box.x * scale}px`,
      top: `${top + box.y * scale}px`,
      width: `${box.width * scale}px`,
      height: `${box.height * scale}px`,
    });
  };
  const observer = new ResizeObserver(position);
  observer.observe(canvas);
  observer.observe(parent);
  position();
  canvas.disposePosterLink = () => {
    observer.disconnect();
    link.remove();
  };
}
