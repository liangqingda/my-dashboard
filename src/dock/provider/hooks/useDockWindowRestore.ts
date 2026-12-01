/**
 * 程序坞图标的「点一下」：恢复那扇窗、或前后翻篇。
 *
 * 三种情形各走一条路（见 `restore-dock-window` 的文件头）。这里多认一种：
 * 那条窗已经收进坞里但实例还在（停泊表，`useDockWindowParking`），就直接把实例接回「开着」，
 * 不按快照重开——省掉整段重新取数与视频初始化。
 */

import { useRef } from 'react';
import type { MutableRefObject } from 'react';

import { handOffBrowserFullscreen } from '@/hooks/useBrowserFullscreen';
import type { PointerOrigin } from '@/utils/pointer-origin';

import type { UseDockModalStackResult } from '../../hooks/useDockModalStack';
import type { DockWindowSlot } from '../../dock-window';
import type { DockEntry, DockWindowOpenedFrom } from '../../types';
import { dockStepIndex } from '../../utils/dock-window-target';
import { usesBrowserFullscreen } from '../../windows/registry';
import { restoreDockWindow } from '../restore-dock-window';

type Params = {
  activateEntry: (
    entry: DockEntry,
    Component: DockWindowSlot['Component'],
    openedFrom: DockWindowOpenedFrom,
    anchor: PointerOrigin | null,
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
  resume: (
    id: string,
    openedFrom: DockWindowOpenedFrom,
    anchor: PointerOrigin | null,
  ) => boolean;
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

  /**
   * 打开 / 切到一条条目。`openedFrom` 跟着这一次打开的方式走（页面点开接管 / 点图标），
   * 决定接回来的这一扇窗内翻篇切哪份列表；不传按「点图标」算。
   * `anchor` 是页面唤起那一下的指针来源：没换过篇就缩回它，换过篇才按现在这一条查页面那一格。
   */
  const restore = (
    id: string,
    openedFrom: DockWindowOpenedFrom = 'dock',
    anchor: PointerOrigin | null = null,
  ) => {
    /*
     * 坞窗之间换内容（切下一条、装回自己那条）时，整屏会话归下一扇：
     * 目标也用浏览器整屏就交接（旧窗卸载不退出，新窗挂载时认领）；
     * 换成阅读类窗则把页面整屏退掉，别留一屏「全屏底 + 普通窗」。
     * 同一扇窗继续显示同一条（再点它的图标是收起）不动会话。
     */
    const { current } = windowRef;
    const target = entriesRef.current.find((entry) => entry.id === id);

    if (
      target !== undefined &&
      current !== null &&
      current.phase !== 'closing' &&
      current.contentEntry.id !== id &&
      document.fullscreenElement !== null
    ) {
      if (usesBrowserFullscreen(target.kind)) {
        handOffBrowserFullscreen();
      } else {
        void document.exitFullscreen().catch(() => undefined);
      }
    }

    seqRef.current += 1;

    // 停泊表里还有这条实例：直接接回来，不按快照重开
    if (resume(id, openedFrom, anchor)) {
      return;
    }

    restoreDockWindow({
      activateEntry,
      beginClosing,
      contentIdRef: windowEntryIdRef,
      entriesRef,
      anchor,
      id,
      currentSeq: () => seqRef.current,
      modalStack,
      openedFrom,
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

    restore(list[(index + delta + list.length) % list.length].id, 'dock');

    return true;
  };

  return { restore, stepWindow };
};
