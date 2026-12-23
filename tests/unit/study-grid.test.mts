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
