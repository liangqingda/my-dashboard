/**
 * 技术笔记页的纯函数：分类标题回填与关键词过滤。
 * 都不依赖 React，列表与弹窗共用同一套展示口径。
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

/**
 * 关键词搜索：标题、结论、分类标题、项目、标签任一处包含即命中，
 * 忽略大小写与首尾空白。只过滤列表已有的摘要字段。
 */
export const searchNotes = (
  records: TechRecord[],
  keyword: string,
  categoryLabels: Map<string, string>,
): TechRecord[] => {
  const needle = keyword.trim().toLowerCase();

  if (!needle) {
    return records;
  }

  return records.filter((record) =>
    [
      record.title,
      record.summary,
      categoryLabel(categoryLabels, record.category),
      record.project ?? '',
      ...record.tags,
    ]
      .join(' ')
      .toLowerCase()
      .includes(needle),
  );
};

/** 计数文案：筛选命中数与总数 */
export const countLabel = (shown: number, total: number): string =>
  shown === total ? `共 ${total} 条` : `筛出 ${shown} / ${total} 条`;
