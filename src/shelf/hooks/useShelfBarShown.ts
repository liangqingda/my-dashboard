/**
 * 架条此刻是否真的露在屏幕上：展开、至少有一条条目，且当前不在置物架页。
 *
 * 收起时只剩右下角那一列按钮，空架条按 0 透明度藏着（`data-empty`）——两种都不占底部那一条，
 * 弹窗就不该为一条看不见的架条让位。架条自己的渲染与弹窗的非全屏尺寸读同一份判据。
 * 置物架页整条不画（见 `useShelfBarHidden`），这一页从瓦片打开的架窗也就不按「架条上方那一块」铺满。
 */

import { useShelfBarHidden } from './useShelfBarHidden';
import { useShelfOptional } from './useShelf';

export const useShelfBarShown = (): boolean => {
  const shelf = useShelfOptional();
  const hidden = useShelfBarHidden();

  return !hidden && shelf !== null && shelf.shelfOpen && shelf.entries.length > 0;
};
