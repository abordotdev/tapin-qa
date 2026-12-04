// The owner types a number. The app adds "zł" wherever the price is shown.

export function priceAmount(raw) {
  return String(raw ?? '')
    .replace(/\s*zł\.?\s*/gi, '')
    .replace(/,/g, '.')
    .trim();
}

export function formatPrice(raw) {
  const amount = priceAmount(raw);
  return amount ? `${amount} zł` : '';
}

export function priceItems(source = {}) {
  try {
    const items = JSON.parse(source.priceItems);
    if (Array.isArray(items))
      return items
        .map((item) => ({
          label: String(item?.label ?? '')
            .trim()
            .slice(0, item?.kind === 'description' ? 1000 : 100),
          amount: priceAmount(item?.amount).slice(0, 40),
          ...(['description', 'single', 'pass'].includes(item?.kind) ? { kind: item.kind } : {}),
          ...(item?.kind === 'pass' ? { entries: String(item.entries || '').slice(0, 10) } : {}),
        }))
        .filter((item) => item.label || item.amount)
        .slice(0, 20);
  } catch {
    /* Read legacy single prices. */
  }
  return source.price ? [{ label: '', amount: priceAmount(source.price) }] : [];
}

export function formatPrices(source) {
  return priceItems(source)
    .map((item) => [item.label, formatPrice(item.amount)].filter(Boolean).join(' — '))
    .join('\n');
}
