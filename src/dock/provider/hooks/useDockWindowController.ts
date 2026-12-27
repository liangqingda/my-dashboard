/**
 * 程序坞窗口控制器：管理窗口槽、当前条目 id 与打开 / 收起 / 移除动作。
 * 条目存储仍由 Provider 持有，这里只读写传进来的引用，保证动画与状态同源。
 */

import { useCallback, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';

import { useSettings } from '@/settings/hooks/useSettings';
import type { PointerOrigin } from '@/utils/pointer-origin';

import type { UseDockModalStackResult } from '../../hooks/useDockModalStack';
import type { DockWindowSlot } from '../../dock-window';
import type { DockEntry, DockEntryDraft, DockWindowOpenedFrom } from '../../types';
import {
  createDockEntry,
  removeDockEntry,
  upsertDockEntry,
} from '../../utils/dock-entries';
import { prepareDockWindowOutgoing } from '../../utils/dock-motion';
import { notifyDockKindFull } from '../../utils/dock-notice';
import { dockOwnerEntry } from '../../utils/dock-window-target';
import { defaultFullscreenSetting } from '../../windows/registry';
import { adoptDockWindow } from '../adopt-dock-window';
import { openWindowSlot, resetContentSlot, switchWindowSlot } from '../open-window-slot';

import { useDockWindowDisposal } from './useDockWindowDisposal';
import { useDockWindowOpenIfDocked } from './useDockWindowOpenIfDocked';
import { useDockWindowOwner } from './useDockWindowOwner';
import { useDockWindowParking } from './useDockWindowParking';
import { useDockWindowReceiving } from './useDockWindowReceiving';
import { useDockWindowRestore } from './useDockWindowRestore';

/**
 * 瓦片直接收进程序坞：该类格位占满时整件事不发生——不写条目、不摆虚位、不飞入，
 * 只给一句「最多 N 个视频」，坞里已有的条目不因为这次点击被顶掉。
 */
export const collectDockEntry = (
  draft: DockEntryDraft,
  sourceEl: HTMLElement | null,
  entriesRef: MutableRefObject<DockEntry[]>,
  writeEntries: (next: DockEntry[]) => void,
  videoLimit: number,
  receiveEntry: (entry: DockEntry, sourceEl: HTMLElement | null) => void,
): boolean => {
  const entry = createDockEntry(draft, window.location.pathname);
  const result = upsertDockEntry(entriesRef.current, entry, videoLimit);

  if (!result.accepted) {
    notifyDockKindFull(result.kindFull);

    return false;
  }

  writeEntries(result.entries);
  receiveEntry(entry, sourceEl);

  return true;
};

type Params = {
  entries: readonly DockEntry[];
  entriesRef: MutableRefObject<DockEntry[]>;
  modalStack: UseDockModalStackResult['modalStack'];
  /** 改这一扇坞窗的铺满会话态：空场开窗 / 窗收没时回到非全屏 */
  setWindowFullscreen: (active: boolean) => void;
  /** 这一扇窗此刻铺满没有：窗内换内容时据此决定会话带不带过去 */
  windowFullscreenRef: MutableRefObject<boolean>;
  /** 这一扇窗收没了（关闭 / 收进程序坞）时上报：它当时是否正铺满，收场由 Provider decide */
  onWindowClosed: (wasFullscreen: boolean) => void;
  writeEntries: (next: DockEntry[]) => void;
};

export const useDockWindowController = ({
  entries,
  entriesRef,
  modalStack,
  onWindowClosed,
  setWindowFullscreen,
  windowFullscreenRef,
  writeEntries,
}: Params) => {
  const [windowSlot, setWindowSlotState] = useState<DockWindowSlot | null>(null);
  /** 视频的图标格位与保活份数同取这一项（系统设置里的「视频缓存上限」） */
  const { settings } = useSettings();
  const videoLimit = settings.dockVideoLimit;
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
    /** 收没这一刻还铺满着没有：交给 Provider 决定「先退整屏、坞条默认展开」 */
    const wasFullscreen =
      next === null && windowRef.current !== null
        ? windowFullscreenRef.current
        : false;

    windowRef.current = next;
    setWindowSlotState(next);

    if (next === null) {
      writeWindowEntry(null);
      writeWindowOwner(null);
      // 这一扇窗收没了：铺满会话跟着结束，下次点图标按普通尺寸重开
      setWindowFullscreen(false);
      onWindowClosed(wasFullscreen);
    }
  };

  const ownerEntryOf = (slot: DockWindowSlot): DockEntry =>
    dockOwnerEntry(entriesRef.current, windowOwnerIdRef.current, slot.entry);
  /** 「虚位」与小飞入：条目进坞那一刻由它负责，另有 `markReceiving` 给收起动画占位 */
  const receiving = useDockWindowReceiving();
  const { clearReceiving, markReceiving, receiveEntry } = receiving;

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
  const parking = useDockWindowParking({
    clearReceiving,
    entriesRef,
    openSlot: setWindow,
    ownerEntryOf,
    parkedLimit: videoLimit,
    windowRef,
    writeEntry: writeWindowEntry,
    writeOwner: writeWindowOwner,
  });
  const { parkClosing: parkWindow, parkImmediate, reportMediaReady, takeBack } = parking;

  const beginClosing = (
    slot: DockWindowSlot,
    removeOnExit: boolean,
    exit: 'minimize' | 'dismiss',
  ) => {
    if (slot.phase === 'closing') {
      return;
    }

    // 缩回图标前先占住虚位：坞条收着时按「全屏里关窗」那一条决定展不展开（见 Provider）
    if (exit === 'minimize') {
      markReceiving(slot.contentEntry.id, 'shrink');
    }

    setWindow({ ...slot, exit, phase: 'closing', removeOnExit });
  };

  /** 新窗：空场从图标中心长出；已有窗则按程序坞顺序切换，整屏中原地换、不跑滑动 */
  const activateEntry = (
    entry: DockEntry,
    Component: DockWindowSlot['Component'],
    openedFrom: DockWindowOpenedFrom,
    anchor: PointerOrigin | null = null,
    inPlace = false,
    direction?: DockWindowSlot['direction'],
  ) => {
    const { current } = windowRef;

    if (current !== null) {
      if (current.phase === 'closing' || current.entry.id === entry.id) {
        return;
      }

      /*
       * 可保活的旧窗（视频这类）：真实实例直接停进停泊表藏起来，不跟着新窗一起被卸载。
       * 普通切换再造一份旧窗离场层给新窗推出去；全屏中原地换内容不跑滑动，也就没有离场层。
       */
      parkImmediate(current);
      // 原地切换只清上一趟可能留下的离场层，不再给这一趟造克隆
      prepareDockWindowOutgoing(inPlace ? null : current.entry.id);

      writeWindowEntry(entry.id);
      writeWindowOwner(entry.id);

      setWindow(
        switchWindowSlot({
          Component,
          direction,
          entry,
          openedFrom,
          anchor,
          inPlace,
          entries: entriesRef.current,
          fromId: current.entry.id,
        }),
      );

      return;
    }

    writeWindowEntry(entry.id);
    writeWindowOwner(entry.id);
    // 空场开窗：这一扇按全站「打开即全屏」定初始铺满；不继承上一次的铺满
    setWindowFullscreen(defaultFullscreenSetting(entry.kind, settings));
    setWindow(openWindowSlot(Component, entry, openedFrom, anchor, 'genie'));
  };

  /**
   * 窗内翻到程序坞外的内容后点回它挂着的图标：把这一条的快照重新装进这扇窗，不收起。
   * `entry` 换成这一条，窗的根节点跟着换；窗本身（槽位）不重建、也不跑开合动画。
   *
   * 装回去有两种：默认换一个 `revision` 让宿主重挂窗口体；视频这类（`resetsContentInPlace`）
   * 只 +1 `resetSeq`，由窗自己把内容装回快照——重挂就得新挂一支 `<video>`，文件从头再读一遍，
   * 点回自己那颗图标时不该有这个代价。
   */
  const resetContent = (entry: DockEntry, openedFrom?: DockWindowOpenedFrom) => {
    const { current } = windowRef;

    if (current === null || current.phase === 'closing') {
      return;
    }

    // 先把「当前显示」改回它自己：图标那圈 hover 态当场消掉，等窗里重新上报同一条
    writeWindowEntry(entry.id);
    writeWindowOwner(entry.id);
    setWindow(resetContentSlot(current, entry, openedFrom));
  };

  const { restore, stepWindow } = useDockWindowRestore({
    activateEntry,
    beginClosing,
    entriesRef,
    modalStack,
    resetContent,
    resume: takeBack,
    setWindowFullscreen,
    windowEntryIdRef,
    windowFullscreenRef,
    windowOwnerIdRef,
    windowRef,
  });

  /** 页面点开的那条已收在坞里：由那一扇窗接回来，不再开第二扇（例外见 hook）。 */
  const { openIfDocked } = useDockWindowOpenIfDocked({
    adopt: (entry, from, anchor) =>
      adoptDockWindow({ anchor, entry, openedFrom: from, setWindow, windowRef }),
    entriesRef, modalStack, restore, videoLimit, windowRef, writeEntries,
  });

  const disposal = useDockWindowDisposal({
    beginClosing,
    contentIdRef: windowEntryIdRef,
    entriesRef,
    ownerEntryOf,
    ownerIdRef: windowOwnerIdRef,
    receiveEntry,
    releaseAllParked: parking.releaseAll,
    restore,
    videoLimit,
    windowRef,
    writeEntries,
  });

  /** 从程序坞移除 / 内容已删：先释放停着的实例；`deleted: 'content'` 只摘条目不换窗 */
  const removeFromDock = (id: string, deleted?: 'content') => {
    parking.release(id);
    (deleted === 'content' ? disposal.removeDeleted : disposal.remove)(id);
  };

  /** 坞窗自己的「从程序坞移除」：同样先释放停泊实例，再摘条目、关掉这一窗 */
  const removeWindowEntry = (id: string) => {
    parking.release(id);
    disposal.removeWindowEntry(id);
  };

  return {
    activeEntryId:
      windowEntryId !== null && entries.some((entry) => entry.id === windowEntryId)
        ? windowEntryId
        : null,
    clear: disposal.clear,
    collect: (draft: DockEntryDraft, sourceEl?: HTMLElement | null) =>
      collectDockEntry(draft, sourceEl ?? null, entriesRef, writeEntries, videoLimit, receiveEntry),
    finishClosing,
    minimize: disposal.minimize,
    openIfDocked,
    ...receiving,
    remove: removeFromDock,
    removeWindowEntry,
    reportMediaReady,
    reportWindowEntry,
    requestCloseWindow: disposal.requestCloseWindow,
    restore,
    stepWindow,
    parkWindow,
    parkedSlots: parking.parkedSlots,
    windowEntryId,
    windowEntryIdRef,
    windowOwnerId,
    windowSlot,
  };
};
