/**
 * 坞窗的「作用对象」：它挂在哪颗图标上、`←` / `→` 从第几格起跳。
 *
 * 窗内翻到程序坞外的内容后，窗仍算挂在原来那颗图标上（`ownerId`），
 * 所以收起落点、图标激活与切换格位都先看当前内容有没有收录，再退回这颗图标。
 */

import type { DockStepScope } from '@/settings/types';
import { stepItem } from '@/utils/step-item';

import type { DockEntry } from '../types';

import { dockSourceKey } from './dock-source-group';

/** 窗挂着的那颗图标条目；条目刚被删掉时退回窗口自己那一条 */
export const dockOwnerEntry = (
  entries: readonly DockEntry[],
  ownerId: string | null,
  fallback: DockEntry,
): DockEntry => entries.find((entry) => entry.id === ownerId) ?? fallback;

/**
 * `←` / `→` 的起跳格位：窗里正显示的那条在程序坞里就用它，
 * 否则退回窗挂着的图标（翻到程序坞外内容时按图标位置切换），都没有返回 `-1`。
 */
export const dockStepIndex = (
  entries: readonly DockEntry[],
  shownId: string | null,
  ownerId: string | null,
): number => {
  const id =
    shownId !== null && entries.some((entry) => entry.id === shownId)
      ? shownId
      : ownerId;

  return id === null ? -1 : entries.findIndex((entry) => entry.id === id);
};

/**
 * 这一扇窗的「切换范围」：设置选 `all` 是整条程序坞，选 `group` 则是**程序坞页上它所在的那一组**
 * ——同一页面、同一文件夹链里的条目（页面上画成一段、段头是一条能点进去的路径）。
 * 返回这一份格子与当前落在第几格。
 *
 * 判据只用 `dockSourceKey`：页面的分组、按箭头走的一组必须是同一份，否则就会出现
 * 「页面上一组一组分着显示，按下一个却跳进了另一组」。窗口种类不参与——同一组里可以同时有
 * 整篇预览与区块预览。
 *
 * header 计数与「上一个 / 下一个」都读它，所以计数报的是按下箭头真会走的那份。
 */
export const dockStepShelf = (
  entries: readonly DockEntry[],
  shownId: string | null,
  ownerId: string | null,
  scope: DockStepScope,
): { entries: readonly DockEntry[]; index: number } => {
  const index = dockStepIndex(entries, shownId, ownerId);

  /* 当前格位认不出来（窗正在关 / 坞里已没有它的格子）：没有范围可言 */
  if (index < 0) {
    return { entries: [], index: -1 };
  }

  const base = entries[index];
  const shelf =
    scope === 'group'
      ? entries.filter((entry) => dockSourceKey(entry) === dockSourceKey(base))
      : entries;

  return {
    entries: shelf,
    index: shelf.findIndex((entry) => entry.id === base.id),
  };
};

/**
 * 「上一个 / 下一个」这一下切到谁：范围为整条程序坞或同一类窗口那一组，
 * 两端折回另一端由 `stepItem` 定；滑动方向仍由调用方按按下的那颗键给，不在这里按条目先后猜。
 * 没有可去的地方（范围内只剩这一条）返回 `undefined`，调用方原地不动。
 */
export const dockStepTarget = (
  entries: readonly DockEntry[],
  shownId: string | null,
  ownerId: string | null,
  delta: -1 | 1,
  scope: DockStepScope,
): DockEntry | undefined => {
  const shelf = dockStepShelf(entries, shownId, ownerId, scope);

  return stepItem(shelf.entries, shelf.index, delta);
};

/**
 * 从程序坞里摘掉 `id` 之后，这一扇窗该切到哪一条：按「切换范围」取它的下一格
 * （`all` 是整条程序坞，`group` 是程序坞页上它所在的那一组），末尾折回另一端。
 * 范围内没有别的条目可切时返回 `null`——那时窗只能按关闭收场。
 */
export const dockNeighborId = (
  entries: readonly DockEntry[],
  id: string,
  scope: DockStepScope,
): string | null => {
  const shelf = dockStepShelf(entries, id, id, scope);
  const next = stepItem(shelf.entries, shelf.index, 1);

  return next === undefined ? null : next.id;
};
