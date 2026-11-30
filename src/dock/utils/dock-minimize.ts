/**
 * 把一扇窗收进程序坞：页面弹窗、瓦片、`⌘M` 与 X / Esc 都走这一条。
 *
 * 两套口径：
 * - 页面弹窗：按当前内容的 id 找条目，有就更新快照，没有就新收一条（下次打开停在这一条）；
 * - 程序坞窗口：窗挂在哪颗图标上就回到哪颗；窗里正显示的那条还没收录时，先按当前内容的 id
 *   收一条再回图标，收录后条目快照不动——图标对应的始终是它自己那份内容。
 *
 * 返回是否真的收进去了：满员拒收时返回 false 并给提示，调用方据此**不关窗**、
 * 不跑收起动画——页面弹窗必须留在原地，不能「没进程序坞却先关掉了」。
 */

import type { DockWindowSlot } from '../dock-window';
import type { DockDescriptor, DockEntry } from '../types';

import { toDockEntry, upsertDockEntry } from './dock-entries';
import { notifyDockFull, notifyDockKindFull } from './dock-notice';

type MinimizeDockWindowArgs = {
  beginClosing: (
    slot: DockWindowSlot,
    removeOnExit: boolean,
    exit: 'minimize' | 'dismiss',
  ) => void;
  current: DockWindowSlot | null;
  descriptor: DockDescriptor;
  entries: DockEntry[];
  /** 这扇窗现在挂着的图标条目（收起落点）；没有窗时传 null */
  ownerEntry: DockEntry | null;
  receiveEntry: (entry: DockEntry, sourceEl: HTMLElement | null) => void;
  sourceEl: HTMLElement | null;
  writeEntries: (next: DockEntry[]) => void;
};

export const minimizeDockWindow = ({
  beginClosing,
  current,
  descriptor,
  entries,
  ownerEntry,
  receiveEntry,
  sourceEl,
  writeEntries,
}: MinimizeDockWindowArgs): boolean => {
  if (current?.phase === 'closing') {
    return false;
  }

  /*
   * 程序坞窗口收起只回它挂着的图标：**窗里正显示的那条**已经在坞里时，翻篇换来的内容不写回条目，
   * 下次点这颗图标仍然装出它自己那份内容（点它也是「装回」而不是「收起」）。
   *
   * 翻到坞外的一条时先把这一条收成条目、再回图标：header 那颗按钮这时写的是
   * 「加入 / 关闭并收起到程序坞」，只回图标不落条目就是把人正在看的内容收没了。
   * 不跑飞入动画——这一窗自己还要缩回它的图标，两颗一起飞谁也看不清。
   * 条目满员（整坞 / 该类格位）时按收不进去处理：条目不写、窗也不收。
   */
  if (current !== null && descriptor.origin === 'dock') {
    if (!entries.some((entry) => entry.id === descriptor.id)) {
      const created = toDockEntry(
        descriptor,
        window.location.pathname,
        Date.now(),
      );
      const { accepted, entries: next, kindFull } = upsertDockEntry(
        entries,
        created,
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
    }

    beginClosing(
      { ...current, contentEntry: ownerEntry ?? current.entry },
      false,
      'minimize',
    );

    return true;
  }

  const created = toDockEntry(descriptor, window.location.pathname, Date.now());
  const existing = entries.find((entry) => entry.id === descriptor.id);
  const target: DockEntry =
    existing === undefined
      ? created
      : { ...created, createdAt: existing.createdAt, page: existing.page };
  const { accepted, entries: next, kindFull } = upsertDockEntry(entries, target);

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
