import { before, after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from '@firebase/rules-unit-testing';
import {
  doc,
  setDoc,
  getDoc,
  getDocs,
  collection,
  query,
  where,
  updateDoc,
  increment,
  deleteDoc,
  serverTimestamp,
  setLogLevel,
} from 'firebase/firestore';
import {
  commitSignup,
  recordView,
  getStudioBySlug,
  listAnnouncements,
  commitWrites,
  updateWrite,
} from '../../public/js/rest.js';
import { createMockUserToken } from '@firebase/util';
import {
  createAnnouncement,
  saveStandingBoard,
  loadStandingHistory,
  createStudio,
} from '../../public/js/studio.js';

import { publicProjection } from '../../public/js/public-data.js';
import { isAllowed } from '../../public/js/access.js';
import {
  saveCreatorDraft,
  loadCreatorDraft,
  clearCreatorDraft,
} from '../../public/js/creator-drafts.js';
const projectId = 'demo-tapin';
const ownerToken = () =>
  createMockUserToken(
    { sub: 'owner', email: 'owner@example.test', email_verified: true },
    projectId
  );
let environment;
before(async () => {
  setLogLevel('silent');
  if (process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8188')
    throw new Error('Rules tests require the isolated local emulator.');
  environment = await initializeTestEnvironment({
    projectId,
    firestore: { host: '127.0.0.1', port: 8188, rules: readFileSync('firestore.rules', 'utf8') },
  });
});
after(async () => {
  await environment?.cleanup();
});
beforeEach(async () => {
  await environment.clearFirestore();
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'studios/test-studio'), {
      ownerUid: 'owner',
      name: 'Studio',
      standingText: 'Description',
      createdAt: '2026-09-12',
    });
    const entry = {
      title: 'Class',
      body: 'Description',
      whenText: 'Monday',
      price: '',
      signupsUntil: '',
      expiresAtMillis: 253402300799999,
      createdAt: '2026-09-12',
      visibility: 'live',
      goingCount: 0,
      declinedCount: 0,
    };
    await setDoc(doc(db, 'studios/test-studio/announcements/event'), entry);
    await setDoc(doc(db, 'studios/test-studio/announcements/draft'), {
      ...entry,
      visibility: 'draft',
    });
    await setDoc(doc(db, 'studios/test-studio/announcements/hidden'), {
      ...entry,
      visibility: 'off',
    });
    await setDoc(doc(db, 'studios/test-studio/private/history'), { entries: '[]' });
    await setDoc(doc(db, 'studios/other-studio'), {
      ownerUid: 'other',
      name: 'Other',
      standingText: 'Other card',
      createdAt: '2026-09-12',
    });
    await setDoc(doc(db, 'panelAccess/owner@example.test'), { enabled: true });
    await setDoc(doc(db, 'studios/test-studio/publicIndex/event'), { visibility: 'live' });
    for (const path of [
      'studios/test-studio',
      'studios/other-studio',
      'studios/test-studio/announcements/event',
    ]) {
      const projection = publicProjection(path, (await getDoc(doc(db, path))).data());
      await setDoc(doc(db, projection.path), projection.data);
    }

    await setDoc(doc(db, 'studios/test-studio/announcements/event/signups/legacy'), {
      name: 'Private name',
      status: 'yes',
      createdAt: '2026-09-12',
    });
  });
});
const guest = () => environment.unauthenticatedContext().firestore();
const owner = () => environment.authenticatedContext('owner').firestore();

function routeRestToEmulator(t) {
  const realFetch = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', (input, options = {}) => {
    const url = new URL(input);
    if (url.hostname !== 'firestore.googleapis.com') return realFetch(input, options);
    url.protocol = 'http:';
    url.host = '127.0.0.1:8188';
    url.pathname = url.pathname.replace('/projects/tapin-studio/', '/projects/' + projectId + '/');
    url.searchParams.delete('key');
    return realFetch(url, {
      ...options,
      body: options.body?.replaceAll('projects/tapin-studio/', 'projects/' + projectId + '/'),
    });
  });
}

