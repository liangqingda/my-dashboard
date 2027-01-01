/**
 * 把一扇窗收进置物架：页面弹窗、瓦片、header 收架按钮与 X / Esc 都走这一条。
 *
 * 两套口径：
 * - 页面弹窗：按当前内容的 id 找条目，有就更新快照，没有就新收一条（下次打开停在这一条）；
 * - 置物架窗口：窗里正显示的那条在架里就缩回它的图标，不在就先把它收成条目再缩回去；
 *   窗的归属（挂在哪颗图标上）不改挂，图标对应的始终是它自己那份内容。
 *
 * 返回是否真的收进去了：该类格位占满拒收时返回 false 并给提示，调用方据此**不关窗**、
 * 不跑收起动画——页面弹窗必须留在原地，不能「没进置物架却先关掉了」。
 */

import type { ShelfWindowSlot } from '../shelf-window';
import type { ShelfDescriptor, ShelfEntry } from '../types';

import { toShelfEntry, upsertShelfEntry } from './shelf-entries';
import { closeExitOf } from './shelf-exit';
import { notifyShelfKindFull } from './shelf-notice';

type MinimizeShelfWindowOptions = {
  beginClosing: (
    slot: ShelfWindowSlot,
    removeOnExit: boolean,
    exit: 'minimize' | 'dismiss',
  ) => void;
  current: ShelfWindowSlot | null;
  descriptor: ShelfDescriptor;
  entries: ShelfEntry[];
  receiveEntry: (entry: ShelfEntry, sourceEl: HTMLElement | null) => void;
  sourceEl: HTMLElement | null;
  /** 视频一类的格位上限（系统设置里的「视频缓存上限」） */
  videoLimit: number;
  writeEntries: (next: ShelfEntry[]) => void;
};

export const minimizeShelfWindow = ({
  beginClosing,
  current,
  descriptor,
  entries,
  receiveEntry,
  sourceEl,
  videoLimit,
  writeEntries,
}: MinimizeShelfWindowOptions): boolean => {
  if (current?.phase === 'closing') {
    return false;
  }

  /*
   * 置物架窗口的收起落点按**窗里正显示的那条**算：
   *
   * - 它在架里（翻到了另一条、或刚落进架）：缩回它自己的图标。图标上亮着的是这一条，
   *   动画却飞向窗挂着的另一颗，就是两处对不上（归属不改挂，见 `src/shelf/README.md`）；
   * - 它不在架里：先把它收成条目、再缩回新长出来的这颗——只回原图标不落条目，
   *   人正在看的内容就一条不留；
   *   不跑飞入动画：这一窗自己还要缩进图标，两颗一起飞谁也看不清。
   * - 该类格位占满（视频这类占一份停泊保活）时按收不进去处理：条目不写、窗也不收。
   *
   * 页面里点开接管的窗（`openedFrom: 'page'`）例外：它从列表唤起，收起就按页面弹窗的
   * 口径关掉——淡出收场、实例卸载、落点回到列表，条目照旧留在架里（不收进停泊表）。
   */
  if (current !== null && descriptor.origin === 'shelf') {
    let shownEntry = entries.find((entry) => entry.id === descriptor.id);

    if (shownEntry === undefined) {
      /*
       * 来源页沿用**窗自己那条**（挂在哪颗图标上，那一条记着内容来自哪一页），
       * 不拿当前路由：窗是从架里打开的，此刻路由可能是置物架页自己，
       * 记成它分组路径就成了「置物架 > phrases」，与内容实际所在的页对不上。
       * 翻篇只在同一页的列表里走，来源页不跟着内容变。
       */
      const created = toShelfEntry(descriptor, current.entry.page, Date.now());
      const result = upsertShelfEntry(entries, created, videoLimit);

      if (!result.accepted) {
        notifyShelfKindFull(result.kindFull);

        return false;
      }

      writeEntries(result.entries);
      shownEntry = created;
    }

    beginClosing(
      { ...current, contentEntry: shownEntry },
      false,
      closeExitOf(current.openedFrom),
    );

    return true;
  }

  const created = toShelfEntry(descriptor, window.location.pathname, Date.now());
  const existing = entries.find((entry) => entry.id === descriptor.id);
  const target: ShelfEntry =
    existing === undefined
      ? created
      : { ...created, createdAt: existing.createdAt, page: existing.page };
  const result = upsertShelfEntry(entries, target, videoLimit);

  if (!result.accepted) {
    notifyShelfKindFull(result.kindFull);

    return false;
  }

  writeEntries(result.entries);

  // 同一扇窗还开着（页面弹窗与它同一条）：复用窗实例收回去
  if (current !== null && current.entry.id === descriptor.id) {
    beginClosing(
      { ...current, contentEntry: current.entry },
      false,
      'minimize',
    );

    return true;
  }

  receiveEntry(target, sourceEl);

  return true;
};
