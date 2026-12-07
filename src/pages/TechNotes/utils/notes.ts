/**
 * 技术笔记页的纯函数：分类标题回填与计数。
 * 都不依赖 React，列表与弹窗共用同一套展示口径；关键词与时间 / 分类过滤归
 * `utils/filter-records.ts`。
 */

import type { TechNotesIndex } from '@/utils/tech-notes';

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

/** 计数文案：筛选命中数与总数 */
export const countLabel = (shown: number, total: number): string =>
  shown === total ? `共 ${total} 条` : `筛出 ${shown} / ${total} 条`;
