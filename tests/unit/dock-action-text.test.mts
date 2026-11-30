import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { dockActionTextOf } from '../../src/components/modals/FreeModal/DockAction/utils.ts';

/**
 * 三档口径只有一条判据：「窗里正在显示的那一条」在不在坞里（`collected`）。
 * 已收录时不受系统设置影响，未收录时按「只加入 / 加入并关闭」分两档。
 */
describe('dockActionTextOf', () => {
  it('当前内容已收录：最小化到程序坞（两种设置都是这一档）', () => {
    for (const collectOnly of [true, false]) {
      assert.deepEqual(dockActionTextOf({ collected: true, collectOnly }), {
        label: '最小化到程序坞',
        tooltipLabel: '最小化到程序坞（⌘M）',
      });
    }
  });

  it('未收录 + 设置只加入：只加条目、不关窗', () => {
    assert.deepEqual(
      dockActionTextOf({ collected: false, collectOnly: true }),
      {
        label: '加入程序坞',
        tooltipLabel: '加入程序坞（不关闭弹窗）',
      },
    );
  });

  it('未收录 + 设置加入并关闭：收进去并收起这一窗', () => {
    assert.deepEqual(
      dockActionTextOf({ collected: false, collectOnly: false }),
      {
        label: '关闭并收起到程序坞',
        tooltipLabel: '关闭并收起到程序坞（⌘M）',
      },
    );
  });
});
