import test from 'node:test';
import assert from 'node:assert/strict';
import { safeLink, linkData } from '../../public/js/content-link.js';
import { announcementData, standingData, standingAsAnnouncement } from '../../public/js/studio.js';
import { whatsappText } from '../../public/js/share.js';

test('optional links accept web URLs and reject executable or credential-bearing URLs', () => {
  assert.equal(
    safeLink(' https://example.test/map?q=studio '),
    'https://example.test/map?q=studio'
  );
  for (const value of [
    '',
    'javascript:alert(1)',
    'data:text/html,test',
    '/relative',
    'https://user:pass@example.test',
  ]) {
    assert.equal(safeLink(value), '');
  }
  assert.deepEqual(linkData({}), { linkUrl: '', linkLabel: '', linkColour: '' });
  assert.throws(() => linkData({ linkUrl: 'javascript:alert(1)' }));
});

test('both content types keep optional link and typography settings', () => {
  const fields = {
    linkUrl: 'https://example.test/map',
    linkLabel: 'Location',
    linkColour: '#e63388',
    titleAlign: 'left',
    bodyAlign: 'center',
    titleSize: 'large',
    bodySize: 'small',
    titleItalic: true,
    bodyItalic: true,
    headingBold: false,
    bodyBold: false,
  };
  for (const convert of [announcementData, standingData]) {
    const data = convert(fields);
    for (const [key, value] of Object.entries(fields)) assert.equal(data[key], value);
  }
  const studio = Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [
      'standing' + key[0].toUpperCase() + key.slice(1),
      value,
    ])
  );
  const card = standingAsAnnouncement(studio);
  for (const [key, value] of Object.entries(fields)) assert.equal(card[key], value);
  assert.equal(whatsappText(card, 'https://example.test/board'), 'https://example.test/board');
});
