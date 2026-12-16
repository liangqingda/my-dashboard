import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildCategoryPlan } from '../../src/pages/EnglishNotes/utils/category.ts';
import { groupNoteRows, toNoteRows } from '../../src/pages/EnglishNotes/utils/notes.ts';
import type { NoteSummary } from '../../src/pages/EnglishNotes/types.ts';

/** 造一条最小摘要：分组只关心分类键与更新时间，其余字段给空值兜底 */
const summary = (
  name: string,
  categoryKey: string,
  updatedAt: string,
  nextReviewAt: string | null = null,
  mastered = false,
): NoteSummary => ({
  name,
  recordId: '',
  categoryKey,
  nextReviewAt,
  topic: '',
  updatedAt,
  mastered,
});

/** 索引里的分类清单（顺序是分类排序列的回落顺序） */
const CATEGORIES = [
  { key: 'errors', label: '错题' },
  { key: 'phrases', label: '短语' },
  { key: 'usage', label: '用法' },
  { key: 'grammar', label: '语法' },
];

const notes = [
  summary('errors/errors-a.md', 'errors', '2026-12-12T09:55:00+08:00'),
  summary('phrases/phrases-a.md', 'phrases', '2026-12-15T07:08:00+08:00'),
  summary('phrases/phrases-b.md', 'phrases', '2026-12-12T10:48:00+08:00'),
  summary('usage/usage-a.md', 'usage', '2026-12-16T07:50:00+08:00'),
  summary('grammar/grammar-a.md', 'grammar', '2026-12-15T07:08:00+08:00'),
];

const plan = buildCategoryPlan(notes, CATEGORIES);

describe('英语笔记分组段序', () => {
  it('默认按组内最新更新时间倒序，并列回落分类清单顺序', () => {
    const groups = groupNoteRows(
      toNoteRows(notes, plan),
      plan,
      { key: 'updated', direction: 'desc' },
    );

    assert.deepEqual(
      groups.map((group) => group.key),
      ['usage', 'phrases', 'grammar', 'errors'],
    );
  });

  it('升序时组内最新时间旧的在前，并列仍回落清单顺序', () => {
    const groups = groupNoteRows(
      toNoteRows(notes, plan),
      plan,
      { key: 'updated', direction: 'asc' },
    );

    assert.deepEqual(
      groups.map((group) => group.key),
      ['errors', 'phrases', 'grammar', 'usage'],
    );
  });

  it('已归档笔记自成一段并固定排在最后，不参与时间排序', () => {
    const archived = [
      ...notes,
      summary('archived/phrases-old.md', 'phrases', '2026-12-10T00:00:00+08:00', null, true),
    ];

    const groups = groupNoteRows(
      toNoteRows(archived, plan),
      plan,
      { key: 'updated', direction: 'desc' },
    );

    assert.equal(groups.at(-1)?.key, 'mastered');
    assert.deepEqual(
      groups.map((group) => group.key),
      ['usage', 'phrases', 'grammar', 'errors', 'mastered'],
    );
  });
});
