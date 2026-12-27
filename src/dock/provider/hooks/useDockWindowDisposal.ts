/**
 * 从程序坞图标 / header / 右下角控制组发起的「收」与「关」：收起回坞、X 移除、
 * 点正在显示的图标收起、一次清空。
 *
 * 写成 hook 只是为了守住「渲染期不直接读 ref」的口径：返回的动作都在事件里跑。
 *
 * 与 `restore-dock-window` 分开：那边是「点图标要打开哪扇」，这边是「这扇窗怎么离场」，
 * 两边都只读窗口槽与条目引用，动画仍由 `beginClosing` 统一编排。
 */

import type { MutableRefObject } from 'react';

import type { DockWindowSlot } from '../../dock-window';
import type { DockDescriptor, DockEntry, DockWindowOpenedFrom } from '../../types';
import { removeDockEntry } from '../../utils/dock-entries';
import { closeExitOf } from '../../utils/dock-exit';
import { minimizeDockWindow } from '../../utils/dock-minimize';
import { dockNeighborId } from '../../utils/dock-window-target';

/** 摘掉一条的两种来源：移某一格（编辑模式 / 瓦片 / 列表行），还是坞窗 header 摘它眼前这条 */
type DockRemoveMode = 'entry' | 'window';

type DisposalOptions = {
  beginClosing: (
    slot: DockWindowSlot,
    removeOnExit: boolean,
    exit: 'minimize' | 'dismiss',
  ) => void;
  entriesRef: MutableRefObject<DockEntry[]>;
  /** 窗挂着的那颗图标条目：收起落点按它 */
  ownerEntryOf: (slot: DockWindowSlot) => DockEntry;
  receiveEntry: (entry: DockEntry, sourceEl: HTMLElement | null) => void;
  /** 清空程序坞时一次性释放全部停泊实例 */
  releaseAllParked: () => void;
  /** 窗里正在显示的内容 id（`X` 删的是这条时也要收场） */
  contentIdRef: MutableRefObject<string | null>;
  /** 窗挂着的图标 id */
  ownerIdRef: MutableRefObject<string | null>;
  /** 摘掉一条之后切到坞里下一项：与 `⌘←` / `⌘→` 同一条路 */
  restore: (id: string, openedFrom?: DockWindowOpenedFrom) => void;
  /** 视频一类的格位上限（系统设置里的「视频缓存上限」） */
  videoLimit: number;
  windowRef: MutableRefObject<DockWindowSlot | null>;
  writeEntries: (next: DockEntry[]) => void;
};

export const useDockWindowDisposal = ({
  beginClosing,
  contentIdRef,
  entriesRef,
  ownerEntryOf,
  ownerIdRef,
  receiveEntry,
  releaseAllParked,
  restore,
  videoLimit,
  windowRef,
  writeEntries,
}: DisposalOptions) => {
  /**
   * 窗里的收起（Esc / 空格 / 遮罩）与点它正在显示的那颗图标：坞窗只回挂着的图标，
   * 条目与快照都不动。**页面里点开接管的窗按页面口径关掉**——淡出收场、实例卸载、
   * 落点回到列表，而不是收进程序坞（它本来就是从页面唤起的）。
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
   * 摘掉一条。两种来源共用前置（窗没开着 / 与这条无关 / 正在收 / 页面接管的窗），
   * 差别只在「窗里正显示的这条被摘掉」之后怎么收场：
   * - `window`：坞窗自己 header 的「从程序坞移除」与单键 `M`。摘的就是它眼前这条，
   *   这一扇窗跟着按弹窗默认淡出关掉——不按坞顺序切到下一项：用户拿走的是眼前这份内容，
   *   替他把下一条顶上就是「我没让你换」。坞里其它条目仍在，点图标再开。
   * - `entry`：编辑模式点图标、程序坞页瓦片与各列表行上的「从程序坞移除」。移的是某一格，
   *   窗不跟着关——坞里还有别的条目就按顺序切到下一项，只剩这一条才淡出收场、连条目一起删。
   * 窗没挂着的条目（别的图标）两种来源都直接删，窗不动。
   */
  const removeEntry = (id: string, mode: DockRemoveMode) => {
    const { current } = windowRef;

    const attached =
      current !== null &&
      (current.entry.id === id ||
        ownerIdRef.current === id ||
        contentIdRef.current === id);

    if (current === null || !attached) {
      writeEntries(removeDockEntry(entriesRef.current, id));

      return;
    }

    if (current.phase === 'closing') {
      return;
    }

    /*
     * 页面里点开接管的窗：只把这颗图标从坞里摘掉——窗继续按页面口径开着、内容不换，
     * 不按程序坞顺序切到下一项，也不关窗（它关窗的口径是回列表）。
     */
    if (current.openedFrom === 'page') {
      removeDeleted(id);

      return;
    }

    /* 坞窗自己那一档没有「下一项」：摘掉眼前这条就是关窗；条目那一档才顺位换窗 */
    const nextId =
      mode === 'entry' ? dockNeighborId(entriesRef.current, id) : null;

    if (nextId === null) {
      beginClosing({ ...current, removeId: id }, true, 'dismiss');

      return;
    }

    writeEntries(removeDockEntry(entriesRef.current, id));
    restore(nextId, current.openedFrom);
  };

  const remove = (id: string) => removeEntry(id, 'entry');

  const removeWindowEntry = (id: string) => removeEntry(id, 'window');

  /**
   * 内容源头被删掉、且这扇窗是从列表点开接管的（`openedFrom: 'page'`）：条目跟着内容摘，
   * **窗不按程序坞顺序换一条**——坞序列这时是别的内容的列表，切过去与「从哪份列表打开的」相背。
   * 窗留在原地自己收尾（媒体顺位切下一张、列表空了才关窗；笔记 / 记录窗关窗），这里只摘条目。
   * 点图标打开的窗不这条路（走 `remove`），按坞顺序切到下一项。
   */
  const removeDeleted = (id: string) => {
    writeEntries(removeDockEntry(entriesRef.current, id));
  };

  /**
   * 清空程序坞（右下角控制组那颗垃圾桶确认之后）：条目整份删掉，停着的实例一起释放。
   * 正展开的那扇按弹窗默认淡出收场——条目已经先清空，淡出结束时 `finishClosing`
   * 写回的仍是空列表；收起动画进行中不接受清空，与其它程序坞点击同一口径。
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
   * header 的「收起到程序坞」按钮与点图标收起：页面弹窗与坞窗同一套，差异在 `dock-minimize` 里。
   * 返回是否真的收进去了；该类格位满拒收时为 false，调用方不要接着关窗。
   */
  const minimize = (
    descriptor: DockDescriptor,
    sourceEl: HTMLElement | null,
  ): boolean => {
    const { current } = windowRef;

    return minimizeDockWindow({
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

  return {
    clear,
    minimize,
    remove,
    removeDeleted,
    removeWindowEntry,
    requestCloseWindow,
  };
};
