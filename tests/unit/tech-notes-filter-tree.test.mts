import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildFilterEntries } from '../../src/pages/TechNotes/utils/filter-categories.ts';

/** 造一条最小分类：只有 key 与组织关心的字段有意义 */
const category = (
  key: string,
  name: string,
  groupName?: string,
) => ({
  key,
  name,
  count: 0,
  ...(groupName === undefined ? {} : { groupName }),
});

describe('技术笔记筛选清单组织', () => {
  it('顶层分类平铺，声明了分组的收成父组 + 子项，子项按 children 顺序', () => {
    const entries = buildFilterEntries(
      [
        category('frontier', '前沿动态'),
        category('interview-frontend', '前端', '面试'),
        category('interview-backend', '后端', '面试'),
        category('tool', '工具速查'),
      ],
      [
        {
          key: 'interview',
          name: '面试',
          children: ['interview-backend', 'interview-frontend'],
        },
      ],
    );

    assert.deepEqual(
      entries.map((entry) => entry.kind),
      ['category', 'group', 'category'],
    );

    const group = entries[1];

    assert.equal(group.kind, 'group');
    if (group.kind !== 'group') {
      return;
    }

    assert.equal(group.group.name, '面试');
    assert.deepEqual(
      group.children.map((child) => child.key),
      ['interview-backend', 'interview-frontend'],
    );
  });

  it('组块位置跟它在分类清单里第一个子项的位置走', () => {
    const entries = buildFilterEntries(
      [
        category('frontier', '前沿动态'),
        category('interview-frontend', '前端', '面试'),
        category('backend', '后端与接口'),
      ],
      [{ key: 'interview', name: '面试', children: ['interview-frontend'] }],
    );

    assert.deepEqual(
      entries.map((entry) =>
        entry.kind === 'group' ? `group:${entry.group.key}` : entry.category.key,
      ),
      ['frontier', 'group:interview', 'backend'],
    );
  });

  it('groups 为空时全部平铺，不丢分类', () => {
    const entries = buildFilterEntries(
      [
        category('frontier', '前沿动态'),
        category('interview-frontend', '前端', '面试'),
      ],
      [],
    );

    assert.deepEqual(
      entries.map((entry) => entry.kind),
      ['category', 'category'],
    );
  });

  it('带 groupName 但 groups 没声明的分类退回平铺', () => {
    const entries = buildFilterEntries(
      [category('interview-frontend', '前端', '面试')],
      [],
    );

    assert.equal(entries.length, 1);
    assert.equal(entries[0]?.kind, 'category');
  });

  it('组 children 引用清单外的键时过滤掉，子项只收清单里存在的', () => {
    const entries = buildFilterEntries(
      [category('interview-frontend', '前端', '面试')],
      [
        {
          key: 'interview',
          name: '面试',
          children: ['interview-backend', 'interview-frontend', 'missing'],
        },
      ],
    );

    assert.equal(entries.length, 1);
    const group = entries[0];

    assert.equal(group.kind, 'group');
    if (group.kind !== 'group') {
      return;
    }

    assert.deepEqual(
      group.children.map((child) => child.key),
      ['interview-frontend'],
    );
  });

  it('组声明了但清单里一个子分类都对不上时退回平铺，不留空父行', () => {
    const entries = buildFilterEntries(
      [category('frontier', '前沿动态')],
      [{ key: 'interview', name: '面试', children: ['interview-frontend'] }],
    );

    assert.deepEqual(
      entries.map((entry) => entry.kind),
      ['category'],
    );
  });
});
