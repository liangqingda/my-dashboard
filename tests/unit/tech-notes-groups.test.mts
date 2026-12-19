import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { groupByCategory } from '../../src/pages/TechNotes/utils/notes.ts';

/** 造一条最小记录：只有分组关心的分类与时间有意义，`updatedAt` 就是段序比的字段 */
const record = (
  id: string,
  category: string,
  updatedAt: string,
  categoryName = '',
) => ({
  id,
  category,
  categoryName,
  title: id,
  summary: '',
  addedAt: updatedAt,
  publishedAt: '',
  sourceUrl: '',
  sourceTitle: '',
  routeOrder: '',
  tags: [],
  note: `tech-notes/${id}.md`,
  exists: true,
  updatedAt,
});

/** 索引里的分类清单（只兜底同刻的先后，不再决定段序） */
const CATEGORIES = [
  { key: 'frontier', name: '前沿动态', count: 0 },
  { key: 'backend', name: '后端与接口', count: 0 },
  { key: 'database', name: '数据库', count: 0 },
];

describe('技术笔记分组', () => {
  it('段按组内最新更新时间倒序，空分类不出段，段内保持传入顺序', () => {
    const groups = groupByCategory(
      [
        record('b', 'database', '2026-12-05T00:00:00+08:00'),
        record('a', 'frontier', '2026-12-03T00:00:00+08:00'),
        record('c', 'database', '2026-12-01T00:00:00+08:00'),
      ],
      CATEGORIES,
    );

    assert.deepEqual(
      groups.map((group) => group.key),
      ['database', 'frontier'],
    );
    assert.deepEqual(
      groups.map((group) => group.rows.map((row) => row.id)),
      [['b', 'c'], ['a']],
    );
    assert.deepEqual(
      groups.map((group) => group.label),
      ['数据库', '前沿动态'],
    );
  });

  it('清单外的分类与没有分类的记录照常参与时间比较，不会被清单顺序压到后面', () => {
    const groups = groupByCategory(
      [
        record('x', 'unknown', '2026-12-03T00:00:00+08:00', '未知分类'),
        record('y', '', '2026-12-02T00:00:00+08:00'),
        record('z', 'frontier', '2026-12-01T00:00:00+08:00'),
      ],
      CATEGORIES,
    );

    assert.deepEqual(
      groups.map((group) => group.label),
      ['未知分类', '未分类', '前沿动态'],
    );
    assert.deepEqual(
      groups.at(-1)?.rows.map((row) => row.id),
      ['z'],
    );
  });

  it('没有记录时返回空数组', () => {
    assert.deepEqual(groupByCategory([], CATEGORIES), []);
  });
});