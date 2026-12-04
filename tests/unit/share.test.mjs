import test from 'node:test';
import assert from 'node:assert/strict';
import { whatsappLink, posterShareData } from '../../public/js/share.js';

test('WhatsApp caption contains only the board URL', () => {
  const link = new URL(
    whatsappLink(
      {
        title: 'Ćwiczenia & oddech',
        whenText: 'Wtorek 18:00',
        price: '80',
        body: 'Opis\nDruga linia',
        linkUrl: 'https://example.test/map',
        linkLabel: 'Location',
      },
      'http://localhost:4173/pilates'
    )
  );
  assert.equal(link.searchParams.get('text'), 'http://localhost:4173/pilates');
});

test('visiting card text does not advertise signups', () => {
  const link = new URL(
    whatsappLink(
      { title: 'Studio', body: 'Opis', signupsEnabled: false },
      'http://localhost:4173/pilates'
    )
  );
  assert.equal(link.searchParams.get('text'), 'http://localhost:4173/pilates');
});

test('one share request contains the image and a single board link', () => {
  const file = new File(['png'], 'poster.png', { type: 'image/png' });
  const data = posterShareData(
    { title: 'Joga', body: 'Opis' },
    'http://localhost:4173/pilates',
    file
  );
  assert.deepEqual(data.files, [file]);
  assert.equal(data.text, 'http://localhost:4173/pilates');
});
