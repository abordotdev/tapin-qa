import test from 'node:test';
import assert from 'node:assert/strict';
import { scheduleDrafts } from '../../public/js/when.js';
import { priceItems, formatPrices } from '../../public/js/price.js';

test('both schedule modes and an empty weekly selection survive serialization', () => {
  const single = [{ title: 'One class', day: '', time: ':30' }];
  const state = scheduleDrafts(single);
  assert.deepEqual(state.switchTo('weekly', single), []);
  const restored = scheduleDrafts([], state.serialize([]));
  assert.equal(restored.mode(), 'weekly');
  assert.deepEqual(restored.switchTo('single', []), single);
  const weekly = [{ day: 'poniedzialek', weekly: true, title: 'Weekly class' }];
  restored.switchTo('weekly', single);
  restored.switchTo('single', weekly);
  const reopened = scheduleDrafts(single, restored.serialize(single));
  assert.deepEqual(reopened.switchTo('weekly', single), weekly);
});

test('labelled prices preserve optional rows and read legacy single prices', () => {
  assert.deepEqual(priceItems({ price: '80 zł' }), [{ label: '', amount: '80' }]);
  const content = {
    priceItems: JSON.stringify([
      { label: 'Single', amount: '80' },
      { label: 'Pass', amount: '330' },
      { label: 'Ask us', amount: '' },
      { label: '', amount: '' },
    ]),
  };
  assert.equal(formatPrices(content), 'Single — 80 zł\nPass — 330 zł\nAsk us');
  assert.deepEqual(priceItems({ price: '80', priceItems: '[]' }), []);
});
