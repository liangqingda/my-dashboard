/**
 * 公考页的纯函数：分类映射、复习状态文案、筛选、排序与看板分列。
 * 都不依赖 React，看板、表格与预览共用同一套展示口径。
 */

import dayjs from 'dayjs';

import { formatDateTime } from '@/utils/format';
import { pathMatchesQuery } from '@/utils/path-search';

import type {
  GovJobCategory,
  GovJobCategoryMaps,
  GovJobColumn,
  GovJobDue,
  GovJobFilterCondition,
  GovJobItem,
  GovJobKind,
  GovJobRow,
  GovJobSort,
} from '../types';

/** 条目类型的中文标题 */
export const KIND_LABELS: Record<GovJobKind, string> = {
  error: '错题',
  note: '知识点',
  practice: '练习记录',
};

/** 类型徽标的色系：错题用红、知识点用蓝、练习记录用灰 */
export const KIND_BADGE_COLORS: Record<GovJobKind, 'blue' | 'red' | 'gray'> = {
  error: 'red',
  note: 'blue',
  practice: 'gray',
};

/** 分类键 → 标题 / 图标 / 列顺序；清单缺失时看板回落键名 */
export const buildCategoryMaps = (
  categories: GovJobCategory[],
): GovJobCategoryMaps => ({
  icons: new Map(categories.map((category) => [category.key, category.icon])),
  labels: new Map(categories.map((category) => [category.key, category.name])),
  orders: new Map(categories.map((category, index) => [category.key, index])),
});

/** 分类键的中文标题：清单没声明时回落键名，不让条目静默消失 */
export const categoryLabel = (
  maps: GovJobCategoryMaps,
  key: string,
): string => maps.labels.get(key) ?? key;

/** 分类键的图标：清单没声明时为空串 */
export const categoryIcon = (
  maps: GovJobCategoryMaps,
  key: string,
): string => maps.icons.get(key) ?? '';

/** 时间串的毫秒值；空串或解析不出来返回 null（排序里沉到最后） */
const timeMs = (iso: string): number | null => {
  if (iso === '') {
    return null;
  }

  const parsed = Date.parse(iso);

  return Number.isNaN(parsed) ? null : parsed;
};

/** 「下次复习」的毫秒值；没排期为 null */
const nextReviewMs = (item: GovJobItem): number | null =>
  item.nextReviewAt === null ? null : timeMs(item.nextReviewAt);

/** 与今天相差的天数：今天 0、明天 1、昨天 -1；没排期为 null */
export const daysFromToday = (iso: string | null): number | null => {
  if (iso === null) {
    return null;
  }

  const day = dayjs(iso);

  return day.isValid() ? day.startOf('day').diff(dayjs().startOf('day'), 'day') : null;
};

/**
 * 「下次复习」的展示文案：未排期 / 逾期 N 天 / 今天 / 明天 / 月-日。
 * 只做展示，不参与筛选阈值——阈值统一在 `dueMatch` 里。
 */
export const nextReviewLabel = (iso: string | null): string => {
  const diff = daysFromToday(iso);

  if (diff === null) {
    return '未排期';
  }

  if (diff < 0) {
    return `逾期 ${-diff} 天`;
  }

  if (diff === 0) {
    return '今天';
  }

  if (diff === 1) {
    return '明天';
  }

  return dayjs(iso ?? undefined).format('MM-DD');
};

/** 「更新时间」的展示文案；读不出来返回空串，由调用方回落占位符 */
export const updatedLabel = (iso: string): string => {
  const ms = timeMs(iso);

  return ms === null ? '' : formatDateTime(ms);
};

/** 关键词是否命中：路径、记录 ID、标题、摘要、标签与分类名 */
const keywordMatch = (
  item: GovJobItem,
  keyword: string,
  maps: GovJobCategoryMaps,
): boolean => {
  const needle = keyword.trim().toLowerCase();

  if (needle === '') {
    return true;
  }

  const pathHit = pathMatchesQuery(item.name, needle);

  return (
    pathHit ||
    [
      item.id,
      item.title,
      item.summary,
      item.tags.join(' '),
      categoryLabel(maps, item.categoryKey),
    ].some((text) => text.toLowerCase().includes(needle))
  );
};

/** 复习状态过滤：已过期 / 今天到期 / 7 天内到期 / 未排期 */
const dueMatch = (item: GovJobItem, due: GovJobDue): boolean => {
  if (due === 'all') {
    return true;
  }

  const diff = daysFromToday(item.nextReviewAt);

  if (due === 'unscheduled') {
    return diff === null;
  }

  if (diff === null) {
    return false;
  }

  if (due === 'overdue') {
    return diff < 0;
  }

  if (due === 'today') {
    return diff === 0;
  }

  return diff >= 0 && diff <= 7;
};

