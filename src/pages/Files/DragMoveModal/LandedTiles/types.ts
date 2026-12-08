/**
 * 本次搬进这个文件夹的条目：按列表里的样子摆出来，点一下放回手卡。
 */

import type { LandedItem } from '../../hooks/use-drag-move/types';

/** 入参 */
export type LandedTilesProps = {
  /** 这一段是否已收起（折叠状态归调用方，与「文件夹」那一段同一份集合） */
  collapsed: boolean;
  /** 本次会话搬进当前这一层的条目（`targetDir` 已经是这一层） */
  items: LandedItem[];
  /** 点某一条：把这一条放回手卡（`tile` 是它此刻的 DOM，调用方据此播回流动画） */
  onReturn: (item: LandedItem, tile: HTMLElement) => void;
  /** 点段头切换这一段展开 / 收起 */
  onToggle: () => void;
};
