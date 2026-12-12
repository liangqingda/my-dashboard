import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  checkListState,
  checkListSummary,
  collapseAllSelected,
  selectionAfterToggle,
  selectionAfterToggleAll,
} from '../../src/components/fields/FreeCheckList/utils.ts';

const KEYS = ['note', 'error', 'practice'];

describe('checkListState', () => {
  it('空选择在 emptyMeansAll 时算全选，且不算半选', () => {
    assert.deepEqual(checkListState(KEYS, [], true), {
      allSelected: true,
      partiallySelected: false,
    });
  });

  it('空选择在显式全选时既不全选也不半选', () => {
    assert.deepEqual(checkListState(KEYS, [], false), {
      allSelected: false,
      partiallySelected: false,
    });
  });

  it('勾一部分是半选', () => {
    assert.deepEqual(checkListState(KEYS, ['note'], true), {
      allSelected: false,
      partiallySelected: true,
    });
  });

  it('勾满就是全选（两种口径一致）', () => {
    assert.deepEqual(checkListState(KEYS, [...KEYS], false), {
      allSelected: true,
      partiallySelected: false,
    });
    assert.deepEqual(checkListState(KEYS, [...KEYS], true), {
      allSelected: true,
      partiallySelected: false,
    });
  });

  it('没有选项时不算全选，避免空清单亮着勾', () => {
    assert.deepEqual(checkListState([], [], true), {
      allSelected: false,
      partiallySelected: false,
    });
  });
});

describe('selectionAfterToggleAll', () => {
  it('显式全选：未全选就全勾，已全勾就清空', () => {
    assert.deepEqual(selectionAfterToggleAll(KEYS, [], false), [...KEYS]);
    assert.deepEqual(selectionAfterToggleAll(KEYS, ['note'], false), [...KEYS]);
    assert.deepEqual(selectionAfterToggleAll(KEYS, [...KEYS], false), []);
  });

  it('空 = 不限：空本身就是全部，点「全部」永远回全勾', () => {
    assert.deepEqual(selectionAfterToggleAll(KEYS, [], true), [...KEYS]);
    assert.deepEqual(selectionAfterToggleAll(KEYS, [...KEYS], true), [...KEYS]);
    assert.deepEqual(selectionAfterToggleAll(KEYS, ['note'], true), [...KEYS]);
  });
});

describe('checkListSummary', () => {
  it('全选写「全部」，勾一部分报数量，一个没勾写「未选」', () => {
    assert.equal(checkListSummary(true, 10), '全部');
    assert.equal(checkListSummary(false, 2), '已选 2 项');
    assert.equal(checkListSummary(false, 0), '未选');
  });
});

describe('collapseAllSelected', () => {
  it('勾满收成空数组，存储里只留一种「不限」', () => {
    assert.deepEqual(collapseAllSelected(KEYS, [...KEYS]), []);
  });

  it('勾了一部分保持原样', () => {
    assert.deepEqual(collapseAllSelected(KEYS, ['note']), ['note']);
  });

  it('空数组保持空数组', () => {
    assert.deepEqual(collapseAllSelected(KEYS, []), []);
  });

  it('没有选项时不误判为勾满', () => {
    assert.deepEqual(collapseAllSelected([], []), []);
  });
});

describe('selectionAfterToggle', () => {
  it('不在集合里就补上，在集合里就摘掉', () => {
    assert.deepEqual(selectionAfterToggle(['note'], 'error'), ['note', 'error']);
    assert.deepEqual(selectionAfterToggle(['note', 'error'], 'note'), ['error']);
  });

  it('不改变原有顺序', () => {
    assert.deepEqual(selectionAfterToggle(['error', 'note'], 'practice'), [
      'error',
      'note',
      'practice',
    ]);
  });
});