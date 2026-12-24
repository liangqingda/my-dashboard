import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  normalizeSearchPath,
  pathMatchesQuery,
} from '../../src/utils/path-search.ts';

describe('normalizeSearchPath', () => {
  it('剥掉前导 ./ 与斜杠', () => {
    assert.equal(normalizeSearchPath('./grammar/a.md'), 'grammar/a.md');
    assert.equal(normalizeSearchPath('/grammar/a.md'), 'grammar/a.md');
  });

  it('剥掉笔记目录前缀 notes/', () => {
    assert.equal(
      normalizeSearchPath('notes/grammar/a.md'),
      'grammar/a.md',
    );
  });

  it('大小写归一', () => {
    assert.equal(normalizeSearchPath('Notes/Grammar/A.MD'), 'grammar/a.md');
  });
});

describe('pathMatchesQuery', () => {
  const cases: Array<[string, string, boolean]> = [
    // 摘要存相对笔记目录，查询带完整仓库前缀
    [
      'english-output-practice/2026-12-18-1940-lost-borrowed-book.md',
      'notes/english-output-practice/2026-12-18-1940-lost-borrowed-book.md',
      true,
    ],
    // 两侧都带 notes/ 前缀
    ['notes/grammar/a.md', 'notes/grammar/a.md', true],
    // 子串：查询只要一段文件名
    ['grammar/grammar-a.md', 'grammar-a.md', true],
    // 反方向：存的路径更短、查询更全，剥前缀后包含即算
    ['grammar/a.md', 'notes/grammar/a.md', true],
    // 不相关路径不命中
    ['grammar/a.md', 'vocabulary/b.md', false],
  ];

  for (const [stored, query, expected] of cases) {
    it(`"${stored}" 匹配 "${query}" → ${expected}`, () => {
      assert.equal(pathMatchesQuery(stored, query), expected);
    });
  }

  it('空查询视为不筛', () => {
    assert.equal(pathMatchesQuery('grammar/a.md', '   '), true);
  });

  it('不带斜杠的纯文本只按普通子串比路径，不做反向包含', () => {
    assert.equal(pathMatchesQuery('notes/grammar/a.md', 'sample'), false);
    assert.equal(pathMatchesQuery('notes/grammar/a.md', 'a.md'), true);
  });
});
