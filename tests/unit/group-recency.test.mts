import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { newestMsIn, sortGroupsByRecency } from '../../src/utils/group-recency.ts';

/** 造一段：只有键与最新时间参与排序 */
const group = (key: string, ms: number) => ({ key, ms });

describe('分组段排序：段按段内最新时间倒序', () => {
  it('最近更新过的段排最前', () => {
    const groups = [group('note', 100), group('directory', 50), group('archived', 300)];

    const result = sortGroupsByRecency(groups, (item) => item.ms);

    assert.deepEqual(
      result.map((item) => item.key),
      ['archived', 'note', 'directory'],
    );
  });

  it('同刻保持入参先后，顺序才稳定', () => {
    const groups = [group('b', 200), group('a', 200), group('c', 300)];

    const result = sortGroupsByRecency(groups, (item) => item.ms);

    assert.deepEqual(
      result.map((item) => item.key),
      ['c', 'b', 'a'],
    );
  });

  it('不给段时是空表', () => {
    assert.deepEqual(sortGroupsByRecency([], (item: ReturnType<typeof group>) => item.ms), []);
  });
});

describe('组内最新时间', () => {
  it('取最大值，空组是负无穷（天然沉到最后）', () => {
    assert.equal(newestMsIn([1, 5, 3], (value) => value), 5);
    assert.equal(newestMsIn([], (value: number) => value), Number.NEGATIVE_INFINITY);
  });
});
