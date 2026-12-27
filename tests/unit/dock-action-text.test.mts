import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { dockActionTextOf } from '../../src/components/modals/FreeModal/DockAction/utils.ts';

/**
 * 口径只有一条判据：「窗里正在显示的那一条」在不在坞里（`collected`）。
 * 已收录是移除这一档，未收录只加条目、不动窗（没有「加入并关闭」那一档）。
 */
describe('dockActionTextOf', () => {
  it('当前内容已收录：从程序坞移除这一条', () => {
    assert.deepEqual(dockActionTextOf({ collected: true }), {
      label: '从程序坞移除',
      tooltipLabel: '从程序坞移除',
    });
  });

  it('未收录：只加入程序坞、不关窗', () => {
    assert.deepEqual(dockActionTextOf({ collected: false }), {
      label: '加入程序坞',
      tooltipLabel: '加入程序坞（M）',
    });
  });
});
