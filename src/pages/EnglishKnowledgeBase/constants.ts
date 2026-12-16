/**
 * 知识库模块的常量：状态文案、筛选选项与占位符。
 * 分类的键与中文标题**不在这里**：唯一来源是记录仓库的 `categories.json`，由中间件随数据下发。
 */

import type { MantineColor } from '@mantine/core';

import type { SortDirection } from '@/hooks/useTableSort';

import type { KnowledgeSort, KnowledgeSortKey, RecordStatus } from './types';

/** 字段缺失时的占位，避免出现空单元格 */
export const EMPTY_CELL = '—';

/** 状态文案 */
export const STATUS_LABELS: Record<RecordStatus, string> = {
  familiar: '熟悉',
  learning: '学习中',
  mastered: '已掌握',
};

/** 状态徽标颜色：学习中低调、熟悉主色、已掌握用成功色 */
export const STATUS_COLORS: Record<RecordStatus, MantineColor> = {
  familiar: 'blue',
  learning: 'gray',
  mastered: 'teal',
};

/** 状态筛选值：`all` 表示不过滤 */
export type StatusFilter = 'all' | RecordStatus;

/** 状态筛选的分段选项：顺序按学习推进（学习中 → 熟悉 → 已掌握） */
export const STATUS_FILTERS: Array<{
  label: string;
  value: StatusFilter;
}> = [
  { label: '全部', value: 'all' },
  { label: '学习中', value: 'learning' },
  { label: '熟悉', value: 'familiar' },
  { label: '已掌握', value: 'mastered' },
];

/** 分类下拉里「不按分类筛选」的选项，值为空串 */
export const ALL_CATEGORIES = '';

/** 默认筛选：先看全部，按下次复习就近排序 */
export const DEFAULT_STATUS_FILTER: StatusFilter = 'all';

/** 表格默认排序：下次复习最近的在前（已过期的最靠前），没排期的沉到最后 */
export const DEFAULT_KNOWLEDGE_SORT: KnowledgeSort = {
  direction: 'asc',
  key: 'nextReview',
};

/** 各列的自然默认方向：下次复习最近的在前、最近更新新的在前 */
export const KNOWLEDGE_SORT_DEFAULTS: Record<KnowledgeSortKey, SortDirection> = {
  nextReview: 'asc',
  updated: 'desc',
};

/** 关键词搜索框的占位文案：说明能搜哪几类字段 */
export const SEARCH_PLACEHOLDER = '搜索标题 / 分类 / ID';

/** 搜索框宽度：够放下常见关键词，又不把筛选行挤换行 */
export const SEARCH_WIDTH = 208;

/** 首屏骨架屏的行数：只为给一个「正在读」的形状，不假装有数据 */
export const SKELETON_ROWS: readonly number[] = [0, 1, 2, 3, 4];

/**
 * 列表最多展示的条数：搜索与筛选始终作用于全库，只在展示前截断，
 * 所以「没有符合筛选的结果」不会因为只取了前 20 条而误判。
 */
export const LIST_LIMIT = 20;
