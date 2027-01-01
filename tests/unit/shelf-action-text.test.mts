import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { shelfActionTextOf } from '../../src/components/modals/FreeModal/ShelfAction/utils.ts';

/**
 * 口径只有一条判据：「窗里正在显示的那一条」在不在架里（`collected`）。
 * 已收录是移除这一档，未收录只加条目、不动窗（没有「加入并关闭」那一档）。
 */
describe('shelfActionTextOf', () => {
  it('当前内容已收录：从置物架移除这一条', () => {
    assert.deepEqual(shelfActionTextOf({ collected: true }), {
      label: '从置物架移除',
      tooltipLabel: '从置物架移除',
    });
  });

  it('未收录：只加入置物架、不关窗', () => {
    assert.deepEqual(shelfActionTextOf({ collected: false }), {
      label: '加入置物架',
      tooltipLabel: '加入置物架（M）',
    });
  });
});
