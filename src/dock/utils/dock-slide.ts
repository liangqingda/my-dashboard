/**
 * 程序坞内换窗的方向：按条目在程序坞里的先后算，往后点就向左滑，往前点就向右滑。
 */

import type { DockWindowSlot } from '../dock-window';

import type { DockSlideDirection } from './dock-motion';

type OrderedEntry = {
  id: string;
};

export const slideDirectionOf = (
  entries: readonly OrderedEntry[],
  fromId: string,
  toId: string,
): DockSlideDirection => {
  const from = entries.findIndex((entry) => entry.id === fromId);
  const to = entries.findIndex((entry) => entry.id === toId);

  return to >= 0 && from >= 0 && to < from ? 'prev' : 'next';
};

/**
 * 换窗落位：设置要滑动就按方向滑入；选了直接切换就给 `none`，
 * 宿主把残留几何清掉后原地亮出新窗，不写滑动起点。
 *
 * @param slot 新窗的槽位（已带内容条目与组件）
 * @param direction 换窗方向
 * @param slides 是否播滑动（跟系统设置「切换动效」同源）
 */
export const switchMotionSlot = (
  slot: DockWindowSlot,
  direction: DockSlideDirection,
  slides: boolean,
): DockWindowSlot =>
  slides
    ? { ...slot, animate: 'slide', direction }
    : { ...slot, animate: 'none' };
