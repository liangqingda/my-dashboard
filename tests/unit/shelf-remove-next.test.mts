import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { shelfNeighborId } from '../../src/shelf/utils/shelf-window-target.ts';

/** 只要 `id`，其余字段与这条判据无关 */
const entriesOf = (...ids: string[]) =>
  ids.map((id) => ({ id })) as unknown as readonly { id: string }[];

/**
 * X 把这一颗从架里摘掉之后，窗该切到哪一条：取架里的下一格，末尾回第一格；
 * 架里没有别的条目（或这条本来就不在架里）就返回 `null`，那时窗只能关。
 */
describe('shelfNeighborId', () => {
  it('取下一格：中间那条换成它后面那条', () => {
    assert.equal(shelfNeighborId(entriesOf('a', 'b', 'c'), 'b'), 'c');
  });

  it('末尾那条回第一格', () => {
    assert.equal(shelfNeighborId(entriesOf('a', 'b', 'c'), 'c'), 'a');
  });

  it('架里只剩这一条时没有可切的下一条', () => {
    assert.equal(shelfNeighborId(entriesOf('a'), 'a'), null);
  });

  it('这条本来就不在架里：不拿它去算下一格', () => {
    assert.equal(shelfNeighborId(entriesOf('a', 'b'), 'x'), null);
  });

  it('空架同样没有下一条', () => {
    assert.equal(shelfNeighborId([], 'a'), null);
  });
});
