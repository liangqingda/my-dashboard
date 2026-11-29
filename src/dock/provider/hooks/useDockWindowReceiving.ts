/**
 * 「虚位」：条目刚收进来、图标还没长出来时，程序坞条先画一个占位。
 *
 * 飞入动画结束（或窗收起落定）才算图标就位；这两种时机由控制器分别在
 * `receiveEntry` 与 `clearReceiving` 上报，这里只维护那份 id 集合。
 */

import { useRef, useState } from 'react';

import { flyWindowToDock } from '../../utils/dock-fly';
import type { DockEntry } from '../../types';

export const useDockWindowReceiving = () => {
  const [receivingIds, setReceivingIds] = useState<readonly string[]>([]);
  const receivingRef = useRef(new Set<string>());

  const markReceiving = (id: string) => {
    receivingRef.current.add(id);
    setReceivingIds([...receivingRef.current]);
  };

  const clearReceiving = (id: string) => {
    receivingRef.current.delete(id);
    setReceivingIds([...receivingRef.current]);
  };

  /** 从页面上某一点飞到图标：没有起点（比如坞窗刷新自己的快照）就不飞，直接等条目渲染 */
  const receiveEntry = (entry: DockEntry, sourceEl: HTMLElement | null) => {
    if (sourceEl === null) {
      return;
    }

    markReceiving(entry.id);
    void flyWindowToDock(sourceEl, entry.id).finally(() => {
      clearReceiving(entry.id);
    });
  };

  return { clearReceiving, markReceiving, receiveEntry, receivingIds };
};
