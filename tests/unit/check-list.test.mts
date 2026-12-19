import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  checkListState,
  checkListSummary,
  isCheckSelectionNarrowed,
  selectionAfterToggle,
  selectionAfterToggleAll,
  selectionAfterToggleGroup,
} from '../../src/components/fields/FreeCheckList/utils.ts';

const KEYS = ['note', 'error', 'practice'];

describe('checkListState', () => {
  it('空选择既不全选也不半选', () => {
    assert.deepEqual(checkListState(KEYS, []), {
      allSelected: false,
      partiallySelected: false,
    });
  });

  it('勾一部分是半选', () => {
    assert.deepEqual(checkListState(KEYS, ['note']), {
      allSelected: false,
      partiallySelected: true,
    });
  });

  it('勾满就是全选', () => {
    assert.deepEqual(checkListState(KEYS, [...KEYS]), {
      allSelected: true,
      partiallySelected: false,
    });
  });

  it('没有选项时不算全选，避免空清单亮着勾', () => {
    assert.deepEqual(checkListState([], []), {
      allSelected: false,
      partiallySelected: false,
    });
  });
});

describe('selectionAfterToggleAll', () => {
  it('未全选就全勾，已全勾就全部取消', () => {
    assert.deepEqual(selectionAfterToggleAll(KEYS, []), [...KEYS]);
    assert.deepEqual(selectionAfterToggleAll(KEYS, ['note']), [...KEYS]);
    assert.deepEqual(selectionAfterToggleAll(KEYS, [...KEYS]), []);
  });
});

describe('checkListSummary', () => {
  it('全选写「全部」，勾一部分报数量，一个没勾写「未选」', () => {
    assert.equal(checkListSummary(true, 10), '全部');
    assert.equal(checkListSummary(false, 2), '已选 2 项');
    assert.equal(checkListSummary(false, 0), '未选');
  });
});

describe('isCheckSelectionNarrowed', () => {
  it('勾满不算收窄，筛选图标不亮', () => {
    assert.equal(isCheckSelectionNarrowed(KEYS, [...KEYS]), false);
  });

  it('勾一部分算收窄', () => {
    assert.equal(isCheckSelectionNarrowed(KEYS, ['note']), true);
  });

  it('一个都没勾也算收窄（会筛成空）', () => {
    assert.equal(isCheckSelectionNarrowed(KEYS, []), true);
  });

  it('还没有选项时不算收窄', () => {
    assert.equal(isCheckSelectionNarrowed([], []), false);
  });
});

describe('selectionAfterToggle', () => {
  it('不在集合里就补上，在集合里就摘掉', () => {
    assert.deepEqual(selectionAfterToggle(KEYS, ['note'], 'error'), ['note', 'error']);
    assert.deepEqual(selectionAfterToggle(KEYS, ['note', 'error'], 'note'), ['error']);
  });

  it('不改变原有顺序', () => {
    assert.deepEqual(selectionAfterToggle(KEYS, ['error', 'note'], 'practice'), [
      'error',
      'note',
      'practice',
    ]);
  });

  it('全选态点某项只留这一项，不从全选里摘掉', () => {
    assert.deepEqual(selectionAfterToggle(KEYS, [...KEYS], 'error'), ['error']);
  });

  it('只剩这一项时点回它回到全选，不摘成空', () => {
    assert.deepEqual(selectionAfterToggle(KEYS, ['note'], 'note'), [...KEYS]);
  });
});

describe('selectionAfterToggleGroup', () => {
  const CHILDREN = ['verbal', 'detail'];

  it('组内全勾就整组清空并保留组外选中，没勾满就整组勾上', () => {
    assert.deepEqual(
      selectionAfterToggleGroup(KEYS, ['verbal', 'detail', 'note'], CHILDREN),
      ['note'],
    );
    assert.deepEqual(
      selectionAfterToggleGroup(KEYS, ['note'], CHILDREN),
      ['note', 'verbal', 'detail'],
    );
  });

  it('全选态点父组只留这一组子项', () => {
    assert.deepEqual(selectionAfterToggleGroup(KEYS, [...KEYS], CHILDREN), CHILDREN);
  });

  it('组隔离态点父组回到全选，不清成空', () => {
    assert.deepEqual(selectionAfterToggleGroup(KEYS, CHILDREN, CHILDREN), [...KEYS]);
  });
});
