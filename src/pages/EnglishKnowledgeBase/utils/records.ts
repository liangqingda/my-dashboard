/**
 * 知识库的纯函数：分类标题回填、掌握分格式化与筛选。
 * 都不依赖 React，列表与详情共用同一套展示口径。
 */

import { EMPTY_CELL, STATUS_LABELS, UNCATEGORIZED_CATEGORY } from '../constants';
import type { StatusFilter } from '../constants';
import type {
  KnowledgeSort,
  RecordCategory,
  RecordCommit,
  RecordSummary,
} from '../types';

/** 一条记录的类型段：网格的条目类型段与表格分组同一套（学习中 / 熟悉 / 已掌握） */
export const recordTag = (record: RecordSummary): { key: string; label: string } => ({
  key: record.status,
  label: STATUS_LABELS[record.status],
});

/** 分类键 → 中文标题；清单里没声明的分类直接用键名兜底，不静默隐藏 */
export const buildCategoryLabels = (
  categories: RecordCategory[],
): Map<string, string> =>
  new Map(categories.map((category) => [category.key, category.label]));

/** 分类键的中文标题：清单缺这一项时回落键名 */
export const categoryLabel = (
  labels: Map<string, string>,
  key: string,
): string => labels.get(key) ?? key;

/** 未分类记录的段名 / 清单条目名 */
export const UNCATEGORIZED_LABEL = '未分类';

/** 清单占位键 → 真实分类键：未分类占位换回空串，匹配时用 */
const realCategoryKey = (key: string): string =>
  key === UNCATEGORIZED_CATEGORY ? '' : key;

/** 真实分类键 → 清单占位键：空串换未分类占位，勾选集合里用 */
export const checklistCategoryKey = (key: string): string =>
  key === '' ? UNCATEGORIZED_CATEGORY : key;

/** 清单 / 分组条目名：空键用「未分类」，其余走清单（没声明回落键名） */
export const checklistCategoryLabel = (
  labels: Map<string, string>,
  key: string,
): string => (key === '' ? UNCATEGORIZED_LABEL : categoryLabel(labels, key));

/**
 * 按状态 + 多选分类筛选；状态给 `all` 表示不按状态筛（三档一起看）。
 * 分类集合为空表示一项都没勾，筛成空列表。
 */
export const filterRecords = (
  records: RecordSummary[],
  status: StatusFilter,
  categoryKeys: string[],
): RecordSummary[] =>
  records.filter(
    (record) =>
      (status === 'all' || record.status === status) &&
      categoryKeys.some(
        (key) => record.categoryKey === realCategoryKey(key),
      ),
  );

/**
 * 关键词搜索：标题、分类中文标题、记录 ID 三处任一处包含即命中，忽略大小写与首尾空白。
 * 只过滤列表已有的摘要字段——不回服务端重查，也不为了搜索去把每条的讲解正文拉下来。
 */
export const searchRecords = (
  records: RecordSummary[],
  keyword: string,
  categoryLabels: Map<string, string>,
): RecordSummary[] => {
  const needle = keyword.trim().toLowerCase();

  if (!needle) {
    return records;
  }

  return records.filter(
    (record) =>
      record.title.toLowerCase().includes(needle) ||
      record.id.toLowerCase().includes(needle) ||
      checklistCategoryLabel(categoryLabels, record.categoryKey)
        .toLowerCase()
        .includes(needle),
  );
};

/** 时间串（ISO 8601）的毫秒值；空串或解析不出来返回 null（排序里沉到最后） */
const timeMs = (iso: string | null): number | null => {
  if (iso === null || iso === '') {
    return null;
  }

  const ms = Date.parse(iso);

  return Number.isNaN(ms) ? null : ms;
};

/**
 * 缺值的比较：两边都有值才比大小并取方向，缺值的一方两个方向都沉到最后——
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

/**
 * 列表展示顺序：按当前排序列与方向排。「下次复习」比复习时间、「最近更新」比更新时间，
 * 缺值一律沉到最后；主键相同时按最近更新倒序、再按 ID 升序，保证同一份数据每次排出来一样。
 * 排序作用于传入的这一份记录；截断口径由 `slicePerCategory` 按分类各自截，这里不负责条数上限。
 */
export const sortRecords = (
  records: RecordSummary[],
  sort: KnowledgeSort,
): RecordSummary[] => {
  const factor = sort.direction === 'asc' ? 1 : -1;

  return records.toSorted((a, b) => {
    const primary =
      sort.key === 'nextReview'
        ? compareOptional(timeMs(a.nextReviewAt), timeMs(b.nextReviewAt), factor)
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

/**
 * 每个「状态 × 分类」组合各自截取前 `limit` 条：先在组合内按当前排序列排好、各留前几条，
 * 再按组合首现顺序合并回一份。全局顺序由调用方在合并后再 `sortRecords` 排一遍，
 * 这里只负责「每个状态下每个分类最多几条」的口径——避免一个大组合把其他组合挤出列表与文件夹。
 */
export const slicePerCategory = (
  records: RecordSummary[],
  sort: KnowledgeSort,
  limit: number,
): RecordSummary[] => {
  const buckets = new Map<string, RecordSummary[]>();

  for (const record of records) {
    const bucketKey = `${record.status}\u001f${record.categoryKey}`;

    buckets.set(bucketKey, [...(buckets.get(bucketKey) ?? []), record]);
  }

  return [...buckets.values()].flatMap((rows) =>
    sortRecords(rows, sort).slice(0, limit),
  );
};

/** 掌握分展示：未评过分为占位，其余保留一位小数 */
export const formatScore = (score: number | null): string =>
  score === null ? EMPTY_CELL : score.toFixed(1);

/** 连续满分抽查次数：学习中的记录没有这个计数，显示占位而不是 0 */
export const formatTenStreak = (streak: number | null): string =>
  streak === null ? EMPTY_CELL : `${streak} 次`;

/**
 * 删除后那条提示：记录已经删掉了，但提交 / 推送可能没成——一层层如实说，
 * 别把「没有 hash」当成「没有提交」直接吞掉。
 */
export const describeDelete = (commit: RecordCommit): string => {
  if (commit.error) {
    return `记录已删除，但自动提交失败：${commit.error}`;
  }

  if (!commit.hash) {
    return '记录已删除';
  }

  if (commit.pushError) {
    return `记录已删除并提交 ${commit.hash}（${commit.pushError}）`;
  }

  return `记录已删除，已提交并推送 ${commit.hash}`;
};
