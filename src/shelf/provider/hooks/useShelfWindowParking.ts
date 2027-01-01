/**
 * 置物架窗口的停泊表（「收进置物架但不卸载」，见 `src/shelf/README.md`）。
 *
 * 同一个条目最多留一份实例：收起的窗停在这里，再点图标把同一份槽接回「开着」——
 * 组件 key 与条目都不变，窗里的媒体实例与播放位置因此不重建。
 *
 * 数量与时长都有上限（`parkedLimit` 来自系统设置里的「视频缓存上限」、`PARKED_WINDOW_TTL_MS`）：
 * 每份都带着自己的媒体缓冲，留着是为了「来回点开」，不是「永远常驻」。
 * 哪些种类值得保活由 `windows/registry` 判，这里只负责记账与腾位置。
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';

import type { PointerOrigin } from '@/utils/pointer-origin';

import { PARKED_WINDOW_TTL_MS } from '../../constants';
import type { ShelfWindowSlot } from '../../shelf-window';
import type { ShelfEntry, ShelfWindowOpenedFrom } from '../../types';
import { prepareShelfWindowOutgoing } from '../../utils/shelf-motion';
import type { ShelfSlideDirection } from '../../utils/shelf-motion';
import { slideDirectionOf } from '../../utils/shelf-slide';
import { isShelfSurfacePlayable } from '../../utils/shelf-surface-media';
import { keepsInstanceWhenParked } from '../../windows/registry';

/** 停着的一份窗：槽位本身 + 停进去的时刻（过期只留在置物架条目里，再打开重新取数） */
export type ParkedWindow = {
  slot: ShelfWindowSlot;
  parkedAt: number;
};

type UseShelfWindowParkingOptions = {
  /** 收掉置物架里那条对应虚位（收起动画用） */
  clearReceiving: (id: string) => void;
  /** 条目都在这里：接回时取最新一份（标题、快照可能已经变过） */
  entriesRef: MutableRefObject<ShelfEntry[]>;
  /** 窗挂着的图标条目：停泊期间归属与收起落点都按它 */
  ownerEntryOf: (slot: ShelfWindowSlot) => ShelfEntry;
  /** 写「当前开着的那扇窗」：给 `null` 就是收起来 */
  openSlot: (slot: ShelfWindowSlot | null) => void;
  /** 最多留几份实例：系统设置里的「视频缓存上限」，与架里视频图标的格位同值 */
  parkedLimit: number;
  windowRef: MutableRefObject<ShelfWindowSlot | null>;
  /** 停泊期间图标要认得出它，条目与归属仍跟着窗走 */
  writeEntry: (id: string | null) => void;
  writeOwner: (id: string | null) => void;
};

/** 接回槽位的入场动画：原地切换不跑位移，普通换窗按有方向才滑、否则从图标长出 */
const resumeAnimate = (
  direction: ShelfWindowSlot['direction'],
  inPlace: boolean,
): ShelfWindowSlot['animate'] => {
  if (inPlace) {
    return 'none';
  }

  return direction === undefined ? 'genie' : 'slide';
};

type UseShelfWindowParkingResult = {
  /** 停着的全部窗（按最后停进去的顺序，越靠后越新） */
  parkedSlots: readonly ParkedWindow[];
  /** 收起动画结束：把正在收起的槽收进停泊表；满员时挤掉最久没点开的那份 */
  parkClosing: () => boolean;
  /**
   * 换窗时把当前这扇可保活的窗直接停进表里：离场层照常造出来给新窗推走，
   * 真实实例藏起来不卸载。不可保活的种类返回 false，由调用方按普通换窗走。
   */
  parkImmediate: (current: ShelfWindowSlot | null) => boolean;
  /** 点停着的那颗图标：接回原实例（当前若有别的窗，一并让位）；没停过返回 false */
  takeBack: (
    id: string,
    openedFrom: ShelfWindowOpenedFrom,
    anchor: PointerOrigin | null,
    inPlace?: boolean,
    direction?: ShelfSlideDirection,
  ) => boolean;
  /** 停着的那份媒体就绪了：只改槽位上的标记，不动实例 */
  markReady: (id: string) => void;
  /**
   * 架窗上报「这一条能播了」：开着的写回当前槽位、停着的写回停泊表。
   * 都只改标记，不重挂窗口体，实例与播放位置都不动。
   */
  reportMediaReady: (id: string) => void;
  /** 条目被移出置物架 / 停着那条要腾位置时释放 */
  release: (id: string) => void;
  /** 清空置物架时一次性释放全部停泊实例 */
  releaseAll: () => void;
};

const isExpired = (window: ParkedWindow): boolean =>
  Date.now() - window.parkedAt > PARKED_WINDOW_TTL_MS;