test('only the owner can read signup names and private history', async () => {
  await assertFails(
    getDocs(collection(guest(), 'studios/test-studio/announcements/event/signups'))
  );
  await assertFails(getDoc(doc(guest(), 'studios/test-studio/announcements/event/signups/legacy')));
  await assertFails(
    getDoc(
      doc(
        environment.authenticatedContext('other').firestore(),
        'studios/test-studio/private/history'
      )
    )
  );
  await assertFails(getDoc(doc(guest(), 'studios/test-studio/private/history')));
  await assertSucceeds(getDoc(doc(owner(), 'studios/test-studio/private/history')));
  await assertSucceeds(
    getDocs(collection(owner(), 'studios/test-studio/announcements/event/signups'))
  );
});
test('public reads exclude drafts and hidden announcements at the database boundary', async () => {
  await assertFails(getDoc(doc(guest(), 'studios/test-studio/announcements/event')));
  await assertSucceeds(getDoc(doc(guest(), 'studios/test-studio/publicAnnouncements/event')));
  await assertFails(getDoc(doc(guest(), 'studios/test-studio/announcements/draft')));
  await assertFails(getDoc(doc(guest(), 'studios/test-studio/announcements/hidden')));
  await assertFails(getDocs(collection(guest(), 'studios/test-studio/announcements')));
  await assertSucceeds(
    getDocs(
      query(
        collection(guest(), 'studios/test-studio/publicIndex'),
        where('visibility', '==', 'live')
      )
    )
  );
  await assertSucceeds(getDocs(collection(owner(), 'studios/test-studio/announcements')));
});
test('guests cannot change studio content, owner identity or make counters negative', async () => {
  await assertFails(updateDoc(doc(guest(), 'studios/test-studio'), { name: 'Changed' }));
  await assertFails(updateDoc(doc(owner(), 'studios/test-studio'), { ownerUid: 'other' }));
  await assertFails(
    updateDoc(doc(guest(), 'studios/test-studio/announcements/event'), {
      goingCount: increment(-1),
    })
  );
});
test('real REST signup commit, retry and cancellation preserve counter consistency', async (t) => {
  routeRestToEmulator(t);
  const answer = { id: 'receipt-a', name: 'Test', status: 'yes' };
  await commitSignup('test-studio', 'event', answer, true);
  await commitSignup('test-studio', 'event', answer, true);
  assert.equal(
    (await listAnnouncements('test-studio', ownerToken())).find((x) => x.slug === 'event')
      .goingCount,
    2
  );
  const names = await getDocs(
    collection(owner(), 'studios/test-studio/announcements/event/signups')
  );
  assert.equal(names.size, 2);
  await commitSignup('test-studio', 'event', answer, false);
  await commitSignup('test-studio', 'event', answer, false);
  assert.equal(
    (await listAnnouncements('test-studio', ownerToken())).find((x) => x.slug === 'event')
      .goingCount,
    1
  );
  await assertFails(
    getDocs(collection(guest(), 'studios/test-studio/announcements/event/receipts'))
  );
});
test('expired, disabled and draft announcements reject new signups', async (t) => {
  routeRestToEmulator(t);
  await updateDoc(doc(owner(), 'studios/test-studio/announcements/event'), { expiresAtMillis: 1 });
  await assert.rejects(
    commitSignup('test-studio', 'event', { id: 'expired', name: 'Test', status: 'yes' }, true)
  );
  await updateDoc(doc(owner(), 'studios/test-studio/announcements/event'), {
    expiresAtMillis: 253402300799999,
    signupsEnabled: false,
  });
  await assert.rejects(
    commitSignup('test-studio', 'event', { id: 'disabled', name: 'Test', status: 'yes' }, true)
  );
  await assert.rejects(
    commitSignup('test-studio', 'draft', { id: 'draft', name: 'Test', status: 'yes' }, true)
  );
});
test('real REST view rollover is permitted without permission to edit content', async (t) => {
  routeRestToEmulator(t);
  await recordView('studios/test-studio');
  await recordView('studios/test-studio');
  await recordView('studios/test-studio/announcements/event');
  await recordView('studios/test-studio', { standing: true });
  const studio = await getStudioBySlug('test-studio', ownerToken());
  assert.equal(studio.views, 2);
  assert.equal(studio.viewsDay, 2);
  assert.equal(studio.standingViews, 1);
  assert.equal(studio.standingViewsDay, 1);
  assert.equal(
    (await listAnnouncements('test-studio', ownerToken())).find((x) => x.slug === 'event').views,
    1
  );
});

