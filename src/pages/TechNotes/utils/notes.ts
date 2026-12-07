/**
 * 技术笔记页的纯函数：分类标题回填与列表排序。
 * 都不依赖 React，列表与弹窗共用同一套展示口径；关键词与时间 / 分类过滤归
 * `utils/filter-records.ts`。
 */

import type { TechNotesIndex, TechRecord } from '@/utils/tech-notes';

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
