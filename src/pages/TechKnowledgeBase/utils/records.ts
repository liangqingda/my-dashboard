/**
 * 技术知识库的纯函数：分类标题回填、筛选与计数。
 * 都不依赖 React，列表与详情共用同一套展示口径。
 */

import type { TechRecord } from '@/utils/tech-notes';

import type { TechCategory } from '../types';

/** 分类键 → 中文标题；清单缺失或没声明的分类用键名兜底，不让它静默消失 */
export const buildCategoryLabels = (
  categories: TechCategory[],
): Map<string, string> =>
  new Map(categories.map((category) => [category.key, category.name]));

/** 分类键的中文标题：清单缺这一项时回落键名 */
export const categoryLabel = (
  labels: Map<string, string>,
  key: string,
): string => labels.get(key) ?? key;

/** 按分类 + 项目筛选；分类 / 项目为空串表示不按这一项过滤 */
export const filterRecords = (
  records: TechRecord[],
  categoryKey: string,
  project: string,
): TechRecord[] =>
  records.filter(
    (record) =>
      (categoryKey === '' || record.category === categoryKey) &&
      (project === '' || record.project === project),
  );

/**
 * 关键词搜索：标题、结论、分类标题、项目、标签任一处包含即命中，忽略大小写与首尾空白。
 * 只过滤列表已有的摘要字段——不回服务端重查，也不为了搜索去把正文拉下来。
 */
export const searchRecords = (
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

/** 项目清单：索引里出现过的项目去重，没打标的不摆空选项 */
export const collectProjects = (records: TechRecord[]): string[] =>
  Array.from(
    new Set(
      records
        .map((record) => record.project)
        .filter((item): item is string => item !== null && item !== ''),
    ),
  );

/** 添加时间的毫秒值；缺失或解析不出来时返回 null（排序里排最后） */
const addedMs = (record: TechRecord): number | null => {
  if (record.addedAt === '') {
    return null;
  }

  const ms = Date.parse(record.addedAt);

  return Number.isNaN(ms) ? null : ms;
};

/**
 * 列表展示顺序：添加时间倒序（最近加的在最前），缺添加时间的排最后，
 * 同一时间按 ID，保证顺序稳定。排序作用于全部筛选结果，页面再截前 `LIST_LIMIT` 条。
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
