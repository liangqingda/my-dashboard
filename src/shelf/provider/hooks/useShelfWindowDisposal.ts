/**
 * 从置物架图标 / header / 右下角控制组发起的「收」与「关」：收起回架、X 移除、
 * 点正在显示的图标收起、一次清空。
 *
 * 写成 hook 只是为了守住「渲染期不直接读 ref」的口径：返回的动作都在事件里跑。
 *
 * 与 `restore-shelf-window` 分开：那边是「点图标要打开哪扇」，这边是「这扇窗怎么离场」，
 * 两边都只读窗口槽与条目引用，动画仍由 `beginClosing` 统一编排。
 */

import type { MutableRefObject } from 'react';

import type { ShelfStepScope } from '@/settings/types';

import type { ShelfWindowSlot } from '../../shelf-window';
import type { ShelfDescriptor, ShelfEntry, ShelfWindowOpenedFrom } from '../../types';
import { removeShelfEntry } from '../../utils/shelf-entries';
import { closeExitOf } from '../../utils/shelf-exit';
import { minimizeShelfWindow } from '../../utils/shelf-minimize';
import { shelfNeighborId } from '../../utils/shelf-window-target';

type DisposalOptions = {
  beginClosing: (
    slot: ShelfWindowSlot,
    removeOnExit: boolean,
    exit: 'minimize' | 'dismiss',
  ) => void;
  entriesRef: MutableRefObject<ShelfEntry[]>;
  /** 窗挂着的那颗图标条目：收起落点按它 */
  ownerEntryOf: (slot: ShelfWindowSlot) => ShelfEntry;
  receiveEntry: (entry: ShelfEntry, sourceEl: HTMLElement | null) => void;
  /** 清空置物架时一次性释放全部停泊实例 */
  releaseAllParked: () => void;
  /** 窗里正在显示的内容 id（`X` 删的是这条时也要收场） */
  contentIdRef: MutableRefObject<string | null>;
  /** 窗挂着的图标 id */
  ownerIdRef: MutableRefObject<string | null>;
  /** 摘掉一条之后切到哪一条：「切换范围」设置（整条置物架 / 同一段来源） */
  stepScope: ShelfStepScope;
  /** 摘掉一条之后切到架里下一项：与 `⌘←` / `⌘→` 同一条路 */
  restore: (id: string, openedFrom?: ShelfWindowOpenedFrom) => void;
  /** 视频一类的格位上限（系统设置里的「视频缓存上限」） */
  videoLimit: number;
  windowRef: MutableRefObject<ShelfWindowSlot | null>;
  writeEntries: (next: ShelfEntry[]) => void;
};

export const useShelfWindowDisposal = ({
  beginClosing,
  contentIdRef,
  entriesRef,
  ownerEntryOf,
  ownerIdRef,
  receiveEntry,
  releaseAllParked,
  restore,
  stepScope,
  videoLimit,
  windowRef,
  writeEntries,
}: DisposalOptions) => {
  /**
   * 窗里的收起（Esc / 空格 / 遮罩）与点它正在显示的那颗图标：架窗只回挂着的图标，
   * 条目与快照都不动。**页面里点开接管的窗按页面口径关掉**——淡出收场、实例卸载、
   * 落点回到列表，而不是收进置物架（它本来就是从页面唤起的）。
   */
  const requestCloseWindow = () => {
    const { current } = windowRef;

    if (current === null) {
      return;
    }

    const exit = closeExitOf(current.openedFrom);

    /*
     * 收进图标才把 `contentEntry` 换成「挂着的那个图标」；按页面口径淡出收场时必须留着
     * 真实显示的那一条——关窗落点靠它判「有没有换过篇」，换了就不该缩回最初点开的那一格。
     */
    beginClosing(
      exit === 'minimize' ? { ...current, contentEntry: ownerEntryOf(current) } : current,
      false,
      exit,
    );
  };

  /**
   * X / 编辑模式移除 / header 横线 / 瓦片与列表行上的「从置物架移除」：摘掉这一颗图标。
   *
   * 正开着的那扇窗挂着它（或正显示着它）时，窗不跟着关——按「切换范围」设置摘掉的这一条之后
   * 的那一格接着看（`shelfStepScope`：整条置物架，或置物架页上它所在的那一组）；
   * 范围内没有别的条目可切（架里只剩这一条、或组内只剩这一条）才按原来的淡出收场、连条目一起删。
   * 窗没挂着的条目（别的图标）照旧直接删，窗不动。
   */
  const remove = (id: string) => {
    const { current } = windowRef;

    const attached =
      current !== null &&
      (current.entry.id === id ||
        ownerIdRef.current === id ||
        contentIdRef.current === id);

    if (current === null || !attached) {
      writeEntries(removeShelfEntry(entriesRef.current, id));

      return;
    }

    if (current.phase === 'closing') {
      return;
    }

    /*
     * 页面里点开接管的窗：X 只是把这颗图标从架里摘掉——窗继续按页面口径开着、
     * 内容不换，不按置物架顺序切到下一项，也不关窗。
     */
    if (current.openedFrom === 'page') {
      removeDeleted(id);

      return;
    }

    const nextId = shelfNeighborId(entriesRef.current, id, stepScope);

    if (nextId === null) {
      beginClosing({ ...current, removeId: id }, true, 'dismiss');

      return;
    }

    writeEntries(removeShelfEntry(entriesRef.current, id));
    restore(nextId, current.openedFrom);
  };

  /**
   * 内容源头被删掉、且这扇窗是从列表点开接管的（`openedFrom: 'page'`）：条目跟着内容摘，
   * **窗不按置物架顺序换一条**——架序列这时是别的内容的列表，切过去与「从哪份列表打开的」相背。
   * 窗留在原地自己收尾（媒体顺位切下一张、列表空了才关窗；笔记 / 记录窗关窗），这里只摘条目。
   * 点图标打开的窗不这条路（走 `remove`），按架顺序切到下一项。
   */
  const removeDeleted = (id: string) => {
    writeEntries(removeShelfEntry(entriesRef.current, id));
  };

  /**
   * 清空置物架（右下角控制组那颗垃圾桶确认之后）：条目整份删掉，停着的实例一起释放。
   * 正展开的那扇按弹窗默认淡出收场——条目已经先清空，淡出结束时 `finishClosing`
   * 写回的仍是空列表；收起动画进行中不接受清空，与其它置物架点击同一口径。
   * 二次确认在入口那一层（`ClearConfirm`），这里只执行不再问。
   */
  const clear = () => {
    const { current } = windowRef;

    if (current !== null && current.phase === 'closing') {
      return;
    }

    releaseAllParked();
    writeEntries([]);

    if (current !== null) {
      beginClosing({ ...current, removeOnExit: true }, true, 'dismiss');
    }
  };

  /**
   * header 的「收起到置物架」按钮与点图标收起：页面弹窗与架窗同一套，差异在 `shelf-minimize` 里。
   * 返回是否真的收进去了；该类格位满拒收时为 false，调用方不要接着关窗。
   */
  const minimize = (
    descriptor: ShelfDescriptor,
    sourceEl: HTMLElement | null,
  ): boolean => {
    const { current } = windowRef;

    return minimizeShelfWindow({
      beginClosing,
      current,
      descriptor,
      entries: entriesRef.current,
      receiveEntry,
      sourceEl,
      videoLimit,
      writeEntries,
    });
  };

  return { clear, minimize, remove, removeDeleted, requestCloseWindow };
};