test('owner REST publication and history migration pass the deployed rule contract', async (t) => {
  routeRestToEmulator(t);
  const token = createMockUserToken({ sub: 'owner' }, projectId);
  const created = await createAnnouncement(
    'test-studio',
    { title: 'New class', visibility: 'live' },
    token,
    { replaceSlug: 'event' }
  );
  assert.equal(
    (await getDoc(doc(owner(), 'studios/test-studio/announcements/event'))).data().visibility,
    'off'
  );
  assert.equal(
    (await getDoc(doc(owner(), 'studios/test-studio/announcements/' + created.slug))).data()
      .visibility,
    'live'
  );
  await updateDoc(doc(owner(), 'studios/test-studio'), {
    standingHistory: JSON.stringify([{ standingText: 'Old' }]),
  });
  await loadStandingHistory('test-studio', token);
  assert.equal(
    (await getDoc(doc(owner(), 'studios/test-studio'))).data().standingHistory,
    undefined
  );
  await saveStandingBoard(
    'test-studio',
    { title: 'Permanent card', body: 'New description', signupsUntil: '2020-01-01' },
    {},
    token
  );
  const studio = (await getDoc(doc(owner(), 'studios/test-studio'))).data();
  assert.equal(studio.standingSignupsUntil, '');
  await assertFails(getDoc(doc(guest(), 'studios/test-studio/private/history')));
});

test('owners can publish empty creator fields but other users cannot edit them', async (t) => {
  routeRestToEmulator(t);
  const fields = {
    title: '',
    body: '',
    whenText: '',
    whenSlots: '[]',
    price: '',
    signupsUntil: '',
  };
  const created = await createAnnouncement('test-studio', fields, ownerToken(), {
    replaceSlug: 'event',
  });
  const path = `studios/test-studio/announcements/${created.slug}`;
  assert.equal((await getDoc(doc(owner(), path))).data().title, '');
  await saveStandingBoard('test-studio', fields, {}, ownerToken());
  assert.equal((await getDoc(doc(owner(), 'studios/test-studio'))).data().standingTitle, '');
  await assertFails(updateDoc(doc(guest(), path), { title: '' }));
  await assertFails(
    updateDoc(doc(environment.authenticatedContext('other').firestore(), path), { title: '' })
  );
});

test('owners publish links and typography through both public projections', async (t) => {
  routeRestToEmulator(t);
  const fields = {
    title: 'Title',
    body: 'Description',
    linkUrl: 'https://example.test/map',
    linkLabel: 'Location',
    linkColour: '#e63388',
    titleAlign: 'left',
    bodyAlign: 'center',
    titleSize: 'large',
    bodySize: 'small',
    titleItalic: true,
    bodyItalic: true,
  };
  const created = await createAnnouncement('test-studio', fields, ownerToken(), {
    replaceSlug: 'event',
  });
  await saveStandingBoard('test-studio', fields, {}, ownerToken());
  const announcement = (
    await getDoc(doc(guest(), `studios/test-studio/publicAnnouncements/${created.slug}`))
  ).data();
  const studio = (await getDoc(doc(guest(), 'studios/test-studio/public/board'))).data();
  for (const [key, value] of Object.entries(fields)) {
    assert.equal(announcement[key], value);
    assert.equal(
      studio[key === 'body' ? 'standingText' : 'standing' + key[0].toUpperCase() + key.slice(1)],
      value
    );
  }
  await assertFails(updateDoc(doc(owner(), 'studios/test-studio'), { standingTitleSize: 'huge' }));
  await assertFails(
    updateDoc(doc(owner(), `studios/test-studio/announcements/${created.slug}`), {
      bodyItalic: 'yes',
    })
  );
});

test('step drafts stay owner-only and labelled prices publish without inactive schedule drafts', async (t) => {
  routeRestToEmulator(t);
  const fields = {
    title: 'Private title',
    priceItems: JSON.stringify([{ label: 'Pass', amount: '330' }]),
    scheduleState: JSON.stringify({
      mode: 'single',
      single: [],
      weekly: [{ title: 'Hidden mode', weekly: true }],
    }),
  };
  await saveCreatorDraft('test-studio', 'card-edit', fields, 2, ownerToken());
  await saveCreatorDraft('test-studio', 'card-edit', fields, 3, ownerToken());
  assert.equal((await loadCreatorDraft('test-studio', 'card-edit', ownerToken())).step, 3);
  const path = 'studios/test-studio/drafts/card-edit';
  await assertFails(getDoc(doc(guest(), path)));
  await assertFails(getDoc(doc(environment.authenticatedContext('other').firestore(), path)));
  await assertFails(setDoc(doc(guest(), path), { content: '{}', step: 0 }));
  assert.notEqual(
    (await getDoc(doc(guest(), 'studios/test-studio/public/board'))).data().standingTitle,
    fields.title
  );
  await saveStandingBoard('test-studio', fields, {}, ownerToken());
  const board = (await getDoc(doc(guest(), 'studios/test-studio/public/board'))).data();
  assert.equal(board.standingPriceItems, fields.priceItems);
  assert.equal(board.standingScheduleState, undefined);
  const created = await createAnnouncement('test-studio', fields, ownerToken(), {
    replaceSlug: 'event',
  });
  const announcement = (
    await getDoc(doc(guest(), `studios/test-studio/publicAnnouncements/${created.slug}`))
  ).data();
  assert.equal(announcement.priceItems, fields.priceItems);
  assert.equal(announcement.scheduleState, undefined);
  await clearCreatorDraft('test-studio', 'card-edit', ownerToken());
  assert.equal(await loadCreatorDraft('test-studio', 'card-edit', ownerToken()), null);
});

