import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildSectionTree,
  selectSection,
} from '../../src/tech/records/utils/section.ts';
import type { TechDirectory } from '../../src/tech/records/utils/section.ts';
import type { TechRecord } from '../../src/utils/tech-notes.ts';

const categories = [
  { key: 'database', name: '数据库', count: 1 },
  { key: 'interview-backend', name: '后端', count: 1 },
  { key: 'interview-ai', name: 'AI', count: 0 },
  { key: 'frontier', name: '前沿动态', count: 1 },
];
const groups = [
  {
    key: 'interview',
    name: '面试',
    children: ['interview-backend', 'interview-ai'],
  },
];
const records = [
  { category: 'database', note: 'solutions/database/sample.md' },
  { category: 'interview-backend', note: 'interviews/backend/sample.md' },
  { category: 'frontier', note: 'frontier/sample.md' },
  { category: 'database', note: 'study/database/sample.md' },
] as TechRecord[];

const section = (directory: TechDirectory) => {
  const result = selectSection(directory, records, categories, groups);
  const tree = buildSectionTree(
    directory,
    result.records,
    result.categories,
    result.groups,
  );

  return { ...result, tree };
};

describe('技术子页面按目录分开浏览', () => {
  it('解决方案只显示业务领域，跨目录同名文件不会混入', () => {
    const result = section('solutions');

    assert.deepEqual(result.records, [records[0]]);
    assert.deepEqual(result.categories, [categories[0]]);
    assert.deepEqual(
      result.tree.folders.map((folder) => folder.label),
      ['数据库'],
    );
  });

  it('面试题直接显示方向，保留尚未收录题目的筛选项', () => {
    const result = section('interviews');

    assert.deepEqual(result.categories, categories.slice(1, 3));
    assert.deepEqual(
      result.tree.folders.map((folder) => folder.label),
      ['后端'],
    );
    assert.deepEqual(result.tree.folders[0]?.entries, [records[1]]);
  });

  it('前沿动态直接列文章，筛选为空时不生成占位文件夹', () => {
    const result = section('frontier');

    assert.deepEqual(result.tree.entries, [records[2]]);
    assert.deepEqual(result.tree.folders, []);
    assert.deepEqual(
      buildSectionTree('frontier', [], result.categories, []).entries,
      [],
    );
    assert.equal(records.length, 4);
  });
});
