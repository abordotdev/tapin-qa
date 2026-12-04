const { todayISO, weekStartISO, monthKeyISO, yearKeyISO } = await import(
  `./dates.js${new URL(import.meta.url).search}`
);

export function periodKeys(today = todayISO()) {
  return {
    viewsDay: today,
    viewsWeek: weekStartISO(today),
    viewsMonth: monthKeyISO(today),
    viewsYear: yearKeyISO(today),
  };
}

export function currentPeriods(data, today = todayISO()) {
  return Object.fromEntries(
    Object.entries(periodKeys(today)).flatMap(([field, key]) => [
      [field, data?.[`${field}Key`] === key ? Number(data[field] || 0) : 0],
      [`${field}Key`, key],
    ])
  );
}

export function nextView(data, today = todayISO()) {
  const patch = { views: Number(data.views || 0) + 1, ...currentPeriods(data, today) };
  for (const field of Object.keys(periodKeys(today))) patch[field] += 1;
  return patch;
}

export function standingStatistics(studio) {
  return Object.fromEntries(
    ['views', ...Object.keys(periodKeys()).flatMap((field) => [field, `${field}Key`])].map(
      (field) => [field, studio[`standing${field[0].toUpperCase()}${field.slice(1)}`]]
    )
  );
}

export function nextStandingView(studio, today = todayISO()) {
  return Object.fromEntries(
    Object.entries(nextView(standingStatistics(studio), today)).map(([field, value]) => [
      `standing${field[0].toUpperCase()}${field.slice(1)}`,
      value,
    ])
  );
}
