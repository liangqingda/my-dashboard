/**
 * 知识库的纯函数：分类标题回填、掌握分格式化与筛选。
 * 都不依赖 React，列表与详情共用同一套展示口径。
 */

import { EMPTY_CELL } from '../constants';
import type { StatusFilter } from '../constants';
import type {
  RecordCategory,
  RecordCommit,
  RecordStatus,
  RecordSummary,
} from '../types';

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

/** 状态筛选值 → 状态本身；`all` 返回 null 表示不过滤 */
const statusOfFilter = (filter: StatusFilter): RecordStatus | null =>
  filter === 'all' ? null : filter;

/** 按状态 + 分类筛选；分类为空串表示不按分类过滤 */
export const filterRecords = (
  records: RecordSummary[],
  status: StatusFilter,
  categoryKey: string,
): RecordSummary[] => {
  const wantedStatus = statusOfFilter(status);

  if (wantedStatus === null && categoryKey === '') {
    return records;
  }

  return records.filter(
    (record) =>
      (wantedStatus === null || record.status === wantedStatus) &&
      (categoryKey === '' || record.categoryKey === categoryKey),
  );
};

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
      categoryLabel(categoryLabels, record.categoryKey)
        .toLowerCase()
        .includes(needle),
  );
};

/**
 * 下次复习时间的毫秒值；没有排期（已掌握 / 还没排）或时间解析不出来时返回 null。
 * 这类记录不参与「按复习先后」的比较，会统一排到最后。
 */
const nextReviewMs = (record: RecordSummary): number | null => {
  if (record.nextReviewAt === null) {
    return null;
  }

  const ms = Date.parse(record.nextReviewAt);

  return Number.isNaN(ms) ? null : ms;
};

/** 最近更新时间倒序：没有时间的排最后，同一时间按 ID，保证顺序稳定 */
const compareByUpdatedDesc = (a: RecordSummary, b: RecordSummary): number => {
  const aMs = Date.parse(a.updatedAt);
  const bMs = Date.parse(b.updatedAt);
  const aValid = !Number.isNaN(aMs);
  const bValid = !Number.isNaN(bMs);

  if (aValid && bValid && aMs !== bMs) {
    return bMs - aMs;
  }

  if (aValid !== bValid) {
    return aValid ? -1 : 1;
  }

  return a.id.localeCompare(b.id);
};

/**
 * 列表展示顺序：下次复习时间最近的在前（已过期的最靠前），
 * 没排期的（已掌握 / 未排）排最后；同一时刻按最近更新倒序、再按 ID，保证顺序稳定。
 * 排序作用于全部筛选结果，页面只在此基础上截前 `LIST_LIMIT` 条。
 */
export const orderByNextReview = (
  records: RecordSummary[],
): RecordSummary[] =>
  records.toSorted((a, b) => {
    const aMs = nextReviewMs(a);
    const bMs = nextReviewMs(b);

    if (aMs === null && bMs === null) {
      return compareByUpdatedDesc(a, b);
    }

    if (aMs === null) {
      return 1;
    }

    if (bMs === null) {
      return -1;
    }

    return aMs - bMs || compareByUpdatedDesc(a, b);
  });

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
