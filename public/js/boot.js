// A release id is shared by the complete module graph and reused across visits.
export async function boot(entry) {
  const response = await fetch('/version.json', {
    cache: 'no-cache',
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error('Nie udało się sprawdzić wersji aplikacji. Odśwież stronę.');
  const { build } = await response.json();
  if (!build) throw new Error('Brak wersji aplikacji. Odśwież stronę.');
  return import(`./${entry}.js?v=${encodeURIComponent(build)}`);
}
