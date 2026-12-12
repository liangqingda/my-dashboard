/**
 * 多选清单的三态推导：全选 / 半选 / 未选，以及点「全部」与点单项后的下一份选择。
 * 纯函数，组件只渲染；这样两种「空」口径（空 = 不限 / 空 = 没选）能用同一套判据。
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
 * - 某个键都没勾、且 `emptyMeansAll` 时，表示「不限」——全选行勾上、子项不勾；
 * - 勾满也是全选；
 * - 勾了一部分才是半选，空集合本身不算半选。
 */
export const checkListState = <T extends string>(
  keys: T[],
  selected: T[],
  emptyMeansAll: boolean,
): CheckListState => {
  const chosen = new Set(selected);
  const allSelected =
    keys.length > 0 &&
    (keys.every((key) => chosen.has(key)) ||
      (emptyMeansAll && selected.length === 0));

  return {
    allSelected,
    partiallySelected:
      !allSelected && selected.length > 0 && keys.some((key) => chosen.has(key)),
  };
};

/**
 * 点「全部」后的选择：
 * - 没全选 → 全勾；
 * - 已全选 → 清空（`emptyMeansAll` 时清空仍是「不限」，所以先让子项显式全勾一次，再点才清空）。
 */
export const selectionAfterToggleAll = <T extends string>(
  keys: T[],
  selected: T[],
  emptyMeansAll: boolean,
): T[] => {
  const { allSelected } = checkListState(keys, selected, emptyMeansAll);

  if (!allSelected) {
    return keys;
  }

  return emptyMeansAll && selected.length === 0 ? keys : [];
};

/** 勾 / 取消一个键：在已选里就摘掉，不在就补上（保持原有顺序） */
export const selectionAfterToggle = <T extends string>(
  selected: T[],
  key: T,
): T[] =>
  selected.includes(key)
    ? selected.filter((item) => item !== key)
    : [...selected, key];

/**
 * 「空 = 不限」口径下的归并：勾满就收成空数组。
 *
 * 勾满与空数组筛选结果完全一样，但两者同时存在会出现「『全部』勾着、子项也全勾」的
 * 双重表达。统一收成空数组后，全选状态只有「『全部』勾着、子项不勾」这一种画法；
 * 也顺手兼容旧持久化里存下的显式全量键。
 */
export const collapseAllSelected = <T extends string>(
  keys: T[],
  selected: T[],
): T[] =>
  keys.length > 0 && keys.every((key) => selected.includes(key)) ? [] : selected;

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
