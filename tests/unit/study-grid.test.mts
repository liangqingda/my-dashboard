import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildStudyGridTree } from '../../src/study/utils/grid.ts';
import type { StudyCategory, StudyRecord } from '../../src/utils/study-notes.ts';

const record = (path: string, category: string, categoryLabel: string): StudyRecord => ({
  category,
  categoryLabel,
  path,
  title: path,
  updatedAt: '2026-12-23T00:00:00.000Z',
});

describe('学习笔记网格树', () => {
  it('根目录 Markdown 直接显示在根层，不伪造一个分类文件夹', () => {
    const categories: StudyCategory[] = [
      { count: 1, key: '', label: '根目录' },
      { count: 1, key: 'database', label: '数据库' },
    ];
    const tree = buildStudyGridTree(
      [
        record('study/目录.md', '', '根目录'),
        record('study/database/目录.md', 'database', '数据库'),
      ],
      categories,
    );

    assert.deepEqual(tree.entries.map((item) => item.path), ['study/目录.md']);
    assert.deepEqual(tree.folders.map((item) => item.label), ['数据库']);
  });
});

describe('目录篇在每一层排第一', () => {
  const categories: StudyCategory[] = [
    { count: 0, key: '', label: '根目录' },
    { count: 3, key: 'database', label: '数据库' },
  ];

  it('按更新时间排（默认档）时也在最前', () => {
    const tree = buildStudyGridTree(
      [
        record('study/database/目录.md', 'database', '数据库'),
        record('study/database/新建的.md', 'database', '数据库'),
        record('study/database/旧的.md', 'database', '数据库'),
      ],
      categories,
    );

    assert.deepEqual(
      tree.folders.at(0)?.entries.map((item) => item.path),
      ['study/database/目录.md', 'study/database/新建的.md', 'study/database/旧的.md'],
    );
  });

  it('按目录顺序排时也压在第一，其余按目录篇的链接先后', () => {
    const tree = buildStudyGridTree(
      [
        record('study/database/目录.md', 'database', '数据库'),
        record('study/database/新建的.md', 'database', '数据库'),
        record('study/database/旧的.md', 'database', '数据库'),
      ],
      categories,
      {
        ordered: true,
        orders: { 'study/database': ['旧的.md', '新建的.md'] },
      },
    );

    assert.deepEqual(
      tree.folders.at(0)?.entries.map((item) => item.path),
      ['study/database/目录.md', 'study/database/旧的.md', 'study/database/新建的.md'],
    );
  });
});
