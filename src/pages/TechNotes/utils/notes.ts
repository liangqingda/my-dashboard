/**
 * 技术笔记页的纯函数：分类标题回填、列表排序与分组切段。
 * 都不依赖 React，列表与弹窗共用同一套展示口径；关键词与时间 / 分类过滤归
 * `utils/filter-records.ts`。
 */

import type { TechCategory, TechNotesIndex, TechRecord } from '@/utils/tech-notes';

import type { RecordGroup } from '../types';

/** 分类键 → 中文标题；清单缺失或没声明的分类用键名兜底，不让它静默消失 */
export const buildCategoryLabels = (
  categories: TechNotesIndex['categories'],
): Map<string, string> =>
  new Map(categories.map((category) => [category.key, category.name]));

/** 分类键的中文标题：清单缺这一项时回落键名 */
export const categoryLabel = (
  labels: Map<string, string>,
  key: string,
): string => labels.get(key) ?? key;

/** 添加时间的毫秒值；缺失或解析不出来时返回 null（排序里排最后） */
const addedMs = (record: TechRecord): number | null => {
  if (record.addedAt === '') {
    return null;
  }

  const parsed = Date.parse(record.addedAt);

  return Number.isNaN(parsed) ? null : parsed;
};

/**
 * 列表展示顺序：按添加时间倒序（新添加的在最前），缺添加时间的排最后，
 * 同一时间按 ID 排，保证顺序稳定。
 */
export const orderByAddedDesc = (records: TechRecord[]): TechRecord[] =>
  records.toSorted((a, b) => {
    const aMs = addedMs(a);
    const bMs = addedMs(b);

    if (aMs === null && bMs === null) {
      return a.id.localeCompare(b.id);
    }

    if (aMs === null) {
      return 1;
    }

    if (bMs === null) {
      return -1;
    }

    return bMs - aMs || a.id.localeCompare(b.id);
  });

/** 没有分类键的记录收成一段时的段标题 */
export const UNCATEGORIZED_GROUP_LABEL = '未分类';

/** 清单没声明的分类：段标题优先用记录自带的分类名，再退回键名 */
const fallbackLabel = (key: string, record: TechRecord): string => {
  if (key === '') {
    return UNCATEGORIZED_GROUP_LABEL;
  }

  return record.categoryName === '' ? key : record.categoryName;
};

/**
 * 表格分组显示：把已排好序的行按分类切成段，段序跟索引里的分类清单
 * （`categories.json` 的顺序，也是页面「分类」筛选里的顺序）。
 *
 * 段内不再重排：行序就是平铺时的添加时间倒序，切段只决定「哪一段先出现」。
 * 清单里没声明的分类与没有分类的记录排在清单之后，彼此按段标题排，保证顺序稳定；
 * 空分类不产生段（一段标题配零行没有意义），没有行时返回空数组。
 */
export const groupByCategory = (
  records: TechRecord[],
  categories: TechCategory[],
): RecordGroup[] => {
  const buckets = new Map<string, TechRecord[]>();

  for (const record of records) {
    const bucket = buckets.get(record.category) ?? [];

    bucket[bucket.length] = record;
    buckets.set(record.category, bucket);
  }

  const declared = new Set(categories.map((category) => category.key));
  const groups = categories.flatMap((category) => {
    const rows = buckets.get(category.key);

    return rows === undefined
      ? []
      : [{ key: category.key, label: category.name, rows }];
  });

  const extras = [...buckets.entries()]
    .filter(([key]) => !declared.has(key))
    .map(([key, rows]) => ({
      key,
      label: fallbackLabel(key, rows[0]),
      rows,
    }))
    .toSorted((a, b) => a.label.localeCompare(b.label, 'zh'));

  return [...groups, ...extras];
};
