/**
 * 程序坞窗口的停泊表（「收进程序坞但不卸载」，见 `docs/dock.md`）。
 *
 * 同一个条目最多留一份实例：收起的窗停在这里，再点图标把同一份槽接回「开着」——
 * 组件 key 与条目都不变，窗里的媒体实例与播放位置因此不重建。
 *
 * 数量与时长都有上限（`PARKED_WINDOW_LIMIT` / `PARKED_WINDOW_TTL_MS`）：
 * 每份都带着自己的媒体缓冲，留着是为了「来回点开」，不是「永远常驻」。
 * 哪些种类值得保活由 `windows/registry` 判，这里只负责记账与腾位置。
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';

import { PARKED_WINDOW_LIMIT, PARKED_WINDOW_TTL_MS } from '../../constants';
import type { DockWindowSlot } from '../../dock-window';
import type { DockEntry } from '../../types';
import { keepsInstanceWhenParked } from '../../windows/registry';

/** 停着的一份窗：槽位本身 + 停进去的时刻（过期只留在程序坞条目里，再打开重新取数） */
export type ParkedWindow = {
  slot: DockWindowSlot;
  parkedAt: number;
};

/** 让位时约好的下一次打开：等旧窗收进停泊表、动画走完再落地 */
type PendingOpen = {
  slot: DockWindowSlot;
  /** 停好之后再写「哪条开着」，收起动画期间图标不先亮起来 */
  before: () => void;
  /** 这一份是从停泊表里接出去的，停好时顺手摘掉 */
  dropId?: string;
  /** 只认它让位的那扇窗：别的窗收起时不能把这次约好的打开兑现 */
  replaceId: string;
};

type UseDockWindowParkingParams = {
  /** 收掉程序坞里那条对应虚位（收起动画用） */
  clearReceiving: (id: string) => void;
  /** 条目都在这里：接回时取最新一份（标题、快照可能已经变过） */
  entriesRef: MutableRefObject<DockEntry[]>;
  /** 窗挂着的图标条目：停泊期间归属与收起落点都按它 */
  ownerEntryOf: (slot: DockWindowSlot) => DockEntry;
  /** 写「当前开着的那扇窗」：给 `null` 就是收起来 */
  openSlot: (slot: DockWindowSlot | null) => void;
  windowRef: MutableRefObject<DockWindowSlot | null>;
  /** 停泊期间图标要认得出它，条目与归属仍跟着窗走 */
  writeEntry: (id: string | null) => void;
  writeOwner: (id: string | null) => void;
};

type UseDockWindowParkingResult = {
  /** 停着的全部窗（按最后停进去的顺序，越靠后越新） */
  parkedSlots: readonly ParkedWindow[];
  /** 收起动画结束：把正在收起的槽收进停泊表；满员时挤掉最久没点开的那份 */
  parkClosing: () => boolean;
  /**
   * 换窗让位：当前这扇可保活的先照常收起（框体缩回图标），收完再打开 `pending`——
   * 旧窗不跟新窗一起被卸载，来回点两个视频都拿到原实例。
   */
  retireForSwitch: (
    current: DockWindowSlot | null,
    pending: Omit<PendingOpen, 'replaceId'>,
  ) => boolean;
  /** 点停着的那颗图标：接回原实例（当前若有别的窗，一并让位）；没停过返回 false */
  takeBack: (id: string) => boolean;
  /** 条目被移出程序坞 / 停着那条要腾位置时释放 */
  release: (id: string) => void;
};

const isExpired = (window: ParkedWindow): boolean =>
  Date.now() - window.parkedAt > PARKED_WINDOW_TTL_MS;

