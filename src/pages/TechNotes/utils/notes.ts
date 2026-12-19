/**
 * 技术笔记页的纯函数：分类标题回填、列表排序与分组切段。
 * 都不依赖 React，列表与弹窗共用同一套展示口径；关键词与时间 / 分类过滤归
 * `utils/filter-records.ts`。
 */

import { formatDateTime } from '@/utils/format';
import { newestMsIn, sortGroupsByRecency } from '@/utils/group-recency';
import type { TechCategory, TechNotesIndex, TechRecord } from '@/utils/tech-notes';

import type { RecordGroup, TechSort } from '../types';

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

/** 清单没声明的分类：段标题优先用记录自带的分类名，再退回键名 */
const fallbackLabel = (key: string, record: TechRecord): string => {
  if (key === '') {
    return UNCATEGORIZED_GROUP_LABEL;
  }

  return record.categoryName === '' ? key : record.categoryName;
};

/**
 * 表格分组显示：把已排好序的行按分类切成段，段的先后按各段里最新一条的更新时间倒序
 * （最近动过的分类排最前，与全站默认排序同一口径）。
 *
 * 段内不再重排：行序就是平铺时的排序结果，切段只决定「哪一段先出现」。
 * 清单里没声明的分类与没有分类的记录同场比较时间，时间相同保持清单顺序；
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

  return sortGroupsByRecency(
    [...groups, ...extras],
    (group) => newestMsIn(group.rows, (row) => timeMs(row.updatedAt) ?? 0),
  );
};