export const useShelfWindowParking = ({
  clearReceiving,
  entriesRef,
  ownerEntryOf,
  openSlot,
  parkedLimit,
  windowRef,
  writeEntry,
  writeOwner,
}: UseShelfWindowParkingOptions): UseShelfWindowParkingResult => {
  const [parkedSlots, setParkedSlots] = useState<readonly ParkedWindow[]>([]);
  /** 点图标、过期清理都发生在事件 / 定时器里，读到的最新一份只能走 ref */
  const parkedRef = useRef<readonly ParkedWindow[]>(parkedSlots);

  const commit = useCallback((next: readonly ParkedWindow[]) => {
    parkedRef.current = next;
    setParkedSlots(next);
  }, []);

  const makeParked = (slot: ShelfWindowSlot): ParkedWindow => ({
    parkedAt: Date.now(),
    slot: {
      ...slot,
      contentEntry: ownerEntryOf(slot),
      /* 图标上的「点开即看」按收起这一刻的事实算，不依赖事后汇报 */
      mediaReady: isShelfSurfacePlayable(slot.entry.id),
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

    return [...kept, window].slice(-parkedLimit);
  };

  const release = (id: string) => {
    const list = parkedRef.current;

    if (!list.some((item) => item.slot.entry.id === id)) {
      return;
    }

    commit(list.filter((item) => item.slot.entry.id !== id));
  };

  /** 清空置物架：停着的实例全部释放（条目都没了，留着只会占着解码器） */
  const releaseAll = () => {
    if (parkedRef.current.length === 0) {
      return;
    }

    commit([]);
  };

  /** 条目已经不在架里就不再停：没有图标可点，停着只会一直占着一路解码 */
  const goneFromShelf = (slot: ShelfWindowSlot): boolean =>
    !entriesRef.current.some((entry) => entry.id === slot.entry.id);

  /** 收起动画走完（Esc / header 收架按钮 / 点图标收起）：实例留下，窗框藏起来 */
  const parkClosing = () => {
    const closing = windowRef.current;

    if (closing === null || closing.phase !== 'closing') {
      return false;
    }

    if (!keepsInstanceWhenParked(closing.entry.kind) || goneFromShelf(closing)) {
      return false;
    }

    clearReceiving(closing.contentEntry.id);
    commit(insert(parkedRef.current, makeParked(closing)));
    openSlot(null);

    return true;
  };

  const parkImmediate = (current: ShelfWindowSlot | null) => {
    if (current === null || current.phase === 'closing') {
      return false;
    }

    if (
      !keepsInstanceWhenParked(current.entry.kind) ||
      goneFromShelf(current)
    ) {
      return false;
    }

    clearReceiving(current.contentEntry.id);
    commit(insert(parkedRef.current, makeParked(current)));

    return true;
  };

  /** 停着的那份媒体就绪：只翻槽位上的标记，实例与播放位置都不动 */
  const markReady = (id: string) => {
    const list = parkedRef.current;
    const target = list.find((item) => item.slot.entry.id === id);

    if (target === undefined || target.slot.mediaReady === true) {
      return;
    }

    commit(
      list.map((item) =>
        item.slot.entry.id === id
          ? { ...item, slot: { ...item.slot, mediaReady: true } }
          : item,
      ),
    );
  };

  const reportMediaReady = (id: string) => {
    const { current } = windowRef;

    if (current !== null && current.entry.id === id) {
      if (current.mediaReady !== true) {
        openSlot({ ...current, mediaReady: true });
      }

      return;
    }

    markReady(id);
  };

  const takeBack = (
    id: string,
    openedFrom: ShelfWindowOpenedFrom,
    anchor: PointerOrigin | null,
    inPlace = false,
    direction?: ShelfSlideDirection,
  ) => {
    const parked = parkedRef.current.find((item) => item.slot.entry.id === id);

    if (parked === undefined) {
      return false;
    }

    // 过了有效期：留下的只是置物架条目，这次按「没停过」重新取数
    if (isExpired(parked)) {
      release(id);

      return false;
    }

    const { current } = windowRef;

    // 收起动画进行中：这次点击先不认（`restore` 会落回 `activateEntry`，那边同样会跳过）
    if (current !== null && current.phase === 'closing') {
      return false;
    }

    const entry =
      entriesRef.current.find((item) => item.id === id) ?? parked.slot.entry;
    const slide =
      direction ??
      (!inPlace && current !== null && current.entry.id !== id
        ? slideDirectionOf(entriesRef.current, current.entry.id, id)
        : undefined);
    const resumed: ShelfWindowSlot = {
      ...parked.slot,
      anchor,
      animate: resumeAnimate(slide, inPlace),
      contentEntry: entry,
      direction: slide,
      entry,
      openedFrom,
      phase: 'opening',
      removeOnExit: false,
    };

    const parkCurrent = () => {
      if (
        current !== null &&
        current.phase !== 'closing' &&
        current.entry.id !== id &&
        keepsInstanceWhenParked(current.entry.kind) &&
        !goneFromShelf(current)
      ) {
        commit(insert(parkedRef.current, makeParked(current)));
      }
    };

    /*
     * 当前开着另一扇：普通切换先放下它的离场层（原样停住），交给接回的这一扇压着推出去；
     * 全屏中原地切换只清掉上一趟残留，不造离场层。
     */
    if (current !== null && current.entry.id !== id) {
      prepareShelfWindowOutgoing(inPlace ? null : current.entry.id);
    }

    commit(parkedRef.current.filter((item) => item.slot.entry.id !== id));
    parkCurrent();

    writeEntry(entry.id);
    writeOwner(entry.id);
    openSlot(resumed);

    return true;
  };

  /*
   * 上限刚被调小：多出来的那份立刻释放，缓存份数当场与新设置同值。
   * 丢的是「最久没点开」的那头（列表按停进去的顺序，越靠后越新），与收满时挤人的口径一致。
   * 只动运行期实例，不动置物架条目——架里的图标是用户自己收的，改设置不替他删。
   */
  useEffect(() => {
    const list = parkedRef.current;

    if (list.length <= parkedLimit) {
      return;
    }

    commit(list.slice(-parkedLimit));
  }, [commit, parkedLimit, parkedSlots]);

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

  return {
    markReady,
    parkClosing,
    parkedSlots,
    parkImmediate,
    release,
    releaseAll,
    reportMediaReady,
    takeBack,
  };
};
