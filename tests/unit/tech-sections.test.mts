import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildTechGridTree } from '../../src/tech/records/utils/grid.ts';
import { selectSection } from '../../src/tech/records/utils/section.ts';
import type { TechRecord } from '../../src/utils/tech-notes.ts';

const categories = [
  { key: 'database', name: '数据库', count: 3 },
  { key: 'typescript', name: 'TypeScript', count: 1 },
  { key: 'backend', name: '后端', count: 0 },
];
const records = [
  { category: 'database', note: 'solutions/database/sample.md' },
  { category: 'database', note: 'interviews/database/sample.md' },
  { category: 'database', note: 'frontier/database/sample.md' },
  { category: 'database', note: 'study/database/sample.md' },
  { category: 'typescript', note: 'frontier/typescript/ts7.md' },
] as TechRecord[];

describe('技术子页面按类型和领域浏览', () => {
  for (const directory of ['solutions', 'interviews', 'frontier'] as const) {
    it(`${directory} 只统计该目录的数据库文章，跨页同名文件互不影响`, () => {
      const result = selectSection(directory, records, categories, []);
      const tree = buildTechGridTree(
        result.records,
        result.categories,
        result.groups,
      );
      const folder = tree.folders.find((item) => item.label === '数据库');

      assert.deepEqual(tree.entries, []);
      assert.deepEqual(
        folder?.entries.map((r) => r.note),
        [`${directory}/database/sample.md`],
      );
      assert.equal(result.categories[0]?.count, 1);
      assert.equal(tree.folders.length, directory === 'frontier' ? 2 : 1);
      assert.equal(result.categories.length, tree.folders.length);
      assert.equal(categories[0]?.count, 3);
    });
  }

  it('前沿动态按领域展示，空领域和路径不符的记录不生成文件夹', () => {
    const bad = {
      ...records[0],
      note: 'frontier/typescript/mismatch.md',
    } as TechRecord;
    const result = selectSection('frontier', [bad], categories, []);

    assert.deepEqual(result, { records: [], categories: [], groups: [] });
  });
});