/** 按当前条件过滤条目：分类清单已就绪却一个都没勾时返回空列表 */
export const filterItems = (
  items: GovJobItem[],
  condition: GovJobFilterCondition,
  maps: GovJobCategoryMaps,
): GovJobItem[] => {
  if (condition.categoryKeys.length === 0 && maps.labels.size > 0) {
    return [];
  }

  const categories = new Set(condition.categoryKeys);

  return items.filter(
    (item) =>
      keywordMatch(item, condition.keyword, maps) &&
      categories.has(item.categoryKey) &&
      dueMatch(item, condition.due),
  );
};

/** 是不是到期：已过期 + 今天到期（与标题栏「到期」同一口径） */
export const isDue = (item: GovJobItem): boolean => {
  const diff = daysFromToday(item.nextReviewAt);

  return diff !== null && diff <= 0;
};

/**
 * 缺值的比较：两边都有值才比大小并取方向，缺值的一方两个方向都沉到最后。
 * 没排期 / 读不出时间就没有可比的位置，不该因为反转方向跑到最前。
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

/** 分类的列顺序；清单没声明的分类沉到最后 */
const categoryOrder = (maps: GovJobCategoryMaps, key: string): number =>
  maps.orders.get(key) ?? Number.MAX_SAFE_INTEGER;

/**
 * 列表展示顺序：按当前排序列与方向排。
 * 分类按清单顺序、下次复习 / 更新时间比时间戳，缺值沉到最后；
 * 主键相同时按更新时间倒序、再按 ID 升序，保证同一份数据每次排出来一样。
 */
export const sortItems = (
  items: GovJobItem[],
  sort: GovJobSort,
  maps: GovJobCategoryMaps,
): GovJobItem[] => {
  const factor = sort.direction === 'asc' ? 1 : -1;

  return items.toSorted((a, b) => {
    const primary = ((): number => {
      if (sort.key === 'category') {
        const diff = categoryOrder(maps, a.categoryKey) - categoryOrder(maps, b.categoryKey);

        return diff !== 0
          ? diff * factor
          : categoryLabel(maps, a.categoryKey).localeCompare(
              categoryLabel(maps, b.categoryKey),
              'zh',
            );
      }

      return sort.key === 'nextReview'
        ? compareOptional(nextReviewMs(a), nextReviewMs(b), factor)
        : compareOptional(timeMs(a.updatedAt), timeMs(b.updatedAt), factor);
    })();

    if (primary !== 0) {
      return primary;
    }

    return (
      (timeMs(b.updatedAt) ?? 0) - (timeMs(a.updatedAt) ?? 0) ||
      a.id.localeCompare(b.id)
    );
  });
};

/** 表格行：分类、类型与两个时间都按展示口径拼好 */
export const buildRows = (
  items: GovJobItem[],
  maps: GovJobCategoryMaps,
): GovJobRow[] =>
  items.map((item) => ({
    categoryLabel: categoryLabel(maps, item.categoryKey),
    item,
    kindLabel: KIND_LABELS[item.kind],
    nextReviewLabel: nextReviewLabel(item.nextReviewAt),
    updatedLabel: updatedLabel(item.updatedAt),
  }));

/**
 * 看板分列：列序跟分类清单；清单里没声明的分类追加在最后。
 * 列内沿用表格当前的排序，空列也保留——空列本身说明「这一科还没记」。
 */
export const buildColumns = (
  items: GovJobItem[],
  categories: GovJobCategory[],
): GovJobColumn[] => {
  const buckets = new Map<string, GovJobItem[]>();

  for (const item of items) {
    const bucket = buckets.get(item.categoryKey) ?? [];

    bucket[bucket.length] = item;
    buckets.set(item.categoryKey, bucket);
  }

  const declared = new Set(categories.map((category) => category.key));
  const columns = categories.map((category) => ({
    ...category,
    items: buckets.get(category.key) ?? [],
  }));
  const extras = [...buckets.entries()]
    .filter(([key]) => !declared.has(key))
    .map(([key, list]) => ({ icon: '', items: list, key, name: key }))
    .toSorted((a, b) => a.name.localeCompare(b.name, 'zh'));

  return [...columns, ...extras];
};

/** 到期条数：已过期 + 今天到期，标题栏统计口径 */
export const countDue = (items: GovJobItem[]): number => items.filter(isDue).length;