test('a legacy cancellation without a receipt remains usable', async (t) => {
  routeRestToEmulator(t);
  await updateDoc(doc(owner(), 'studios/test-studio/announcements/event'), { goingCount: 1 });
  await commitSignup(
    'test-studio',
    'event',
    { id: 'legacy', status: 'yes', name: 'Private name' },
    false
  );
  assert.equal(
    (await listAnnouncements('test-studio', ownerToken())).find((x) => x.slug === 'event')
      .goingCount,
    0
  );
  assert.equal(
    (await getDoc(doc(owner(), 'studios/test-studio/announcements/event/signups/legacy'))).exists(),
    false
  );
});

test('two owners cannot read, enumerate or change each other private data', async (t) => {
  routeRestToEmulator(t);
  await recordView('studios/test-studio');
  const events = await getDocs(collection(owner(), 'studios/test-studio/viewEvents'));
  assert.equal(events.size, 1);
  for (const db of [guest(), environment.authenticatedContext('other').firestore()]) {
    for (const path of [
      'studios/test-studio',
      'studios/test-studio/private/history',
      'studios/test-studio/announcements/event',
      'studios/test-studio/announcements/draft',
      'studios/test-studio/announcements/event/signups/legacy',
      events.docs[0].ref.path,
    ]) {
      await assertFails(getDoc(doc(db, path)));
    }
    for (const path of [
      'studios',
      'studios/test-studio/announcements',
      'studios/test-studio/viewEvents',
      'studios/test-studio/announcements/event/signups',
      'studios/test-studio/announcements/event/receipts',
    ]) {
      await assertFails(getDocs(collection(db, path)));
    }
    await assertFails(updateDoc(doc(db, 'studios/test-studio'), { name: 'Changed' }));
    await assertFails(
      updateDoc(doc(db, 'studios/test-studio/announcements/event'), { title: 'Changed' })
    );
    await assertFails(updateDoc(doc(db, events.docs[0].ref.path), { target: 'standing' }));
    await assertFails(deleteDoc(doc(db, events.docs[0].ref.path)));
    await assertFails(deleteDoc(doc(db, 'studios/test-studio/announcements/event/signups/legacy')));
    await assertFails(setDoc(doc(db, 'studios/test-studio/public/board'), { name: 'Changed' }));
    await assertFails(setDoc(doc(db, 'studios/test-studio/private/history'), { entries: '[]' }));
  }
  await assertFails(getDoc(doc(owner(), 'studios/other-studio')));
  await assertSucceeds(getDoc(doc(owner(), 'studios/test-studio')));
  await assertSucceeds(
    getDocs(query(collection(owner(), 'studios'), where('ownerUid', '==', 'owner')))
  );
});

test('public projections reject private fields and values not in owner content', async () => {
  const board = (await getDoc(doc(guest(), 'studios/test-studio/public/board'))).data();
  const event = (
    await getDoc(doc(guest(), 'studios/test-studio/publicAnnouncements/event'))
  ).data();
  for (const data of [board, event]) {
    for (const field of [
      'ownerUid',
      'views',
      'viewsDay',
      'goingCount',
      'declinedCount',
      'standingHistory',
      'createdAt',
    ])
      assert.equal(data[field], undefined);
  }
  for (const [path, data] of [
    ['studios/test-studio/public/board', board],
    ['studios/test-studio/publicAnnouncements/event', event],
  ]) {
    for (const field of ['ownerUid', 'views', 'goingCount', 'privateNotes'])
      await assertFails(setDoc(doc(owner(), path), { ...data, [field]: 1 }));
  }
  await assertFails(
    setDoc(doc(owner(), 'studios/test-studio/public/board'), { ...board, name: 'Different' })
  );
  await updateDoc(doc(owner(), 'studios/test-studio/announcements/event'), { visibility: 'off' });
  await assertFails(getDoc(doc(guest(), 'studios/test-studio/publicAnnouncements/event')));
});

