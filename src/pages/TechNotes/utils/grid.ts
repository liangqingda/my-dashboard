/**
 * 网格视图的文件夹树：根 → 分类组（父组，如「面试」）→ 分类 → 记录。
 *
 * 与表格分组（`utils/notes.ts` 的 `groupByCategory`）不是一套：那边只切一层段、段序跟分类清单；
 * 这里要按索引里的父组多一层可下钻的文件夹。空分类不产生文件夹——与「不产生零行的段」同一口径。
 */

import type { CollectionNode } from '@/components/panels/CollectionGrid/hooks/useCollectionTrail';
import type {
  TechCategory,
  TechCategoryGroup,
  TechRecord,
} from '@/utils/tech-notes';

import { UNCATEGORIZED_GROUP_LABEL } from './notes';

/** 键前缀：分类组与分类各自成域，避免同名键在同一层撞在一起 */
const GROUP_KEY_PREFIX = 'group:';
const CATEGORY_KEY_PREFIX = 'category:';

/** 技术方案的网格节点：条目就是记录本身 */
type TechNode = CollectionNode<TechRecord>;

export const buildTechGridTree = (
  records: TechRecord[],
  categories: TechCategory[],
  groups: TechCategoryGroup[],
): TechNode => {
  /** 分类键 → 这一类记录（保持表格当前的排序） */
  const buckets = new Map<string, TechRecord[]>();

  for (const record of records) {
    buckets.set(record.category, [
      ...(buckets.get(record.category) ?? []),
      record,
    ]);
  }

  /** 分类的中文名：清单优先，清单没声明的用记录自带的分类名，再退回键名 */
  const labelOf = (key: string): string => {
    const declared = categories.find((category) => category.key === key);

    if (declared !== undefined) {
      return declared.name;
    }

    if (key === '') {
      return UNCATEGORIZED_GROUP_LABEL;
    }

    return buckets.get(key)?.[0]?.categoryName || key;
  };

  const categoryNodes = new Map<string, TechNode>(
    [...buckets.entries()].map(([key, rows]) => [
      key,
      {
        count: rows.length,
        entries: rows,
        folders: [],
        key: `${CATEGORY_KEY_PREFIX}${key}`,
        label: labelOf(key),
      },
    ]),
  );

  /** 顶层顺序：清单声明过的分类按清单顺序，清单外的按标题排（与分组切段同一口径） */
  const declaredOrder = categories
    .map((category) => category.key)
    .filter((key) => categoryNodes.has(key));
  const extraOrder = [...categoryNodes.keys()]
    .filter((key) => !categories.some((category) => category.key === key))
    .toSorted((left, right) =>
      labelOf(left).localeCompare(labelOf(right), 'zh'),
    );

  /** 已经挂进某个分类组的分类键：剩下的才是顶层分类文件夹 */
  const groupedKeys = new Set<string>();
  const groupNodes = groups.flatMap((group) => {
    const children = group.children.flatMap((key) => {
      const node = categoryNodes.get(key);

      if (node === undefined) {
        return [];
      }

      groupedKeys.add(key);

      return [node];
    });

    if (children.length === 0) {
      return [];
    }

    return [
      {
        count: children.reduce((total, child) => total + child.count, 0),
        entries: [],
        folders: children,
        key: `${GROUP_KEY_PREFIX}${group.key}`,
        label: group.name,
      } satisfies TechNode,
    ];
  });

  const topCategories = [...declaredOrder, ...extraOrder]
    .filter((key) => !groupedKeys.has(key))
    .flatMap((key) => {
      const node = categoryNodes.get(key);

      return node === undefined ? [] : [node];
    });

  return {
    count: records.length,
    entries: [],
    folders: [...groupNodes, ...topCategories],
    key: 'root',
    label: '全部',
  };
};
