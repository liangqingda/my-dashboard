/**
 * 坞里「就地改条目身份」：媒体改名后，把指向旧路径的那一条换成新的。
 *
 * 条目 id 由内容派生（见 `utils/dock-content`），改名换路径就要换 id，所以这里换的是整条：
 * 同一格换成新的一条、顺序与收起时间不动，正开着的那扇窗的槽位一并换过去，动画给 `none`
 * ——宿主不会重播开窗、也不摆左右滑动。图标归属与「正在显示哪一条」改挂到新 id，
 * 收起时仍缩得回那颗图标。
 */

import type { MutableRefObject } from 'react';

import type { DockWindowSlot } from '../../dock-window';
import type { DockEntry, DockEntryDraft } from '../../types';
import { toDockEntry } from '../../utils/dock-entries';

type Params = {
  entriesRef: MutableRefObject<DockEntry[]>;
  /** 换窗口槽位：只写状态，不走收起 / 恢复那几条副作用 */
  setWindow: (next: DockWindowSlot | null) => void;
  windowEntryIdRef: MutableRefObject<string | null>;
  windowOwnerIdRef: MutableRefObject<string | null>;
  windowRef: MutableRefObject<DockWindowSlot | null>;
  writeEntries: (next: DockEntry[]) => void;
  writeWindowEntry: (id: string | null) => void;
  writeWindowOwner: (id: string | null) => void;
};

export const useDockWindowEntryUpdate = ({
  entriesRef,
  setWindow,
  windowEntryIdRef,
  windowOwnerIdRef,
  windowRef,
  writeEntries,
  writeWindowEntry,
  writeWindowOwner,
}: Params) => {
  /**
   * 把坞里 `fromId` 那条换成 `draft` 那一条，返回是否换成了。
   * 换不成（坞里没这条、或新 id 已被别的条目占着）时什么都不动，交给调用方只改窗口自己。
   */
  const updateEntryContent = (
    fromId: string,
    draft: DockEntryDraft,
  ): boolean => {
    const { current } = entriesRef;
    const previous = current.find((entry) => entry.id === fromId);
    const taken =
      draft.id !== fromId && current.some((entry) => entry.id === draft.id);

    if (previous === undefined || taken) {
      return false;
    }

    /* 来源页面与收起时间沿用旧的：坞里那一格不因为改名挪位 */
    const replacement = toDockEntry(draft, previous.page, previous.createdAt);

    writeEntries(
      current.map((entry) => (entry.id === fromId ? replacement : entry)),
    );

    if (windowEntryIdRef.current === fromId) {
      writeWindowEntry(replacement.id);
    }

    if (windowOwnerIdRef.current === fromId) {
      writeWindowOwner(replacement.id);
    }

    const slot = windowRef.current;

    if (slot !== null) {
      setWindow({
        ...slot,
        animate: 'none',
        contentEntry:
          slot.contentEntry.id === fromId ? replacement : slot.contentEntry,
        entry: slot.entry.id === fromId ? replacement : slot.entry,
        ...(slot.removeId === fromId ? { removeId: replacement.id } : {}),
      });
    }

    return true;
  };

  return { updateEntryContent };
};
