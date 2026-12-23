/**
 * 技术笔记页的纯函数：分类标题回填、列表排序与条目类型段。
 * 都不依赖 React，列表与弹窗共用同一套展示口径；关键词与时间 / 分类过滤归
 * `utils/filter-records.ts`。
 */

import { formatDateTime } from '@/utils/format';
import type { TechNotesIndex, TechRecord } from '@/utils/tech-notes';

import type { TechSort } from '../types';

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

/** 时间串（ISO 8601）的毫秒值；缺失或解析不出来返回 null（排序里沉到最后） */
const timeMs = (iso: string): number | null => {
  if (iso === '') {
    return null;
  }

  const parsed = Date.parse(iso);

  return Number.isNaN(parsed) ? null : parsed;
};

/** 学习顺序的站号；没挂路线（空串）或不是数字返回 null（排序里沉到最后） */
const routeStop = (routeOrder: string): number | null => {
  const stop = Number.parseInt(routeOrder, 10);

  return Number.isNaN(stop) ? null : stop;
};

/**
 * 缺值的比较：两边都有值才比大小并取方向，缺值的一方两个方向都沉到最后——
 * 没挂路线 / 读不出时间就没有可比的位置，不该因为反转方向跑到最前。
 */
const compareOptional = (
  a: number | null,
  b: number | null,
  factor: number,
): number => {
  if (a === null || b === null) {
    return (a === null ? 1 : 0) - (b === null ? 1 : 0);
  }

  return (a - b) * factor;
};

/**
 * 列表展示顺序：按当前排序列与方向排。「学习顺序」比站号、「更新时间」比时间戳，
 * 缺值一律沉到最后；主键相同时按更新时间倒序、再按 ID 升序，保证同一份数据每次排出来一样。
 */
export const sortRecords = (
  records: TechRecord[],
  sort: TechSort,
): TechRecord[] => {
  const factor = sort.direction === 'asc' ? 1 : -1;

  return records.toSorted((a, b) => {
    const primary =
      sort.key === 'order'
        ? compareOptional(
            routeStop(a.routeOrder),
            routeStop(b.routeOrder),
            factor,
          )
        : compareOptional(timeMs(a.updatedAt), timeMs(b.updatedAt), factor);

    if (primary !== 0) {
      return primary;
    }

    return (
      (timeMs(b.updatedAt) ?? 0) - (timeMs(a.updatedAt) ?? 0) ||
      a.id.localeCompare(b.id)
    );
  });
};

/** 「更新时间」列的展示文案，如 2026/12/10 20:52；读不出来返回空串，由调用方回落占位符 */
export const updatedAtLabel = (iso: string): string => {
  const ms = timeMs(iso);

  return ms === null ? '' : formatDateTime(ms);
};

/** 没有分类键的记录收成一段时的段标题 */
export const UNCATEGORIZED_GROUP_LABEL = '未分类';

/** 一条记录的类型段：网格的条目类型段与表格分组同一套（「未掌握 / 已掌握」） */
export const recordTag = (record: TechRecord): { key: string; label: string } =>
  record.mastered
    ? { key: 'archived', label: '已掌握' }
    : { key: 'note', label: '未掌握' };
