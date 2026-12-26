/**
 * 坞条上摆哪几颗：整坞不设条数上限，条上只留**后加入的** `DOCK_BAR_VISIBLE_ENTRIES` 颗。
 *
 * 只在显示侧生效：条上摆不下的条目仍在坞里，程序坞页（`/dock`）全列、点开照样恢复，
 * 收录一口也不拦（见 `dock-entries`）。所以这里不删条目、不改快照，只做一份取子集。
 */

import { DOCK_BAR_VISIBLE_ENTRIES } from '../constants';
import type { DockEntry } from '../types';

/**
 * 「后加入」按 `createdAt` 认，不按数组顺序：存的顺序是按窗口种类分好组的，
 * 直接切尾巴会得到「某几类全在、某几类一颗没有」，那不是「最近收的那些」。
 */
export const dockBarEntries = (entries: readonly DockEntry[]): DockEntry[] => {
  if (entries.length <= DOCK_BAR_VISIBLE_ENTRIES) {
    return [...entries];
  }

  return entries
    .toSorted((left, right) => left.createdAt - right.createdAt)
    .slice(-DOCK_BAR_VISIBLE_ENTRIES);
};
