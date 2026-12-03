/**
 * 「虚位」：条目刚收进来、图标还没长出来时，程序坞条先画一个占位。
 *
 * 两种来路分开记：
 * - `arrive`：条目从别处收进来（截图、页面弹窗收进坞），要飞入虚位，坞条收着也得先展开；
 * - `shrink`：坞窗收起 / 关窗缩回图标，只在全屏里才把坞条顶出来（收起动画要有去处）；
 *   非全屏时坞条收着就收着，动画退回原地淡出。
 *
 * 飞入动画结束（或窗收起落定）才算图标就位；这两种时机由控制器分别在
 * `receiveEntry` 与 `clearReceiving` 上报，这里只维护那份 id 集合。
 */

import { useMemo, useRef, useState } from 'react';

import { prefersReducedMotion } from '@/utils/motion-geometry';

import { flyWindowToDock } from '../../utils/dock-fly';
import type { DockEntry } from '../../types';

/** 这一趟虚位是「新条目飞进来」还是「窗缩回图标」 */
export type DockReceivingKind = 'arrive' | 'shrink';

export const useDockWindowReceiving = () => {
  const [receiving, setReceiving] = useState<
    readonly { id: string; kind: DockReceivingKind }[]
  >([]);
  const receivingRef = useRef(new Map<string, DockReceivingKind>());

  const sync = () => {
    setReceiving(
      [...receivingRef.current].map(([id, kind]) => ({ id, kind })),
    );
  };

  const markReceiving = (id: string, kind: DockReceivingKind) => {
    receivingRef.current.set(id, kind);
    sync();
  };

  const clearReceiving = (id: string) => {
    receivingRef.current.delete(id);
    sync();
  };

  /** 从页面上某一点飞到图标：没有起点（比如坞窗刷新自己的快照）就不飞，直接等条目渲染 */
  const receiveEntry = (entry: DockEntry, sourceEl: HTMLElement | null) => {
    if (sourceEl === null) {
      return;
    }

    markReceiving(entry.id, 'arrive');

    /*
     * 减少动态时不飞，但「收进新条目自动展开」这条仍要发生：
     * 留两帧给 `DockBar` 的接收 effect 看到虚位，再清掉标记让图标就位。
     */
    if (prefersReducedMotion()) {
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => clearReceiving(entry.id));
      });

      return;
    }

    void flyWindowToDock(sourceEl, entry.id).finally(() => {
      clearReceiving(entry.id);
    });
  };

  const receivingIds = useMemo(
    () => receiving.map((item) => item.id),
    [receiving],
  );
  /** 这一趟虚位里有「新条目飞进来」：坞条收着也要展开 */
  const receivingArrive = receiving.some((item) => item.kind === 'arrive');
  /** 这一趟虚位里有「窗缩回图标」：只有全屏里才展开坞条 */
  const receivingShrink = receiving.some((item) => item.kind === 'shrink');

  return {
    clearReceiving,
    markReceiving,
    receiveEntry,
    receivingArrive,
    receivingIds,
    receivingShrink,
  };
};
