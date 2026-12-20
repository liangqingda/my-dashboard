import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { TechCategory, TechCategoryGroup, TechRecord } from '../../src/utils/tech-notes.ts';
import type { StudyCategory, StudyRecord } from '../../src/utils/study-notes.ts';
import { buildTechGridTree } from '../../src/pages/TechNotes/utils/grid.ts';
import { buildStudyGridTree } from '../../src/pages/TechStudy/utils/grid.ts';

/** 造一条方案记录：只有分类与时间参与树的排序 */
const techRecord = (
  id: string,
  category: string,
  updatedAt: string,
): TechRecord =>
  ({
    id,
    category,
    categoryName: category,
    title: id,
    summary: '',
    addedAt: updatedAt,
    updatedAt,
  }) as unknown as TechRecord;

const techCategory = (key: string, name: string): TechCategory =>
  ({ key, name, count: 1 }) as TechCategory;

/** 造一篇学习笔记：只有路径与时间参与树的排序 */
const studyRecord = (path: string, updatedAt: string): StudyRecord =>
  ({
    path,
    title: path,
    category: path.split('/')[1] ?? '',
    categoryLabel: '',
    updatedAt,
  }) as StudyRecord;

const studyCategory = (key: string, label: string): StudyCategory => ({
  key,
  label,
  count: 1,
});

/** 只取这一层文件夹的名称，断言顺序用 */
const folderLabels = (node: { folders: { label: string }[] }): string[] =>
  node.folders.map((folder) => folder.label);

describe('技术方案网格：每一层文件夹按组内最新更新时间倒序', () => {
  const categories = [
    techCategory('db', '数据库'),
    techCategory('interview-backend', '后端'),
    techCategory('interview-ai', 'AI 应用与 LLM'),
  ];
  const groups: TechCategoryGroup[] = [
    { key: 'interview', name: '面试', children: ['interview-backend', 'interview-ai'] },
  ];

  it('顶级分类比父组新时排在父组前面，不再把父组恒放最前', () => {
    const tree = buildTechGridTree(
      [
        techRecord('a', 'db', '2026-01-05T00:00:00+08:00'),
        techRecord('b', 'interview-backend', '2026-01-01T00:00:00+08:00'),
        techRecord('c', 'interview-ai', '2026-01-02T00:00:00+08:00'),
      ],
      categories,
      groups,
    );

    assert.deepEqual(folderLabels(tree), ['数据库', '面试']);
  });

  it('父组把自己和子孙一起比：子分类较新时父组整体排前', () => {
    const tree = buildTechGridTree(
      [
        techRecord('a', 'db', '2026-01-01T00:00:00+08:00'),
        techRecord('b', 'interview-backend', '2026-01-01T00:00:00+08:00'),
        techRecord('c', 'interview-ai', '2026-01-09T00:00:00+08:00'),
      ],
      categories,
      groups,
    );

    assert.deepEqual(folderLabels(tree), ['面试', '数据库']);
  });

  it('父组内的子分类同样按时间倒序', () => {
    const tree = buildTechGridTree(
      [
        techRecord('a', 'db', '2026-01-01T00:00:00+08:00'),
        techRecord('b', 'interview-backend', '2026-01-01T00:00:00+08:00'),
        techRecord('c', 'interview-ai', '2026-01-09T00:00:00+08:00'),
      ],
      categories,
      groups,
    );
    const interview = tree.folders.find((folder) => folder.label === '面试');

    assert.deepEqual(folderLabels(interview ?? { folders: [] }), [
      'AI 应用与 LLM',
      '后端',
    ]);
  });

  it('同一时刻按清单顺序，父组排在其子分类之外的同刻项之前', () => {
    const same = '2026-01-01T00:00:00+08:00';
    const tree = buildTechGridTree(
      [
        techRecord('a', 'db', same),
        techRecord('b', 'interview-backend', same),
        techRecord('c', 'interview-ai', same),
      ],
      categories,
      groups,
    );

    assert.deepEqual(folderLabels(tree), ['面试', '数据库']);
  });
});

describe('技术笔记网格：每一层目录按目录内最新一篇倒序', () => {
  const categories = [studyCategory('backend', '后端')];

  it('子目录按目录内最新一篇排，不再按名称恒定', () => {
    const tree = buildStudyGridTree(
      [
        studyRecord('study/backend/Express/目录.md', '2026-01-09T00:00:00+08:00'),
        studyRecord('study/backend/缓存/一致性.md', '2026-01-01T00:00:00+08:00'),
        studyRecord('study/backend/Koa/目录.md', '2026-01-05T00:00:00+08:00'),
      ],
      categories,
    );
    const backend = tree.folders[0];

    assert.deepEqual(folderLabels(backend ?? { folders: [] }), [
      'Express',
      'Koa',
      '缓存',
    ]);
  });

  it('深一层的目录也按整棵子树的最新时间比', () => {
    const tree = buildStudyGridTree(
      [
        studyRecord('study/backend/A/浅.md', '2026-01-02T00:00:00+08:00'),
        studyRecord('study/backend/B/深/更深.md', '2026-01-08T00:00:00+08:00'),
      ],
      categories,
    );
    const backend = tree.folders[0];

    assert.deepEqual(folderLabels(backend ?? { folders: [] }), ['B', 'A']);
  });

  it('同一时刻按名称排，位置稳定；文件夹里的条目保持传入顺序', () => {
    const same = '2026-01-01T00:00:00+08:00';
    const tree = buildStudyGridTree(
      [
        studyRecord('study/backend/B/二.md', same),
        studyRecord('study/backend/A/一.md', same),
      ],
      categories,
    );
    const backend = tree.folders[0];

    assert.deepEqual(folderLabels(backend ?? { folders: [] }), ['A', 'B']);
    assert.deepEqual(
      backend?.folders[0]?.entries.map((entry) => entry.path),
      ['study/backend/A/一.md'],
    );
  });
});
