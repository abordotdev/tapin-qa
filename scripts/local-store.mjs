// Development adapter, not a substitute for Firestore security-rule tests.
export function createLocalStore(initial = {}) {
  let documents = structuredClone(initial);
  let revision = Date.now();
  const stamp = () => new Date(++revision).toISOString();
  for (const doc of Object.values(documents)) doc.updateTime ||= stamp();
  const keyOf = (name) => name.split('/documents/').pop();
  const error = (status, message) => ({ status, body: { error: { message } } });
  const directChildren = (path) =>
    Object.entries(documents).filter(
      ([key]) => key.startsWith(path + '/') && key.split('/').length === path.split('/').length + 1
    );
  const value = (field) =>
    field?.stringValue ?? field?.integerValue ?? field?.booleanValue ?? field?.doubleValue;
  return {
    snapshot: () => structuredClone(documents),
    handle(path, method, body = {}, params = new URLSearchParams()) {
      if (method === 'POST' && path.endsWith(':commit')) {
        const next = structuredClone(documents);
        for (const write of body.writes || []) {
          const key = keyOf(write.update?.name || write.delete || write.transform?.document || '');
          if (!key.startsWith('studios/')) return error(400, 'Invalid document path');
          const previous = next[key];
          const condition = write.currentDocument;
          if (condition?.exists === false && previous) return error(409, 'ALREADY_EXISTS');
          if (condition?.exists === true && !previous) return error(400, 'FAILED_PRECONDITION');
          if (condition?.updateTime && previous?.updateTime !== condition.updateTime)
            return error(409, 'FAILED_PRECONDITION');
          if (write.delete) {
            delete next[key];
            continue;
          }
          if (write.update) {
            const fields = write.updateMask ? { ...(previous?.fields || {}) } : {};
            for (const field of write.updateMask?.fieldPaths ||
              Object.keys(write.update.fields || {})) {
              if (Object.hasOwn(write.update.fields || {}, field))
                fields[field] = write.update.fields[field];
              else delete fields[field];
            }
            next[key] = { name: write.update.name, fields, updateTime: stamp() };
            for (const transform of write.updateTransforms || []) {
              if (transform.setToServerValue === 'REQUEST_TIME')
                fields[transform.fieldPath] = { timestampValue: new Date().toISOString() };
            }
          }
          if (write.transform) {
            if (!previous) return error(404, 'NOT_FOUND');
            for (const transform of write.transform.fieldTransforms) {
              const field = transform.fieldPath;
              previous.fields[field] = {
                integerValue: String(
                  Number(value(previous.fields[field]) || 0) +
                    Number(transform.increment.integerValue)
                ),
              };
            }
            previous.updateTime = stamp();
          }
        }
        documents = next;
        return {
          status: 200,
          body: {
            commitTime: stamp(),
            writeResults: (body.writes || []).map(() => ({ updateTime: stamp() })),
          },
        };
      }
      if (method === 'POST' && path.endsWith(':runQuery')) {
        const parent = path.slice(0, -9).replace(/\/$/, '');
        const query = body.structuredQuery;
        const collection = [parent, query.from[0].collectionId].filter(Boolean).join('/');
        const filter = query.where?.fieldFilter;
        const entries = directChildren(collection)
          .map(([, doc]) => doc)
          .filter(
            (doc) => !filter || value(doc.fields[filter.field.fieldPath]) === value(filter.value)
          );
        return {
          status: 200,
          body: entries.slice(0, query.limit ?? entries.length).map((document) => ({ document })),
        };
      }
      if (!/^studios(?:\/[a-zA-Z0-9-]+)*$/.test(path)) return error(400, 'Invalid document path');
      if (method === 'GET') {
        if (path.split('/').length % 2 === 0)
          return { status: documents[path] ? 200 : 404, body: documents[path] || {} };
        const all = directChildren(path)
          .map(([, doc]) => doc)
          .sort((a, b) => a.name.localeCompare(b.name));
        const start = Number(params.get('pageToken') || 0),
          size = Number(params.get('pageSize') || 100);
        return {
          status: 200,
          body: {
            documents: all.slice(start, start + size),
            ...(start + size < all.length ? { nextPageToken: String(start + size) } : {}),
          },
        };
      }
      if (method === 'POST') {
        const id = params.get('documentId');
        if (!id || !/^[a-zA-Z0-9-]+$/.test(id)) return error(400, 'Invalid document id');
        const key = path + '/' + id;
        if (documents[key]) return error(409, 'ALREADY_EXISTS');
        documents[key] = {
          name: 'projects/demo-tapin/databases/(default)/documents/' + key,
          fields: body.fields || {},
          updateTime: stamp(),
        };
        return { status: 200, body: documents[key] };
      }
      if (method === 'PATCH') {
        if (!documents[path]) return error(404, 'NOT_FOUND');
        for (const field of params.getAll('updateMask.fieldPaths')) {
          if (Object.hasOwn(body.fields || {}, field))
            documents[path].fields[field] = body.fields[field];
          else delete documents[path].fields[field];
        }
        documents[path].updateTime = stamp();
        return { status: 200, body: documents[path] };
      }
      if (method === 'DELETE') {
        delete documents[path];
        return { status: 200, body: {} };
      }
      return error(405, 'Method not allowed');
    },
  };
}
