/**
 * 页面里要开的那一扇，程序坞里正收着同一条：不新开一扇，直接把坞窗接回来。
 *
 * 与 `restore-dock-window` 的区别：那边是「点了坞里的图标」——正在显示就收起；
 * 这里起点是页面的一次打开，所以只在「坞里确实收着、但此刻看不见」时才接管，
 * 其它情况一律交回页面自己，避免把一次打开变成收起。
 */

import type { MutableRefObject } from 'react';

import type { UseDockModalStackResult } from '../../hooks/useDockModalStack';
import type { DockWindowSlot } from '../../dock-window';
import type { DockEntry, DockEntryDraft } from '../../types';
import { createDockEntry, upsertDockEntry } from '../../utils/dock-entries';

type Params = {
  entriesRef: MutableRefObject<DockEntry[]>;
  /** 页面弹窗登记栈：有条目在，说明那扇弹窗本来就开着，装回隐藏态归页面自己 */
  modalStack: UseDockModalStackResult['modalStack'];
  /** 点图标同一套口径的恢复 */
  restore: (id: string) => void;
  windowRef: MutableRefObject<DockWindowSlot | null>;
  writeEntries: (next: DockEntry[]) => void;
};

export const useDockWindowOpenIfDocked = ({
  entriesRef,
  modalStack,
  restore,
  windowRef,
  writeEntries,
}: Params) => {
  const openIfDocked = (draft: DockEntryDraft): boolean => {
    const target = createDockEntry(draft, window.location.pathname);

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
      writeEntries(upsertDockEntry(entriesRef.current, target).entries);
      restore(target.id);

      return true;
    }

    // 收起动画进行中：这扇窗马上就没有了，让页面照常开自己的弹窗，别两边都落空
    if (current.phase === 'closing') {
      return false;
    }

    // 坞窗正显示这一条：已经看得见，不重开也不收起
    if (current.contentEntry.id === target.id) {
      return true;
    }

    writeEntries(upsertDockEntry(entriesRef.current, target).entries);
    restore(target.id);

    return true;
  };

  return { openIfDocked };
};
