const version = new URL(import.meta.url).search;
const { todayISO } = await import(`./dates.js${version}`);
const { currentPeriods, periodKeys, standingStatistics } = await import(
  `./statistics.js${version}`
);

// Legacy totals remain private. New visits contain no visitor identity and can
// only be enumerated by this studio's owner, including their server timestamp.
export function withViewEvents(data, events, target, today = todayISO()) {
  const result = { ...data, ...currentPeriods(data, today) };
  result.views = Number(data.views || 0);
  const periods = periodKeys(today);
  for (const event of events) {
    if (event.target !== target) continue;
    const at = new Date(event.recordedAt);
    if (!Number.isFinite(at.getTime())) continue;
    result.views += 1;
    const eventPeriods = periodKeys(todayISO(at));
    for (const [field, key] of Object.entries(periods)) {
      if (eventPeriods[field] === key) result[field] += 1;
    }
  }
  return result;
}

export function studioWithViewEvents(studio, events) {
  const result = withViewEvents(studio, events, 'board');
  const standing = withViewEvents(standingStatistics(studio), events, 'standing');
  for (const [field, value] of Object.entries(standing)) {
    result[`standing${field[0].toUpperCase()}${field.slice(1)}`] = value;
  }
  return result;
}
