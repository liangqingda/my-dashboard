import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { groupByCategory } from '../../src/pages/TechNotes/utils/notes.ts';

/** 造一条最小记录：只有分组关心的分类与段内顺序有意义 */
const record = (
  id: string,
  category: string,
  addedAt: string,
  categoryName = '',
) => ({
  id,
  category,
  categoryName,
  title: id,
  summary: '',
  addedAt,
  publishedAt: '',
  sourceUrl: '',
  sourceTitle: '',
  routeOrder: '',
  tags: [],
  note: `tech-notes/${id}.md`,
  exists: true,
});

/** 索引里的分类清单（顺序即段序） */
const CATEGORIES = [
  { key: 'frontier', name: '前沿动态', count: 0 },
  { key: 'backend', name: '后端与接口', count: 0 },
  { key: 'database', name: '数据库', count: 0 },
];

describe('技术笔记分组', () => {
  it('段序跟分类清单，空分类不出段，段内保持传入顺序', () => {
    const groups = groupByCategory(
      [
        record('b', 'database', '2026-12-02T00:00:00+08:00'),
        record('a', 'frontier', '2026-12-03T00:00:00+08:00'),
        record('c', 'database', '2026-12-01T00:00:00+08:00'),
      ],
      CATEGORIES,
    );

    assert.deepEqual(
      groups.map((group) => group.key),
      ['frontier', 'database'],
    );
    assert.deepEqual(
      groups.map((group) => group.rows.map((row) => row.id)),
      [['a'], ['b', 'c']],
    );
    assert.deepEqual(
      groups.map((group) => group.label),
      ['前沿动态', '数据库'],
    );
  });

  it('清单外的分类与没有分类的记录排在清单之后，彼此按段标题排', () => {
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
      ['前沿动态', '未分类', '未知分类'],
    );
    assert.deepEqual(
      groups.at(-1)?.rows.map((row) => row.id),
      ['x'],
    );
  });

  it('没有记录时返回空数组', () => {
    assert.deepEqual(groupByCategory([], CATEGORIES), []);
  });
});