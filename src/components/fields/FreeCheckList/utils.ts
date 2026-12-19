/**
 * 多选清单的三态推导：全选 / 半选 / 未选，以及点「全部」与点单项后的下一份选择。
 * 纯函数，组件只渲染；选择按字面理解，空数组就是一项都没勾。
 */

import type { CheckListEntry } from './types';

/** 清单里所有可勾选的键，按渲染顺序摊平（父组取子项） */
export const collectCheckKeys = <T extends string>(
  entries: CheckListEntry<T>[],
): T[] =>
  entries.flatMap((entry) =>
    entry.kind === 'group' ? entry.items.map((item) => item.key) : [entry.key],
  );

/** 全选行的三态 */
export type CheckListState = {
  /** 全选行是否勾上 */
  allSelected: boolean;
  /** 是否半选（勾了一部分） */
  partiallySelected: boolean;
};

/**
 * 由选项键与已选键推出全选行的三态。
 *
 * - 勾满就是全选；
 * - 勾了一部分才是半选，空集合本身既不全选也不半选。
 */
export const checkListState = <T extends string>(
  keys: T[],
  selected: T[],
): CheckListState => {
  const chosen = new Set(selected);
  const allSelected =
    keys.length > 0 && keys.every((key) => chosen.has(key));

  return {
    allSelected,
    partiallySelected:
      !allSelected && selected.length > 0 && keys.some((key) => chosen.has(key)),
  };
};

/** 点「全部」后的选择：没全选 → 全勾；已全选 → 全部取消 */
export const selectionAfterToggleAll = <T extends string>(
  keys: T[],
  selected: T[],
): T[] => {
  const { allSelected } = checkListState(keys, selected);

  return allSelected ? [] : keys;
};

/**
 * 点单项后的下一份选择：
 * - 当前勾满（全选态）：点某项只留这一项，不再把它从全选里摘掉；
 * - 只剩这一项时：点回它回到全选，不再把它摘掉（空选择只能由「全部」行触发）；
 * - 其余照旧：在已选里就摘掉，不在就补上（保持原有顺序）。
 */
export const selectionAfterToggle = <T extends string>(
  keys: T[],
  selected: T[],
  key: T,
): T[] => {
  const { allSelected } = checkListState(keys, selected);

  if (allSelected) {
    return [key];
  }

  if (keys.length > 0 && selected.length === 1 && selected[0] === key) {
    return [...keys];
  }

  return selected.includes(key)
    ? selected.filter((item) => item !== key)
    : [...selected, key];
};

/**
 * 点父组行后的下一份选择：
 * - 当前勾满（全选态）：点父组只留这一组的子项；
 * - 组内全勾：整组清空；若清完整份选择变空（正是这一组被隔离出来的状态），回到全选；
 * - 没勾满：整组勾上。
 */
export const selectionAfterToggleGroup = <T extends string>(
  keys: T[],
  selected: T[],
  childKeys: T[],
): T[] => {
  const { allSelected } = checkListState(keys, selected);

  if (allSelected) {
    return [...childKeys];
  }

  const chosen = new Set(selected);
  const allChecked = childKeys.every((key) => chosen.has(key));

  if (!allChecked) {
    return [...new Set([...selected, ...childKeys])];
  }

  const kept = selected.filter((item) => !childKeys.includes(item));

  return kept.length > 0 ? kept : [...keys];
};

/**
 * 选择是否真的收窄了结果：勾满不算条件；一个都没勾也算条件（会筛成空列表）。
 * 页面用它决定筛选图标是否高亮，清单本身只按字面渲染。
 */
export const isCheckSelectionNarrowed = <T extends string>(
  keys: T[],
  selected: T[],
): boolean => keys.length > 0 && selected.length < keys.length;

/** 折叠摘要：全选写「全部」，勾一部分报数量，一个没勾写「未选」 */
export const checkListSummary = (
  allSelected: boolean,
  selectedCount: number,
): string => {
  if (allSelected) {
    return '全部';
  }

  return selectedCount > 0 ? `已选 ${selectedCount} 项` : '未选';
};
