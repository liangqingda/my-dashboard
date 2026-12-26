/**
 * 坞条此刻是否真的露在屏幕上：展开、至少有一条条目，且当前不在程序坞页。
 *
 * 收起时只剩右下角那一列按钮，空坞条按 0 透明度藏着（`data-empty`）——两种都不占底部那一条，
 * 弹窗就不该为一条看不见的坞条让位。坞条自己的渲染与弹窗的非全屏尺寸读同一份判据。
 * 程序坞页整条不画（见 `useDockBarHidden`），这一页从瓦片打开的坞窗也就不按「坞条上方那一块」铺满。
 */

import { useDockBarHidden } from './useDockBarHidden';
import { useDockOptional } from './useDock';

export const useDockBarShown = (): boolean => {
  const dock = useDockOptional();
  const hidden = useDockBarHidden();

  return !hidden && dock !== null && dock.dockOpen && dock.entries.length > 0;
};