test('visit events have a server timestamp and stay with the URL studio', async (t) => {
  routeRestToEmulator(t);
  await recordView('studios/test-studio');
  await recordView('studios/test-studio');
  await recordView('studios/other-studio');
  assert.equal((await getStudioBySlug('test-studio', ownerToken())).views, 2);
  const otherToken = createMockUserToken({ sub: 'other' }, projectId);
  assert.equal((await getStudioBySlug('other-studio', otherToken)).views, 1);
  await assert.rejects(getStudioBySlug('test-studio', otherToken));
  const id = crypto.randomUUID();
  await assertFails(
    setDoc(doc(guest(), 'studios/test-studio/viewEvents/' + id), {
      target: 'board',
      recordedAt: new Date(0),
    })
  );
  await assertFails(
    setDoc(doc(guest(), 'studios/test-studio/viewEvents/' + id), {
      target: 'announcement:draft',
      recordedAt: serverTimestamp(),
    })
  );
  await assertFails(
    setDoc(doc(guest(), 'studios/test-studio/viewEvents/' + id), {
      target: 'board',
      recordedAt: serverTimestamp(),
      views: 100,
    })
  );
});

test('private invitations cannot be listed or checked for another email', async (t) => {
  routeRestToEmulator(t);
  assert.equal(await isAllowed('owner@example.test', ownerToken()), true);
  assert.equal(await isAllowed('', ownerToken()), false);
  const other = environment
    .authenticatedContext('other', { email: 'other@example.test', email_verified: true })
    .firestore();
  for (const db of [guest(), other]) {
    await assertFails(getDoc(doc(db, 'panelAccess/owner@example.test')));
    await assertFails(getDocs(collection(db, 'panelAccess')));
    await assertFails(setDoc(doc(db, 'panelAccess/other@example.test'), { enabled: true }));
  }
  const data = { ownerUid: 'other', name: 'Other', standingText: '', createdAt: '2026-09-16' };
  await assertFails(setDoc(doc(other, 'studios/uninvited'), data));
  const invited = environment
    .authenticatedContext('owner', { email: 'owner@example.test', email_verified: true })
    .firestore();
  await assertSucceeds(setDoc(doc(invited, 'studios/invited'), { ...data, ownerUid: 'owner' }));
  const created = await createStudio({
    name: 'New isolated studio',
    ownerUid: 'owner',
    token: ownerToken(),
  });
  const publicBoard = await getDoc(doc(guest(), `studios/${created.slug}/public/board`));
  assert.equal(publicBoard.data().name, 'New isolated studio');
  assert.equal(publicBoard.data().ownerUid, undefined);
  await assertFails(getDoc(doc(other, `studios/${created.slug}`)));
  const collision = await createStudio({
    name: 'Other studio',
    ownerUid: 'owner',
    token: ownerToken(),
  });
  assert.equal(collision.slug, 'other-studio-2');
});

test('migration projection writes preserve existing private data and historical totals', async (t) => {
  routeRestToEmulator(t);
  await updateDoc(doc(owner(), 'studios/test-studio'), {
    views: 99,
    standingHistory: 'legacy history',
  });
  await commitWrites([updateWrite('studios/test-studio', {})], ownerToken());
  const data = (await getDoc(doc(owner(), 'studios/test-studio'))).data();
  assert.equal(data.name, 'Studio');
  assert.equal(data.views, 99);
  assert.equal(data.standingHistory, 'legacy history');
  const publicData = (await getDoc(doc(guest(), 'studios/test-studio/public/board'))).data();
  assert.equal(publicData.views, undefined);
  assert.equal(publicData.standingHistory, undefined);
});

test('owners save a fully populated legacy card repeatedly', async (t) => {
  routeRestToEmulator(t);
  await environment.withSecurityRulesDisabled(async (context) => {
    await updateDoc(doc(context.firestore(), 'studios/test-studio'), {
      viewsDay: 1,
      viewsWeek: 1,
      viewsMonth: 1,
      viewsYear: 1,
      viewsDayKey: '2026-09-21',
      viewsWeekKey: '2026-09-21',
      viewsMonthKey: '2026-09',
      viewsYearKey: '2026',
      logoData: '',
      logoScale: 1,
      logoOffsetX: 0,
      logoOffsetY: 0,
      standingOnBoard: true,
      standingCustomArt: '',
      standingHistory: '[]',
    });
  });
  for (let index = 0; index < 3; index++) {
    await saveStandingBoard(
      'test-studio',
      { title: 'Updated ' + index, body: 'Description', customArt: '', bodyAlign: 'center' },
      {},
      ownerToken()
    );
  }
  assert.equal(
    (await getDoc(doc(guest(), 'studios/test-studio/public/board'))).data().standingTitle,
    'Updated 2'
  );
});
