/**
 * 从程序坞移除时的回飞落点：页面把「这条内容现在挂在哪儿」标在承载元素上
 * （`data-dock-return` = 条目 id），移除时按 id 找回那块元素。
 *
 * 只认页面上真正挂出来的元素：收起的分组、虚拟列表外、已经切走的页面都找不到，
 * 这时就按「没有落点」处理，调用方退回原来的淡出 / 直接移除，不去猜目标。
 */
export const findDockReturnTarget = (id: string): HTMLElement | null => {
  const targets = document.querySelectorAll<HTMLElement>('[data-dock-return]');

  for (const target of targets) {
    if (target.dataset.dockReturn !== id) {
      continue;
    }

    // display:none / 折叠起来的那一块没有盒子，飞过去只会落在空处
    return target.getClientRects().length > 0 ? target : null;
  }

  return null;
};
