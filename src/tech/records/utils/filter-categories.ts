/**
 * 筛选面板的分类清单组织：顶层分类原样平铺，声明了分组（`groups`）的分类
 * 收成一个父组项（父行 + 子分类）。纯函数、不可变构建，不依赖 React，
 * 组件只负责勾选态与回传。
 *
 * 组块位置跟它在分类清单里第一个子项的位置走；组内子项顺序跟 `group.children`
 * 的声明顺序，不跟分类清单里的先后。清单里没声明的子键、旧索引里带 `groupName`
 * 但 `groups` 没声明的分类，都退回平铺，不丢项。
 */

import type { TechCategory, TechCategoryGroup } from '@/utils/tech-notes';

/** 筛选清单的一条：顶层分类，或一个父组（父行 + 子分类） */
export type FilterCategoryEntry =
  | { kind: 'category'; category: TechCategory }
  | { kind: 'group'; group: TechCategoryGroup; children: TechCategory[] };

/** 子分类键 → 所属分组；用于判断一个分类归哪组 */
const childGroupMap = (groups: TechCategoryGroup[]): Map<string, TechCategoryGroup> =>
  new Map(
    groups.flatMap((group) =>
      group.children.map((child) => [child, group] as const),
    ),
  );

/**
 * 把分类清单组织成筛选面板的渲染序列。
 *
 * 按分类清单顺序扫描：某组的第一个子分类出现时输出父组项（子项按 `children`
 * 声明顺序取清单里存在的分类），同组后续子分类跳过；不属于任何组的分类原样输出。
 */
export const buildFilterEntries = (
  categories: TechCategory[],
  groups: TechCategoryGroup[],
): FilterCategoryEntry[] => {
  const childToGroup = childGroupMap(groups);
  const categoryByKey = new Map(categories.map((item) => [item.key, item]));

  return categories.flatMap<FilterCategoryEntry>((category, index) => {
    const group = childToGroup.get(category.key);

    // 没声明分组的分类原样平铺
    if (group === undefined) {
      return [{ kind: 'category' as const, category }];
    }

    // 同组的前序子分类已在清单里出现过：组已输出，这个子项收在父组里、不再单列
    const seenBefore = categories
      .slice(0, index)
      .some((earlier) => childToGroup.get(earlier.key)?.key === group.key);

    if (seenBefore) {
      return [];
    }

    const children = group.children
      .map((childKey) => categoryByKey.get(childKey))
      .filter((child): child is TechCategory => child !== undefined);

    // 组声明了但清单里一个子分类都对不上（脏数据）：退回平铺，不留一个空父行
    if (children.length === 0) {
      return [{ kind: 'category' as const, category }];
    }

    return [{ kind: 'group' as const, group, children }];
  });
};
