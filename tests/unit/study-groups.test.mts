import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildStudyGroups,
  visibleStudyGroups,
  visibleStudyRows,
} from '../../src/pages/TechStudy/utils/groups.ts';

/** 造一篇最小笔记：只有分组关心的路径、分类与时间有意义 */
const note = (
  path: string,
  category = 'database',
  categoryLabel = '数据库',
  updatedAt = '2026-12-01T10:00:00+08:00',
) => ({
  category,
  categoryLabel,
  path,
  title: (path.split('/').at(-1) ?? '').replace(/\.md$/u, ''),
  updatedAt,
});

/** 索引里的分类清单（顺序即一级段序） */
const CATEGORIES = [
  { count: 0, key: 'database', label: '数据库' },
  { count: 0, key: 'backend', label: '后端' },
];

/** 与 learn-tech 的 `study/database` 同构：表.md 是同名目录的索引 */
const TABLE_NOTES = [
  note('study/database/表.md'),
  note('study/database/表/创建表.md'),
  note('study/database/表/约束.md'),
  note('study/database/索引.md'),
];

describe('学习笔记分组：按分类', () => {
  it('一级段序跟分类清单，段内保持传入顺序，空分类不出段', () => {
    const groups = buildStudyGroups(
      [
        note('study/backend/连接池.md', 'backend', '后端'),
        ...TABLE_NOTES,
      ],
      CATEGORIES,
      { basis: 'category', nested: false },
    );

    assert.deepEqual(
      groups.map((group) => group.key),
      ['study/database', 'study/backend'],
    );
    assert.deepEqual(
      groups.map((group) => group.label),
      ['数据库', '后端'],
    );
    assert.deepEqual(
      groups[0]?.rows.map((row) => row.path),
      TABLE_NOTES.map((row) => row.path),
    );
    assert.deepEqual(
      groups.map((group) => group.count),
      [4, 1],
    );
  });

  it('清单外的分类排在清单之后', () => {
    const groups = buildStudyGroups(
      [note('study/other/x.md', 'other', '其他')],
      CATEGORIES,
      { basis: 'category', nested: false },
    );

    assert.deepEqual(
      groups.map((group) => group.label),
      ['其他'],
    );
  });

  it('没有记录时返回空数组', () => {
    assert.deepEqual(
      buildStudyGroups([], CATEGORIES, { basis: 'category', nested: false }),
      [],
    );
  });
});

describe('学习笔记分组：按目录层级细分', () => {
  it('同名笔记并进同名子段，本段直属的行先铺、子段随后', () => {
    const groups = buildStudyGroups(TABLE_NOTES, CATEGORIES, {
      basis: 'category',
      nested: true,
    });

    assert.deepEqual(
      groups.map((group) => group.key),
      ['study/database', 'study/database/表'],
    );
    assert.deepEqual(
      groups.map((group) => [group.depth, group.label, group.count]),
      [
        [0, '数据库', 4],
        [1, '表', 3],
      ],
    );
    assert.deepEqual(
      groups[0]?.rows.map((row) => row.path),
      ['study/database/索引.md'],
    );
    assert.deepEqual(
      groups[1]?.rows.map((row) => row.path),
      [
        'study/database/表.md',
        'study/database/表/创建表.md',
        'study/database/表/约束.md',
      ],
    );
    assert.deepEqual(groups[1]?.parents, ['study/database']);
  });

  it('没有同名笔记时子目录照样各成一段，更深的目录继续往下分层', () => {
    const groups = buildStudyGroups(
      [
        note('study/database/表/分区/分区表.md'),
        note('study/database/表/创建表.md'),
        note('study/database/索引.md'),
      ],
      CATEGORIES,
      { basis: 'category', nested: true },
    );

    assert.deepEqual(
      groups.map((group) => [group.key, group.depth]),
      [
        ['study/database', 0],
        ['study/database/表', 1],
        ['study/database/表/分区', 2],
      ],
    );
    assert.deepEqual(
      groups.map((group) => group.count),
      [3, 2, 1],
    );
    assert.deepEqual(groups[2]?.parents, ['study/database', 'study/database/表']);
  });
});

describe('学习笔记分组：按更新时间', () => {
  it('新的月份在前，读不出时间的收成最后一段', () => {
    const groups = buildStudyGroups(
      [
        note('study/database/a.md', 'database', '数据库', '2026-11-03T10:00:00+08:00'),
        note('study/database/b.md', 'database', '数据库', ''),
        note('study/database/c.md', 'database', '数据库', '2026-12-09T10:00:00+08:00'),
      ],
      CATEGORIES,
      { basis: 'updated', nested: true },
    );

    assert.deepEqual(
      groups.map((group) => [group.key, group.label, group.count]),
      [
        ['2026-12', '2026年12月', 1],
        ['2026-11', '2026年11月', 1],
        ['', '时间未知', 1],
      ],
    );
    assert.deepEqual(
      groups.map((group) => group.rows.map((row) => row.path)),
      [
        ['study/database/c.md'],
        ['study/database/a.md'],
        ['study/database/b.md'],
      ],
    );
    assert.deepEqual(
      groups.map((group) => group.depth),
      [0, 0, 0],
    );
  });
});

describe('学习笔记分组：收起段', () => {
  const groups = buildStudyGroups(TABLE_NOTES, CATEGORIES, {
    basis: 'category',
    nested: true,
  });

  it('收起一级段时子树整棵不铺，行也一并消失（段头留着，好再展开）', () => {
    const collapsed = new Set(['study/database']);

    assert.deepEqual(
      visibleStudyGroups(groups, collapsed).map((group) => group.key),
      ['study/database'],
    );
    assert.deepEqual(visibleStudyRows(TABLE_NOTES, groups, collapsed), []);
  });

  it('收起子段只让它自己的行不铺，祖先与别的段照旧', () => {
    const collapsed = new Set(['study/database/表']);
    const visibleGroups = visibleStudyGroups(groups, collapsed);

    assert.deepEqual(
      visibleGroups.map((group) => group.key),
      ['study/database', 'study/database/表'],
    );
    assert.deepEqual(
      visibleStudyRows(TABLE_NOTES, groups, collapsed).map((row) => row.path),
      ['study/database/索引.md'],
    );
  });

  it('不分组时行原样返回', () => {
    assert.deepEqual(visibleStudyRows(TABLE_NOTES, null, new Set()), TABLE_NOTES);
  });
});