export const useDockWindowParking = ({
  clearReceiving,
  entriesRef,
  ownerEntryOf,
  openSlot,
  windowRef,
  writeEntry,
  writeOwner,
}: UseDockWindowParkingParams): UseDockWindowParkingResult => {
  const [parkedSlots, setParkedSlots] = useState<readonly ParkedWindow[]>([]);
  /** 点图标、过期清理都发生在事件 / 定时器里，读到的最新一份只能走 ref */
  const parkedRef = useRef<readonly ParkedWindow[]>(parkedSlots);
  /** 约好「这扇收完就打开另一扇」：见 `retireForSwitch` */
  const pendingRef = useRef<PendingOpen | null>(null);

  const commit = useCallback((next: readonly ParkedWindow[]) => {
    parkedRef.current = next;
    setParkedSlots(next);
  }, []);

  const makeParked = (slot: DockWindowSlot): ParkedWindow => ({
    parkedAt: Date.now(),
    slot: {
      ...slot,
      contentEntry: ownerEntryOf(slot),
      phase: 'parked',
      removeOnExit: false,
    },
  });

  /** 同一 id 只留最新一份；超出上限时丢队首（最久没点开的那份） */
  const insert = (
    list: readonly ParkedWindow[],
    window: ParkedWindow,
  ): readonly ParkedWindow[] => {
    const kept = list.filter(
      (item) => item.slot.entry.id !== window.slot.entry.id,
    );

    return [...kept, window].slice(-PARKED_WINDOW_LIMIT);
  };

  const release = (id: string) => {
    const list = parkedRef.current;

    if (!list.some((item) => item.slot.entry.id === id)) {
      return;
    }

    commit(list.filter((item) => item.slot.entry.id !== id));
  };

  const parkClosing = () => {
    const closing = windowRef.current;

    if (closing === null || closing.phase !== 'closing') {
      return false;
    }

    if (!keepsInstanceWhenParked(closing.entry.kind)) {
      return false;
    }

    clearReceiving(closing.contentEntry.id);

    const pending = pendingRef.current;

    pendingRef.current = null;

    const list =
      pending?.replaceId === closing.entry.id && pending.dropId !== undefined
        ? parkedRef.current.filter((item) => item.slot.entry.id !== pending.dropId)
        : parkedRef.current;

    commit(insert(list, makeParked(closing)));

    if (pending === null || pending.replaceId !== closing.entry.id) {
      openSlot(null);

      return true;
    }

    pending.before();
    openSlot(pending.slot);

    return true;
  };

  const retireForSwitch = (
    current: DockWindowSlot | null,
    pending: Omit<PendingOpen, 'replaceId'>,
  ) => {
    if (current === null || current.phase === 'closing') {
      return false;
    }

    if (!keepsInstanceWhenParked(current.entry.kind)) {
      return false;
    }

    clearReceiving(current.contentEntry.id);
    pendingRef.current = { ...pending, replaceId: current.entry.id };
    // 按收起那一路走：框体缩回图标，动画结束由宿主报 `onParked`，`parkClosing` 再兑现
    openSlot({
      ...current,
      animate: 'none',
      exit: 'minimize',
      phase: 'closing',
      removeOnExit: false,
    });

    return true;
  };

  const takeBack = (id: string) => {
    const parked = parkedRef.current.find((item) => item.slot.entry.id === id);

    if (parked === undefined) {
      return false;
    }

    // 过了有效期：留下的只是程序坞条目，这次按「没停过」重新取数
    if (isExpired(parked)) {
      release(id);

      return false;
    }

    const { current } = windowRef;

    // 收起动画进行中：这次点击先不认（`restore` 会落回 `activateEntry`，那边同样会跳过）
    if (current !== null && current.phase === 'closing') {
      return false;
    }

    /*
     * 当前开着另一扇：能保活的让它先停进表里，再把这扇接出去；
     * 不能保活的（markdown 预览这类）按普通换窗走滑切——这里交回 `false`，
     * 由 `restore` 继续走快照恢复，动画与旧窗离场都按原路，不硬切。
     */
    const entry =
      entriesRef.current.find((item) => item.id === id) ?? parked.slot.entry;
    const resumed: DockWindowSlot = {
      ...parked.slot,
      animate: 'genie',
      contentEntry: entry,
      entry,
      phase: 'opening',
      removeOnExit: false,
    };

    const before = () => {
      writeEntry(entry.id);
      writeOwner(entry.id);
    };

    if (current !== null && current.phase !== 'closing' && current.entry.id !== id) {
      if (retireForSwitch(current, { dropId: id, slot: resumed, before })) {
        return true;
      }

      // 当前开着不可保活的窗：这份停泊实例丢掉，交给 `restore` 走原来的滑切
      release(id);

      return false;
    }

    commit(parkedRef.current.filter((item) => item.slot.entry.id !== id));
    before();
    openSlot(resumed);

    return true;
  };

  /*
   * 停泊到期就释放：定时器一次只等到最近的一份到期，列表变了就重排。
   * 这一份内存本来就不该长期挂着，切页、窗口收起都不延长它。
   */
  useEffect(() => {
    if (parkedRef.current.length === 0) {
      return undefined;
    }

    const soonest = Math.min(
      ...parkedRef.current.map((item) => item.parkedAt + PARKED_WINDOW_TTL_MS),
    );
    const timer = setTimeout(
      () => commit(parkedRef.current.filter((item) => !isExpired(item))),
      Math.max(0, soonest - Date.now()) + 1,
    );

    return () => clearTimeout(timer);
  }, [commit, parkedSlots]);

  return { parkClosing, parkedSlots, release, retireForSwitch, takeBack };
};
