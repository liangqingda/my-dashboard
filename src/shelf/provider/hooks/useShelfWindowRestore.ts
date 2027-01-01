/**
 * 置物架图标的「点一下」：恢复那扇窗、或前后翻篇。
 *
 * 三种情形各走一条路（见 `restore-shelf-window` 的文件头）。这里多认一种：
 * 那条窗已经收进架里但实例还在（停泊表，`useShelfWindowParking`），就直接把实例接回「开着」，
 * 不按快照重开——省掉整段重新取数与视频初始化。
 */

import { useRef } from 'react';
import type { MutableRefObject } from 'react';

import { handOffBrowserFullscreen } from '@/hooks/useBrowserFullscreen';
import { useSettings } from '@/settings/hooks/useSettings';
import type { PointerOrigin } from '@/utils/pointer-origin';

import type { UseShelfModalStackResult } from '../../hooks/useShelfModalStack';
import type { ShelfWindowSlot } from '../../shelf-window';
import type { ShelfEntry, ShelfWindowOpenedFrom } from '../../types';
import { shelfStepTarget } from '../../utils/shelf-window-target';
import type { ShelfSlideDirection } from '../../utils/shelf-motion';
import {
  supportsWindowFullscreen,
  usesBrowserFullscreen,
} from '../../windows/registry';
import { restoreShelfWindow } from '../restore-shelf-window';

type Params = {
  activateEntry: (
    entry: ShelfEntry,
    Component: ShelfWindowSlot['Component'],
    openedFrom: ShelfWindowOpenedFrom,
    anchor: PointerOrigin | null,
  ) => void;
  beginClosing: (
    slot: ShelfWindowSlot,
    removeOnExit: boolean,
    exit: 'minimize' | 'dismiss',
  ) => void;
  entriesRef: MutableRefObject<ShelfEntry[]>;
  modalStack: UseShelfModalStackResult['modalStack'];
  resetContent: (entry: ShelfEntry) => void;
  /** 停泊表里有这一条就把实例接回「开着」并返回 true；没有返回 false 交给快照恢复 */
  resume: (
    id: string,
    openedFrom: ShelfWindowOpenedFrom,
    anchor: PointerOrigin | null,
    inPlace?: boolean,
    direction?: ShelfSlideDirection,
  ) => boolean;
  setWindowFullscreen: (active: boolean) => void;
  windowEntryIdRef: MutableRefObject<string | null>;
  /** 这一扇窗此刻铺满没有（CSS 铺满与浏览器整屏都算） */
  windowFullscreenRef: MutableRefObject<boolean>;
  windowOwnerIdRef: MutableRefObject<string | null>;
  windowRef: MutableRefObject<ShelfWindowSlot | null>;
};

export const useShelfWindowRestore = ({
  activateEntry,
  beginClosing,
  entriesRef,
  modalStack,
  resetContent,
  resume,
  setWindowFullscreen,
  windowEntryIdRef,
  windowFullscreenRef,
  windowOwnerIdRef,
  windowRef,
}: Params) => {
  /** 每次恢复 +1：后一次恢复顶掉前一次还没落地的异步结果 */
  const seqRef = useRef(0);
  /** 切换范围（整条置物架 / 同一类窗口那一组）：系统设置一处控制，架条与架窗同一个口径 */
  const { settings } = useSettings();
  const stepScope = settings.shelfStepScope;

  /**
   * 打开 / 切到一条条目。`openedFrom` 跟着这一次打开的方式走（页面点开接管 / 点图标），
   * 决定接回来的这一扇窗内翻篇切哪份列表；不传按「点图标」算。
   * `anchor` 是页面唤起那一下的指针来源：没换过篇就缩回它，换过篇才按现在这一条查页面那一格。
   * `direction` 只给「前后翻篇」用：首尾贯穿时按翻的方向播，不再按条目先后猜。
   */
  const restore = (
    id: string,
    openedFrom: ShelfWindowOpenedFrom = 'shelf',
    anchor: PointerOrigin | null = null,
    direction?: ShelfSlideDirection,
  ) => {
    /** 这一次恢复的序号：后面还有一次恢复时，这次发出去的整屏请求不能留在屏上 */
    const token = (seqRef.current += 1);

    /*
     * 架窗之间换内容（切下一条、装回自己那条）时，铺满会话跟着新内容走：
     * - 当前这扇正铺满（阅读类 CSS 铺满、或图片 / 视频的浏览器整屏）就带过去；
     * - 新内容是图片 / 视频时还要让浏览器真的进整屏，否则只剩「整屏底 + 普通窗」；
     * - 新内容没有铺满形态（快捷命令）则退回普通尺寸。
     * 同一扇窗继续显示同一条（再点它的图标是收起）不动会话。
     */
    const { current } = windowRef;
    const target = entriesRef.current.find((entry) => entry.id === id);
    const switching =
      target !== undefined &&
      current !== null &&
      current.phase !== 'closing' &&
      current.contentEntry.id !== id;
    /** 全屏中换内容一律原地切换，不跑整屏滑动 */
    let switchInPlace = false;

    if (switching) {
      const wasFullscreen =
        windowFullscreenRef.current || document.fullscreenElement !== null;
      const carry = wasFullscreen && supportsWindowFullscreen(target.kind);

      switchInPlace = wasFullscreen;
      setWindowFullscreen(carry);

      if (usesBrowserFullscreen(target.kind)) {
        if (document.fullscreenElement !== null) {
          handOffBrowserFullscreen();
        } else if (carry) {
          /*
           * 阅读类窗铺满着切到图片 / 视频：这里仍在按键 / 点击的手势里，
           * 直接请求整屏；浏览器不给、或这期间已经又切走了，就别把会话留在屏上。
           */
          void document.documentElement
            .requestFullscreen()
            .then(() => {
              if (
                seqRef.current !== token ||
                windowRef.current?.contentEntry.id !== id ||
                !windowFullscreenRef.current
              ) {
                void document.exitFullscreen().catch(() => undefined);
              }
            })
            .catch(() => {
              if (seqRef.current === token) {
                setWindowFullscreen(false);
              }
            });
        }
      } else if (document.fullscreenElement !== null) {
        void document.exitFullscreen().catch(() => undefined);
      }
    }

    // 停泊表里还有这条实例：直接接回来，不按快照重开
    if (resume(id, openedFrom, anchor, switchInPlace, direction)) {
      return;
    }

    restoreShelfWindow({
      activateEntry,
      beginClosing,
      contentIdRef: windowEntryIdRef,
      direction,
      entriesRef,
      anchor,
      id,
      currentSeq: () => seqRef.current,
      modalStack,
      openedFrom,
      ownerIdRef: windowOwnerIdRef,
      resetContent,
      seq: seqRef.current,
      switchInPlace,
      windowRef,
    });
  };

  /**
   * 前后翻篇：按设置里的切换范围换了内容，窗本身不动；首尾贯穿按按下的方向播，不按条目先后猜。
   * 范围是「组内」时只在置物架页上它所在那一组（同页面、同文件夹链）里绕——
   * 组里只剩这一条就没有可切的，返回 false 让按键放行。
   */
  const stepWindow = (delta: -1 | 1): boolean => {
    const target = shelfStepTarget(
      entriesRef.current,
      windowEntryIdRef.current,
      windowOwnerIdRef.current,
      delta,
      stepScope,
    );

    if (target === undefined) {
      return false;
    }

    restore(target.id, 'shelf', null, delta === 1 ? 'next' : 'prev');

    return true;
  };

  return { restore, stepWindow };
};
