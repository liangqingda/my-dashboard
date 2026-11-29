/**
 * 「收进程序坞但保留实例」的那一槽（见 `docs/dock.md` 的「收坞不卸载」）。
 *
 * 只管停泊这一件事的状态与两个动作：收起动画结束把槽位从「开着」挪到「停着」，
 * 再点图标时把同一份槽位接回「开着」——组件 key 与条目都不变，窗里的实例（视频、播放位置）
 * 因此不重建。哪些种类值得保活由 `windows/registry` 决定，这里不判。
 */

import { useCallback, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';

import type { DockWindowSlot } from '../../dock-window';
import type { DockEntry } from '../../types';

type UseDockWindowParkingParams = {
  /** 收掉程序坞里那条对应虚位（收起动画用） */
  clearReceiving: (id: string) => void;
  /** 写「当前开着的那扇窗」：给 `null` 就是收起来 */
  openSlot: (slot: DockWindowSlot | null) => void;
  /** 停泊期间图标要认得出它，条目与归属仍跟着窗走 */
  writeEntry: (id: string | null) => void;
  writeOwner: (id: string | null) => void;
};

type UseDockWindowParkingResult = {
  parkedSlot: DockWindowSlot | null;
  /** 点图标那一刻要按 ref 判，不能等这一轮 state */
  parkedRef: MutableRefObject<DockWindowSlot | null>;
  /** 停泊实例该退场了（换窗、被移出程序坞） */
  release: () => void;
  /** 收进程序坞：把正在收起的槽原样留下，只改阶段 */
  park: (closing: DockWindowSlot) => void;
  /** 再点图标：清掉收窗残留，把同一份槽接回「开着」，由 `FreeModal` 从图标长出 */
  resume: (slot: DockWindowSlot, entry: DockEntry) => void;
};

export const useDockWindowParking = ({
  clearReceiving,
  openSlot,
  writeEntry,
  writeOwner,
}: UseDockWindowParkingParams): UseDockWindowParkingResult => {
  const [parkedSlot, setParkedSlot] = useState<DockWindowSlot | null>(null);
  const parkedRef = useRef<DockWindowSlot | null>(parkedSlot);

  const setParked = useCallback((next: DockWindowSlot | null) => {
    parkedRef.current = next;
    setParkedSlot(next);
  }, []);

  const release = useCallback(() => setParked(null), [setParked]);

  const park = (closing: DockWindowSlot) => {
    clearReceiving(closing.contentEntry.id);
    setParked({ ...closing, phase: 'parked', removeOnExit: false });
    openSlot(null);
  };

  const resume = (slot: DockWindowSlot, entry: DockEntry) => {
    writeEntry(entry.id);
    writeOwner(entry.id);
    setParked(null);
    openSlot({
      ...slot,
      animate: 'genie',
      entry,
      phase: 'opening',
      removeOnExit: false,
    });
  };

  return { parkedRef, parkedSlot, park, release, resume };
};
