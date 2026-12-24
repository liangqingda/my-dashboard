import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  groupRowsByTag,
  visibleGroupRows,
} from '../../src/utils/grouped-rows.ts';

/** 造一行：只有类型与时间有意义（时间就是段序比的字段） */
const row = (id: string, key: string, label: string, ms: number) => ({
  id,
  tag: { key, label },
  updatedMs: ms,
});

describe('按条目类型切段', () => {
  it('段按段内最新时间倒序，段内保持传入顺序，空类型不出段', () => {
    const rows = [
      row('a', 'note', '笔记', 100),
      row('b', 'archived', '已归档', 300),
      row('c', 'note', '笔记', 200),
    ];
    const groups = groupRowsByTag(
      rows,
      (item) => item.tag,
      (item) => item.updatedMs,
    );

    assert.deepEqual(
      groups.map((group) => [group.key, group.rows.map((item) => item.id)]),
      [
        ['archived', ['b']],
        ['note', ['a', 'c']],
      ],
    );
  });

  it('同刻开工按段键稳定，不变来变去', () => {
    const rows = [row('a', 'note', '笔记', 100), row('b', 'archived', '已归档', 100)];
    const first = groupRowsByTag(rows, (item) => item.tag, (item) => item.updatedMs);
    const second = groupRowsByTag(rows, (item) => item.tag, (item) => item.updatedMs);

    assert.deepEqual(
      first.map((group) => group.key),
      second.map((group) => group.key),
    );
  });

  it('固定段恒置顶，其余段按时间倒序', () => {
    const rows = [
      row('a', 'note', '笔记', 200),
      row('b', 'directory', '目录', 50),
      row('c', 'note', '笔记', 100),
    ];
    const groups = groupRowsByTag(
      rows,
      (item) => item.tag,
      (item) => item.updatedMs,
      ['directory'],
    );

    assert.deepEqual(
      groups.map((group) => [group.key, group.rows.map((item) => item.id)]),
      [
        ['directory', ['b']],
        ['note', ['a', 'c']],
      ],
    );
  });

  it('没有行时不出段', () => {
    assert.deepEqual(
      groupRowsByTag([], (item: ReturnType<typeof row>) => item.tag, (item) => item.updatedMs),
      [],
    );
  });
});

describe('分组视图里真正铺出来的行', () => {
  const groups = [
    { key: 'note', rows: [row('a', 'note', '笔记', 100)] },
    { key: 'archived', rows: [row('b', 'archived', '已归档', 200)] },
  ];

  it('平铺（没有段）就是全部行', () => {
    const rows = groups.flatMap((group) => group.rows);

    assert.deepEqual(
      visibleGroupRows(rows, null, new Set()).map((item) => item.id),
      ['a', 'b'],
    );
  });

  it('收起的段不铺行，其余段按段序铺开', () => {
    assert.deepEqual(
      visibleGroupRows(
        groups.flatMap((group) => group.rows),
        groups,
        new Set(['note']),
      ).map((item) => item.id),
      ['b'],
    );
  });
});
