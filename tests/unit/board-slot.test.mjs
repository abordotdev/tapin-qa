import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MAX_ON_BOARD,
  canPutOnBoard,
  otherOnBoard,
  replaceOnBoardMessage,
  boardFullMessage,
} from '../../public/js/dates.js';

describe('board slot limit', () => {
  it('allows only one live announcement', () => {
    assert.equal(MAX_ON_BOARD, 1);
    const live = { slug: 'a', visibility: 'live', signupsUntil: '2099-01-01' };
    const draft = { slug: 'b', visibility: 'draft', signupsUntil: '2099-01-01' };
    assert.equal(canPutOnBoard([live], live), true);
    assert.equal(canPutOnBoard([live], draft), false);
    assert.equal(canPutOnBoard([live], null), false);
    assert.equal(canPutOnBoard([draft], null), true);
  });

  it('lists the other live item for replace dialog', () => {
    const live = {
      slug: 'warsztaty',
      title: 'Warsztaty',
      visibility: 'live',
      signupsUntil: '2099-01-01',
    };
    const next = { slug: 'flow', title: 'Flow', visibility: 'off', signupsUntil: '2099-01-01' };
    assert.deepEqual(
      otherOnBoard([live, next], next).map((entry) => entry.slug),
      ['warsztaty']
    );
    assert.match(replaceOnBoardMessage('Warsztaty'), /Warsztaty/);
    assert.match(boardFullMessage(), /jedno ogłoszenie/);
  });
});
