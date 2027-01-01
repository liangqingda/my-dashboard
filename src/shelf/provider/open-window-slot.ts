/**
 * 窗口槽位：开窗 / 换窗 / 装回内容只差 `animate`、`direction` 与恢复序号。
 * 只按入参拼一份槽位，不碰状态，调用方自己决定什么时候换上去。
 */

import type { PointerOrigin } from '@/utils/pointer-origin';

import type { ShelfWindowSlot } from '../shelf-window';
import type { ShelfEntry, ShelfWindowOpenedFrom } from '../types';
import type { ShelfSlideDirection } from '../utils/shelf-motion';
import { slideDirectionOf } from '../utils/shelf-slide';
import { resetsContentInPlace } from '../windows/registry';

export const openWindowSlot = (
  Component: ShelfWindowSlot['Component'],
  entry: ShelfEntry,
  openedFrom: ShelfWindowOpenedFrom,
  anchor: PointerOrigin | null,
  animate: ShelfWindowSlot['animate'],
): ShelfWindowSlot => ({
  Component,
  animate,
  anchor,
  contentEntry: entry,
  entry,
  openedFrom,
  phase: 'opening',
  removeOnExit: false,
});

type SwitchWindowSlotOptions = {
  Component: ShelfWindowSlot['Component'];
  entry: ShelfEntry;
  openedFrom: ShelfWindowOpenedFrom;
  anchor: PointerOrigin | null;
  /** 全屏中原地换内容：不摆滑动起点、也不记方向 */
  inPlace: boolean;
  /** 调用方明说的方向（前后翻篇）：首尾贯穿时按它播，不再按条目先后猜 */
  direction?: ShelfSlideDirection;
  entries: readonly ShelfEntry[];
  fromId: string;
};

/** 已有窗换内容：普通切换按置物架顺序左右滑，全屏中给 `none` 原地换 */
export const switchWindowSlot = ({
  Component,
  entry,
  openedFrom,
  anchor,
  inPlace,
  direction,
  entries,
  fromId,
}: SwitchWindowSlotOptions): ShelfWindowSlot => {
  if (inPlace) {
    return openWindowSlot(Component, entry, openedFrom, anchor, 'none');
  }

  return {
    ...openWindowSlot(Component, entry, openedFrom, anchor, 'slide'),
    direction: direction ?? slideDirectionOf(entries, fromId, entry.id),
  };
};

/** 窗内翻到置物架外的内容后点回图标：槽位不重建，只换内容、+1 恢复序号 */
export const resetContentSlot = (
  current: ShelfWindowSlot,
  entry: ShelfEntry,
  openedFrom?: ShelfWindowOpenedFrom,
): ShelfWindowSlot => {
  const revision = current.revision ?? 0;

  return {
    ...current,
    animate: 'none',
    contentEntry: entry,
    entry,
    /* 不传就沿用这一窗原来的唤起方式；页面唤起的窗点图标「装回」时改按架口径 */
    openedFrom: openedFrom ?? current.openedFrom,
    mediaReady: false,
    phase: 'opening',
    removeOnExit: false,
    resetSeq: (current.resetSeq ?? 0) + 1,
    revision: resetsContentInPlace(entry.kind) ? revision : revision + 1,
  };
};
