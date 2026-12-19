import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import dayjs from 'dayjs';

import {
  buildCategoryMaps,
  buildColumns,
  filterItems,
  nextReviewLabel,
  sortItems,
} from '../../src/pages/GovJobNotes/utils/notes.ts';

/** 造一条最小条目：只有筛选 / 排序关心的字段有意义 */
const item = (overrides = {}) => ({
  categoryKey: 'reasoning',
  id: 'reasoning:sample',
  kind: 'note',
  lapseCount: 0,
  mastered: false,
  name: 'notes/reasoning/sample.md',
  nextReviewAt: null,
  reviewCount: 0,
  streak: 0,
  summary: '',
  tags: [],
  title: '样例',
  updatedAt: '2026-12-01T00:00:00+08:00',
  ...overrides,
});

const CATEGORIES = [
  { icon: '📖', key: 'verbal', name: '言语理解' },
  { icon: '🧩', key: 'reasoning', name: '判断推理' },
];

const MAPS = buildCategoryMaps(CATEGORIES);
const DAY = 'YYYY-MM-DD';
const today = dayjs().format(DAY);

describe('公考页的展示口径', () => {
  it('下次复习按「未排期 / 逾期 N 天 / 今天 / 明天 / 月-日」给文案', () => {
    assert.equal(nextReviewLabel(null), '未排期');
    assert.equal(nextReviewLabel(dayjs().subtract(2, 'day').format(DAY)), '逾期 2 天');
    assert.equal(nextReviewLabel(today), '今天');
    assert.equal(nextReviewLabel(dayjs().add(1, 'day').format(DAY)), '明天');
    assert.equal(
      nextReviewLabel(dayjs().add(10, 'day').format(DAY)),
      dayjs().add(10, 'day').format('MM-DD'),
    );
  });

  it('关键词与分类：命中标题、摘要、标签、分类名，分类按已选键保留', () => {
    const items = [
      item({ title: '增长率分母', tags: ['资料分析'] }),
      item({
        categoryKey: 'verbal',
        id: 'verbal:blank',
        kind: 'error',
        title: '逻辑填空呼应',
      }),
    ];
    const allCategories = CATEGORIES.map((category) => category.key);
    const apply = (condition) =>
      filterItems(
        items,
        { categoryKeys: allCategories, due: 'all', keyword: '', ...condition },
        MAPS,
      );

    assert.equal(apply({ keyword: '分母' }).length, 1);
    assert.equal(apply({ keyword: '资料分析' }).length, 1);
    assert.equal(apply({ keyword: '言语理解' }).length, 1);
    assert.equal(apply({ categoryKeys: ['verbal'] }).length, 1);
    assert.equal(apply({ categoryKeys: ['verbal', 'reasoning'] }).length, 2);
    assert.equal(apply({ categoryKeys: [] }).length, 0);
    assert.equal(apply({ keyword: '没这句' }).length, 0);
    assert.equal(apply({ due: 'overdue' }).length, 0);
    assert.equal(apply({ due: 'week' }).length, 0);
  });

  it('排序：分类按清单顺序，缺的下次复习两个方向都沉到最后', () => {
    const items = [
      item({ id: 'b', categoryKey: 'reasoning', nextReviewAt: null }),
      item({ id: 'a', categoryKey: 'verbal', nextReviewAt: today }),
      item({ id: 'c', categoryKey: 'reasoning', nextReviewAt: dayjs().add(3, 'day').format(DAY) }),
    ];

    assert.deepEqual(
      sortItems(items, { direction: 'asc', key: 'category' }, MAPS).map(({ id }) => id),
      ['a', 'b', 'c'],
    );
    assert.deepEqual(
      sortItems(items, { direction: 'asc', key: 'nextReview' }, MAPS).map(({ id }) => id),
      ['a', 'c', 'b'],
    );
    assert.deepEqual(
      sortItems(items, { direction: 'desc', key: 'nextReview' }, MAPS).map(({ id }) => id),
      ['c', 'a', 'b'],
    );
  });

  it('看板：空分类保留，清单没声明的分类追加在最后', () => {
    const columns = buildColumns(
      [item({ categoryKey: 'essay', id: 'essay:sample', name: 'notes/essay/sample.md' })],
      CATEGORIES,
    );

    assert.deepEqual(
      columns.map(({ key }) => key),
      ['verbal', 'reasoning', 'essay'],
    );
    assert.equal(columns[0].items.length, 0);
    assert.equal(columns[2].name, 'essay');
  });

  it('复习状态：已过期 / 今天 / 7 天内 / 未排期各档互不串', () => {
    const items = [
      item({ id: 'overdue', nextReviewAt: dayjs().subtract(1, 'day').format(DAY) }),
      item({ id: 'today', nextReviewAt: today }),
      item({ id: 'week', nextReviewAt: dayjs().add(3, 'day').format(DAY) }),
      item({ id: 'far', nextReviewAt: dayjs().add(10, 'day').format(DAY) }),
      item({ id: 'none', nextReviewAt: null }),
    ];
    const categoryKeys = CATEGORIES.map((category) => category.key);
    const apply = (due) =>
      filterItems(items, { categoryKeys, due, keyword: '' }, MAPS).map(
        ({ id }) => id,
      );

    assert.deepEqual(apply('overdue'), ['overdue']);
    assert.deepEqual(apply('today'), ['today']);
    assert.deepEqual(apply('week'), ['today', 'week']);
    assert.deepEqual(apply('unscheduled'), ['none']);
    assert.equal(apply('all').length, 5);
  });
});