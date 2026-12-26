/**
 * 把一扇窗收进程序坞：页面弹窗、瓦片、header 收坞按钮与 X / Esc 都走这一条。
 *
 * 两套口径：
 * - 页面弹窗：按当前内容的 id 找条目，有就更新快照，没有就新收一条（下次打开停在这一条）；
 * - 程序坞窗口：窗里正显示的那条在坞里就缩回它的图标，不在就先把它收成条目再缩回去；
 *   窗的归属（挂在哪颗图标上）不改挂，图标对应的始终是它自己那份内容。
 *
 * 返回是否真的收进去了：满员拒收时返回 false 并给提示，调用方据此**不关窗**、
 * 不跑收起动画——页面弹窗必须留在原地，不能「没进程序坞却先关掉了」。
 */

import type { DockWindowSlot } from '../dock-window';
import type { DockDescriptor, DockEntry } from '../types';

import { toDockEntry, upsertDockEntry } from './dock-entries';
import { closeExitOf } from './dock-exit';
import { notifyDockFull, notifyDockKindFull } from './dock-notice';

type MinimizeDockWindowOptions = {
  beginClosing: (
    slot: DockWindowSlot,
    removeOnExit: boolean,
    exit: 'minimize' | 'dismiss',
  ) => void;
  current: DockWindowSlot | null;
  descriptor: DockDescriptor;
  entries: DockEntry[];
  receiveEntry: (entry: DockEntry, sourceEl: HTMLElement | null) => void;
  sourceEl: HTMLElement | null;
  /** 视频一类的格位上限（系统设置里的「视频缓存上限」） */
  videoLimit: number;
  writeEntries: (next: DockEntry[]) => void;
};

export const minimizeDockWindow = ({
  beginClosing,
  current,
  descriptor,
  entries,
  receiveEntry,
  sourceEl,
  videoLimit,
  writeEntries,
}: MinimizeDockWindowOptions): boolean => {
  if (current?.phase === 'closing') {
    return false;
  }

  /*
   * 程序坞窗口的收起落点按**窗里正显示的那条**算：
   *
   * - 它在坞里（翻到了另一条、或刚落进坞）：缩回它自己的图标。图标上亮着的是这一条，
   *   动画却飞向窗挂着的另一颗，就是两处对不上（归属不改挂，见 `src/dock/README.md`）；
   * - 它不在坞里：先把它收成条目、再缩回新长出来的这颗——header 那颗按钮这时写的是
   *   「加入 / 关闭并收起到程序坞」，只回原图标不落条目，人正在看的内容就一条不留；
   *   不跑飞入动画：这一窗自己还要缩进图标，两颗一起飞谁也看不清。
   * - 条目满员（整坞 / 该类格位）时按收不进去处理：条目不写、窗也不收。
   *
   * 页面里点开接管的窗（`openedFrom: 'page'`）例外：它从列表唤起，收起就按页面弹窗的
   * 口径关掉——淡出收场、实例卸载、落点回到列表，条目照旧留在坞里（不收进停泊表）。
   */
  if (current !== null && descriptor.origin === 'dock') {
    let shownEntry = entries.find((entry) => entry.id === descriptor.id);

    if (shownEntry === undefined) {
      const created = toDockEntry(
        descriptor,
        window.location.pathname,
        Date.now(),
      );
      const { accepted, entries: next, kindFull } = upsertDockEntry(
        entries,
        created,
        videoLimit,
      );

      if (!accepted) {
        if (kindFull === undefined) {
          notifyDockFull();
        } else {
          notifyDockKindFull(kindFull);
        }

        return false;
      }

      writeEntries(next);
      shownEntry = created;
    }

    beginClosing(
      { ...current, contentEntry: shownEntry },
      false,
      closeExitOf(current.openedFrom),
    );

    return true;
  }

  const created = toDockEntry(descriptor, window.location.pathname, Date.now());
  const existing = entries.find((entry) => entry.id === descriptor.id);
  const target: DockEntry =
    existing === undefined
      ? created
      : { ...created, createdAt: existing.createdAt, page: existing.page };
  const { accepted, entries: next, kindFull } = upsertDockEntry(
    entries,
    target,
    videoLimit,
  );

  if (!accepted) {
    if (kindFull === undefined) {
      notifyDockFull();
    } else {
      notifyDockKindFull(kindFull);
    }

    return false;
  }

  writeEntries(next);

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
