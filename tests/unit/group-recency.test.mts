import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { sortGroupsWithPinned } from '../../src/utils/group-recency.ts';

/** 造一段：只有键与最新时间参与排序 */
const group = (key: string, ms: number) => ({ key, ms });

describe('分组段排序：固定段恒置顶，其余按最新时间倒序', () => {
  it('固定段排在最前，其余段按时间倒序', () => {
    const groups = [
      group('note', 100),
      group('directory', 50),
      group('archived', 300),
    ];

    const result = sortGroupsWithPinned(
      groups,
      (item) => item.ms,
      (item) => item.key,
      ['directory'],
    );

    assert.deepEqual(result.map((item) => item.key), [
      'directory',
      'archived',
      'note',
    ]);
  });

  it('多个固定段按清单先后，不按时间', () => {
    const groups = [group('b', 300), group('a', 100), group('c', 200)];

    const result = sortGroupsWithPinned(
      groups,
      (item) => item.ms,
      (item) => item.key,
      ['b', 'a'],
    );

    assert.deepEqual(result.map((item) => item.key), ['b', 'a', 'c']);
  });

  it('清单里不存在的固定段键直接跳过', () => {
    const groups = [group('note', 100), group('archived', 300)];

    const result = sortGroupsWithPinned(
      groups,
      (item) => item.ms,
      (item) => item.key,
      ['directory', 'missing'],
    );

    assert.deepEqual(result.map((item) => item.key), ['archived', 'note']);
  });

  it('不给固定段时退化为纯时间倒序', () => {
    const groups = [group('note', 100), group('archived', 300)];

    const result = sortGroupsWithPinned(
      groups,
      (item) => item.ms,
      (item) => item.key,
    );

    assert.deepEqual(result.map((item) => item.key), ['archived', 'note']);
  });
});
