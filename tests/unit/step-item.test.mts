import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { stepItem } from '../../src/utils/step-item.ts';

const notes = ['a', 'b', 'c'];

describe('上一篇 / 下一篇：围着一份列表循环', () => {
  it('中间照常前后走', () => {
    assert.equal(stepItem(notes, 0, 1), 'b');
    assert.equal(stepItem(notes, 2, -1), 'b');
  });

  it('最后一篇的下一个是第一篇，第一篇的上一个是最后一篇', () => {
    assert.equal(stepItem(notes, 2, 1), 'a');
    assert.equal(stepItem(notes, 0, -1), 'c');
  });

  it('两篇时前后互为另一端', () => {
    const pair = ['a', 'b'];

    assert.equal(stepItem(pair, 1, 1), 'a');
    assert.equal(stepItem(pair, 0, -1), 'b');
  });

  it('没得可翻时给 undefined', () => {
    assert.equal(stepItem([], 0, 1), undefined);
    assert.equal(stepItem(['a'], 0, 1), undefined);
    assert.equal(stepItem(notes, -1, 1), undefined);
    assert.equal(stepItem(notes, 3, 1), undefined);
  });
});