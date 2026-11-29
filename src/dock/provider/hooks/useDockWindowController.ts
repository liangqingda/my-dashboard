/**
 * 程序坞窗口控制器：管理窗口槽、当前条目 id 与打开 / 收起 / 移除动作。
 * 条目存储仍由 Provider 持有，这里只读写传进来的引用，保证动画与状态同源。
 */

import { useCallback, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';

import type { UseDockModalStackResult } from '../../hooks/useDockModalStack';
import type { DockWindowSlot } from '../../dock-window';
import type { DockEntry, DockEntryDraft } from '../../types';
import {
  createDockEntry,
  removeDockEntry,
  upsertDockEntry,
} from '../../utils/dock-entries';
import { findDockSurface, slideWindowOut } from '../../utils/dock-motion';
import { notifyDockFull, notifyDockKindFull } from '../../utils/dock-notice';
import { findDockReturnTarget } from '../../utils/dock-return';
import { slideDirectionOf } from '../../utils/dock-slide';
import { dockOwnerEntry } from '../../utils/dock-window-target';
import { resetsContentInPlace } from '../../windows/registry';

import { useDockWindowDisposal } from './useDockWindowDisposal';
import { useDockWindowOpenIfDocked } from './useDockWindowOpenIfDocked';
import { useDockWindowOwner } from './useDockWindowOwner';
import { useDockWindowParking } from './useDockWindowParking';
import { useDockWindowReceiving } from './useDockWindowReceiving';
import { useDockWindowRestore } from './useDockWindowRestore';

type Params = {
  entries: readonly DockEntry[];
  entriesRef: MutableRefObject<DockEntry[]>;
  modalStack: UseDockModalStackResult['modalStack'];
  writeEntries: (next: DockEntry[]) => void;
};

export const useDockWindowController = ({
  entries,
  entriesRef,
  modalStack,
  writeEntries,
}: Params) => {
  const [windowSlot, setWindowSlotState] = useState<DockWindowSlot | null>(null);
  /** 窗口当前展示的条目 id；翻篇后可能已不在程序坞里 */
  const [windowEntryId, setWindowEntryIdState] = useState<string | null>(null);
  const windowRef = useRef<DockWindowSlot | null>(windowSlot);
  const windowEntryIdRef = useRef<string | null>(windowEntryId);

  const {
    ownerId: windowOwnerId,
    ownerRef: windowOwnerIdRef,
    writeOwner: writeWindowOwner,
  } = useDockWindowOwner();

  const writeWindowEntry = (id: string | null) => {
    windowEntryIdRef.current = id;
    setWindowEntryIdState(id);
  };

  const reportWindowEntry = useCallback(
    (id: string | null) => {
      if (windowRef.current === null) {
        return;
      }

      windowEntryIdRef.current = id;
      setWindowEntryIdState(id);
    },
    [],
  );

  const setWindow = (next: DockWindowSlot | null) => {
    windowRef.current = next;
    setWindowSlotState(next);

    if (next === null) {
      writeWindowEntry(null);
      writeWindowOwner(null);
    }
  };

  const ownerEntryOf = (slot: DockWindowSlot): DockEntry =>
    dockOwnerEntry(entriesRef.current, windowOwnerIdRef.current, slot.entry);

  /** 「虚位」与小飞入：条目进坞那一刻由它负责，另有 `markReceiving` 给收起动画占位 */
  const { clearReceiving, markReceiving, receiveEntry, receivingIds } =
    useDockWindowReceiving();

  const finishClosing = () => {
    const closing = windowRef.current;

    if (closing === null || closing.phase !== 'closing') {
      return;
    }

    if (closing.removeOnExit) {
      writeEntries(
        removeDockEntry(entriesRef.current, closing.removeId ?? closing.entry.id),
      );
    }

    clearReceiving(closing.contentEntry.id);
    setWindow(null);
  };

  /*
   * 收坞不卸载：停泊表与「收起 / 让位 / 接回」三个动作都在这个小 hook 里，
   * 这里只把窗控制器自己的读写交给它，保证两边同源。
   */
  const {
    parkedSlots,
    parkClosing: parkWindow,
    parkImmediate,
    release: releaseParked,
    reportMediaReady,
    takeBack,
  } = useDockWindowParking({
    clearReceiving,
    entriesRef,
    openSlot: setWindow,
    ownerEntryOf,
    windowRef,
    writeEntry: writeWindowEntry,
    writeOwner: writeWindowOwner,
  });

  /*
   * 瓦片直接收起：满员时整件事不发生——不写条目、不摆虚位、不飞入，
   * 只给一句「已满」，坞里已有的条目不因为这次点击被顶掉。
   */
  const collect = (
    draft: DockEntryDraft,
    sourceEl?: HTMLElement | null,
  ): boolean => {
    const entry = createDockEntry(draft, window.location.pathname);
    const { accepted, entries: next, kindFull } = upsertDockEntry(
      entriesRef.current,
      entry,
    );

    if (!accepted) {
      if (kindFull === undefined) {
        notifyDockFull();
      } else {
        notifyDockKindFull(kindFull);
      }

      return false;
    }

    writeEntries(next);
    receiveEntry(entry, sourceEl ?? null);

    return true;
  };

  const beginClosing = (
    slot: DockWindowSlot,
    removeOnExit: boolean,
    exit: 'minimize' | 'dismiss',
  ) => {
    if (slot.phase === 'closing') {
      return;
    }

    // 缩回图标前先占住虚位：程序坞收起时也会立即弹出，收坞动画才量得到最终落点
    if (exit === 'minimize') {
      markReceiving(slot.contentEntry.id);
    }

    setWindow({ ...slot, exit, phase: 'closing', removeOnExit });
  };

  /** 新窗：空场从图标中心长出；已有窗则按程序坞顺序整屏滑动切换，旧窗同时离场 */
  const activateEntry = (
    entry: DockEntry,
    Component: DockWindowSlot['Component'],
  ) => {
    const { current } = windowRef;

    if (current !== null) {
      if (current.phase === 'closing' || current.entry.id === entry.id) {
        return;
      }

      const openAsGenie: DockWindowSlot = {
        Component,
        animate: 'genie',
        contentEntry: entry,
        entry,
        phase: 'opening',
        removeOnExit: false,
      };

      const direction = slideDirectionOf(
        entriesRef.current,
        current.entry.id,
        entry.id,
      );

      /*
       * 可保活的旧窗（视频这类）：克隆照常左右滑出离场，真实实例直接停进停泊表藏起来——
       * 不跟着新窗一起被卸载，来回点两个视频都拿到原实例；新窗仍按左右滑入。
       */
      parkImmediate(current);
      slideWindowOut(findDockSurface(current.entry.id), direction);
      writeWindowEntry(entry.id);
      writeWindowOwner(entry.id);
      setWindow({ ...openAsGenie, animate: 'slide', direction });

      return;
    }

    writeWindowEntry(entry.id);
    writeWindowOwner(entry.id);
    setWindow({
      Component,
      animate: 'genie',
      contentEntry: entry,
      entry,
      phase: 'opening',
      removeOnExit: false,
    });
  };

  /**
   * 窗内翻到程序坞外的内容后点回它挂着的图标：把这一条的快照重新装进这扇窗，不收起。
   * `entry` 换成这一条，窗的根节点跟着换；窗本身（槽位）不重建、也不跑开合动画。
   *
   * 装回去有两种：默认换一个 `revision` 让宿主重挂窗口体；视频这类（`resetsContentInPlace`）
   * 只 +1 `resetSeq`，由窗自己把内容装回快照——重挂就得新挂一支 `<video>`，文件从头再读一遍，
   * 点回自己那颗图标时不该有这个代价。
   */
  const resetContent = (entry: DockEntry) => {
    const { current } = windowRef;

    if (current === null || current.phase === 'closing') {
      return;
    }

    // 先把「当前显示」改回它自己：图标那圈 hover 态当场消掉，等窗里重新上报同一条
    writeWindowEntry(entry.id);
    writeWindowOwner(entry.id);

    const revision = current.revision ?? 0;

    setWindow({
      ...current,
      animate: 'none',
      contentEntry: entry,
      entry,
      mediaReady: false,
      phase: 'opening',
      removeOnExit: false,
      resetSeq: (current.resetSeq ?? 0) + 1,
      revision: resetsContentInPlace(entry.kind) ? revision : revision + 1,
    });
  };

  const { restore, stepWindow } = useDockWindowRestore({
    activateEntry,
    beginClosing,
    entriesRef,
    modalStack,
    resetContent,
    resume: takeBack,
    windowEntryIdRef,
    windowOwnerIdRef,
    windowRef,
  });

  /*
   * 页面里点开的那一条如果已经收在坞里：由这一扇窗接回来，不再开第二扇
   * （三条例外交回页面，见 `useDockWindowOpenIfDocked`）。
   */
  const { openIfDocked } = useDockWindowOpenIfDocked({
    entriesRef,
    modalStack,
    restore,
    windowRef,
    writeEntries,
  });

  const { minimize, remove, requestCloseWindow } = useDockWindowDisposal({
    beginClosing,
    contentIdRef: windowEntryIdRef,
    entriesRef,
    ownerEntryOf,
    ownerIdRef: windowOwnerIdRef,
    receiveEntry,
    windowRef,
    writeEntries,
  });

  /**
   * 从程序坞移除：停着的那条要一起释放实例（没有图标可点，留着只会一直占着一路解码）。
   * 没显式给源元素（header X / 编辑模式点图标 / 其它入口）时，按页面标的落点找回飞目标；
   * 显式传 `null` 表示调用方明确不要飞（例如内容源头刚被删掉）。
   */
  const removeFromDock = (id: string, returnTo?: HTMLElement | null) => {
    releaseParked(id);
    remove(id, returnTo === undefined ? findDockReturnTarget(id) : returnTo);
  };

  return {
    activeEntryId:
      windowEntryId !== null && entries.some((entry) => entry.id === windowEntryId)
        ? windowEntryId
        : null,
    collect,
    finishClosing,
    minimize,
    openIfDocked,
    receivingIds,
    remove: removeFromDock,
    reportMediaReady,
    reportWindowEntry,
    requestCloseWindow,
    restore,
    stepWindow,
    parkWindow,
    parkedSlots,
    windowEntryId,
    windowOwnerId,
    windowSlot,
  };
};
