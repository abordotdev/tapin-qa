// Keep complete snapshots. Truncating serialized JSON destroys the whole history.
export function parseHistory(raw) {
  if (!raw) return [];
  try {
    const entries = JSON.parse(raw);
    return Array.isArray(entries)
      ? entries.filter((entry) => entry && typeof entry === 'object')
      : [];
  } catch {
    return []; // Legacy versions could write a truncated JSON string.
  }
}

export function serializeHistory(entries) {
  const kept = entries.slice(0, 3);
  while (JSON.stringify(kept).length > 500000 && kept.length > 1) kept.pop();
  if (JSON.stringify(kept).length > 500000)
    throw new Error('Wersja wizytówki jest zbyt duża do zapisania w historii.');
  return JSON.stringify(kept);
}
