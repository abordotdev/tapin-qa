const version = new URL(import.meta.url).search;
const { readDocument, commitWrites, updateWrite, deleteDocument } = await import(
  `./rest.js${version}`
);

const pathFor = (studio, key) => `studios/${studio}/drafts/${key}`;

export async function loadCreatorDraft(studio, key, token) {
  let draft = await readDocument(pathFor(studio, key), token);
  if (key === 'card') {
    const legacy = await Promise.all(
      ['card-new', 'card-edit'].map(async (key) => ({
        key,
        document: await readDocument(pathFor(studio, key), token),
      }))
    );
    const existing = legacy.filter((item) => item.document?.content);
    if (existing.length) {
      if (!draft) {
        draft = existing.sort((a, b) =>
          (b.document.updateTime || '').localeCompare(a.document.updateTime || '')
        )[0].document;
      }
      const write = updateWrite(pathFor(studio, 'card'), {
        content: draft.content,
        step: draft.step || 0,
      });
      delete write.currentDocument;
      // Consolidate old drafts atomically; keep the most recently saved content.
      await commitWrites(
        [
          write,
          ...existing.map((item) => ({
            delete: write.update.name.replace(/\/card$/, '/' + item.key),
          })),
        ],
        token
      );
    }
  }
  if (!draft?.content) return null;
  try {
    return { fields: JSON.parse(draft.content), step: draft.step || 0 };
  } catch {
    return null;
  }
}

export async function saveCreatorDraft(studio, key, fields, step, token) {
  const content = JSON.stringify(fields);
  if (content.length > 250000)
    throw new Error('Szkic jest za duży. Zmniejsz tapetę lub liczbę terminów.');
  const write = updateWrite(pathFor(studio, key), { content, step });
  delete write.currentDocument;
  await commitWrites([write], token);
}

export async function clearCreatorDraft(studio, key, token) {
  await deleteDocument(pathFor(studio, key), token);
}
