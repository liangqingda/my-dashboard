/**
 * 程序坞图标的「点一下」：恢复那扇窗、或前后翻篇。
 *
 * 三种情形各走一条路（见 `restore-dock-window` 的文件头）。这里多认一种：
 * 那条窗已经收进坞里但实例还在（停泊表，`useDockWindowParking`），就直接把实例接回「开着」，
 * 不按快照重开——省掉整段重新取数与视频初始化。
 */

import { useRef } from 'react';
import type { MutableRefObject } from 'react';

import type { UseDockModalStackResult } from '../../hooks/useDockModalStack';
import type { DockWindowSlot } from '../../dock-window';
import type { DockEntry } from '../../types';
import { dockStepIndex } from '../../utils/dock-window-target';
import { restoreDockWindow } from '../restore-dock-window';

type Params = {
  activateEntry: (
    entry: DockEntry,
    Component: DockWindowSlot['Component'],
  ) => void;
  beginClosing: (
    slot: DockWindowSlot,
    removeOnExit: boolean,
    exit: 'minimize' | 'dismiss',
  ) => void;
  entriesRef: MutableRefObject<DockEntry[]>;
  modalStack: UseDockModalStackResult['modalStack'];
  resetContent: (entry: DockEntry) => void;
  /** 停泊表里有这一条就把实例接回「开着」并返回 true；没有返回 false 交给快照恢复 */
  resume: (id: string) => boolean;
  windowEntryIdRef: MutableRefObject<string | null>;
  windowOwnerIdRef: MutableRefObject<string | null>;
  windowRef: MutableRefObject<DockWindowSlot | null>;
};

export const useDockWindowRestore = ({
  activateEntry,
  beginClosing,
  entriesRef,
  modalStack,
  resetContent,
  resume,
  windowEntryIdRef,
  windowOwnerIdRef,
  windowRef,
}: Params) => {
  /** 每次恢复 +1：后一次恢复顶掉前一次还没落地的异步结果 */
  const seqRef = useRef(0);

  const restore = (id: string) => {
    seqRef.current += 1;

    // 停泊表里还有这条实例：直接接回来，不按快照重开
    if (resume(id)) {
      return;
    }

    restoreDockWindow({
      activateEntry,
      beginClosing,
      contentIdRef: windowEntryIdRef,
      entriesRef,
      id,
      currentSeq: () => seqRef.current,
      modalStack,
      ownerIdRef: windowOwnerIdRef,
      resetContent,
      seq: seqRef.current,
      windowRef,
    });
  };

  /** 前后翻篇：按程序坞顺序换了内容，窗本身不动 */
  const stepWindow = (delta: -1 | 1): boolean => {
    const list = entriesRef.current;
    const index = dockStepIndex(
      list,
      windowEntryIdRef.current,
      windowOwnerIdRef.current,
    );

    if (index < 0 || list.length < 2) {
      return false;
    }

    restore(list[(index + delta + list.length) % list.length].id);

    return true;
  };

  return { restore, stepWindow };
};
