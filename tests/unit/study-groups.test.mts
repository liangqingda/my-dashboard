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

/** 索引里的分类清单（只兜底同刻的先后，不再决定一级段序） */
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
  it('一级段按组内最新更新时间倒序，段内保持传入顺序，空分类不出段', () => {
    const groups = buildStudyGroups(
      [
        note('study/backend/连接池.md', 'backend', '后端', '2026-12-05T10:00:00+08:00'),
        ...TABLE_NOTES,
      ],
      CATEGORIES,
    );

    const firstLevel = groups.filter((group) => group.depth === 0);

    assert.deepEqual(
      firstLevel.map((group) => group.key),
      ['study/backend', 'study/database'],
    );
    assert.deepEqual(
      firstLevel.map((group) => group.label),
      ['后端', '数据库'],
    );
    assert.deepEqual(
      firstLevel.map((group) => group.count),
      [1, 4],
    );
  });

  it('清单外的分类排在清单之后，标题取记录自带的分类名', () => {
    const groups = buildStudyGroups(
      [note('study/other/x.md', 'other', '其他')],
      CATEGORIES,
    );

    assert.deepEqual(
      groups.map((group) => group.label),
      ['其他'],
    );
  });

  it('没有记录时返回空数组', () => {
    assert.deepEqual(buildStudyGroups([], CATEGORIES), []);
  });
});

describe('学习笔记分组：按目录层级', () => {
  it('同名笔记并进同名子段，本段直属的行先铺、子段随后', () => {
    const groups = buildStudyGroups(TABLE_NOTES, CATEGORIES);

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

describe('学习笔记分组：收起段', () => {
  const groups = buildStudyGroups(TABLE_NOTES, CATEGORIES);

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
