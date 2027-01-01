/**
 * 页面里要开的那一扇，置物架里正收着同一条：不新开一扇，直接把架窗接回来。
 *
 * 与 `restore-shelf-window` 的区别：那边是「点了架里的图标」——正在显示就收起；
 * 这里起点是页面的一次打开，所以只在「架里确实收着、但此刻看不见」时才接管，
 * 其它情况一律交回页面自己，避免把一次打开变成收起。
 */

import type { MutableRefObject } from 'react';

import { readPointerOrigin } from '@/utils/pointer-origin';
import type { PointerOrigin } from '@/utils/pointer-origin';

import type { UseShelfModalStackResult } from '../../hooks/useShelfModalStack';
import type { ShelfWindowSlot } from '../../shelf-window';
import type { ShelfEntry, ShelfEntryDraft, ShelfWindowOpenedFrom } from '../../types';
import { createShelfEntry, upsertShelfEntry } from '../../utils/shelf-entries';

type Params = {
  /**
   * 架窗本来就开着、正显示这一条：只把口径换成「从列表打开」（窗内翻篇按页面列表、
   * 关窗回到点的那一格），不重开也不收起。
   */
  adopt: (
    entry: ShelfEntry,
    openedFrom: ShelfWindowOpenedFrom,
    anchor: PointerOrigin | null,
  ) => void;
  entriesRef: MutableRefObject<ShelfEntry[]>;
  /** 页面弹窗登记栈：有条目在，说明那扇弹窗本来就开着，装回隐藏态归页面自己 */
  modalStack: UseShelfModalStackResult['modalStack'];
  /**
   * 点图标同一套口径的恢复；这一次是页面点开，所以按 `page` 唤起，
   * 并把那一下的指针来源一起交出去（关窗落点的兜底，见 `@/utils/content-anchor`）。
   */
  restore: (
    id: string,
    openedFrom: ShelfWindowOpenedFrom,
    anchor?: PointerOrigin | null,
  ) => void;
  windowRef: MutableRefObject<ShelfWindowSlot | null>;
  writeEntries: (next: ShelfEntry[]) => void;
  /** 视频一类的格位上限（系统设置里的「视频缓存上限」） */
  videoLimit: number;
};

export const useShelfWindowOpenIfShelved = ({
  adopt,
  entriesRef,
  modalStack,
  restore,
  videoLimit,
  windowRef,
  writeEntries,
}: Params) => {
  const openIfShelved = (draft: ShelfEntryDraft): boolean => {
    const target = createShelfEntry(draft, window.location.pathname);

    if (!entriesRef.current.some((entry) => entry.id === target.id)) {
      return false;
    }

    const pageModalOpen = modalStack.current.some(
      (registration) => registration.id === target.id,
    );

    if (pageModalOpen) {
      return false;
    }

    const { current } = windowRef;

    if (current === null) {
      writeEntries(
        upsertShelfEntry(entriesRef.current, target, videoLimit).entries,
      );
      restore(target.id, 'page', readPointerOrigin());

      return true;
    }

    // 收起动画进行中：这扇窗马上就没有了，让页面照常开自己的弹窗，别两边都落空
    if (current.phase === 'closing') {
      return false;
    }

    /*
     * 架窗正显示这一条：已经看得见，不重开也不收起，但换口径——
     * 这一次是从列表里点开的，窗内翻篇就该按页面列表、关窗回到点的那一格，
     * 不能沿用「点了图标打开」的那一套（那扇窗的落点还是上一次的指针）。
     */
    if (current.contentEntry.id === target.id) {
      adopt(target, 'page', readPointerOrigin());

      return true;
    }

    writeEntries(
      upsertShelfEntry(entriesRef.current, target, videoLimit).entries,
    );
    restore(target.id, 'page', readPointerOrigin());

    return true;
  };

  return { openIfShelved };
};
