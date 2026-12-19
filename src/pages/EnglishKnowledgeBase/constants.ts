/**
 * 知识库模块的常量：状态文案、筛选选项与占位符。
 * 分类的键与中文标题**不在这里**：唯一来源是记录仓库的 `categories.json`，由中间件随数据下发。
 */

import type { MantineColor } from '@mantine/core';

import type { SortDirection } from '@/hooks/useTableSort';
import { scopedStorageKey } from '@/utils/page-storage';

import type { KnowledgeSort, KnowledgeSortKey, RecordStatus } from './types';

/** 字段缺失时的占位，避免出现空单元格 */
export const EMPTY_CELL = '—';

/**
 * 这一页在 localStorage 里的页面标识：对应路由 `/english/knowledge-base`
 * （拼法见 `@/utils/page-storage`）。
 */
export const KNOWLEDGE_STORAGE_SCOPE = 'english-knowledge-base';

/**
 * 展示形态：文件夹网格（默认）与表格。
 * 第一项是默认档——没切过、存储被清掉的页面进来就是网格。
 */
export const VIEW_MODES = ['grid', 'table'] as const;

/** 这一页可切的展示形态 */
export type KnowledgeViewMode = (typeof VIEW_MODES)[number];

/** 展示形态的存储键：刷新页面后保持上次切到的形态 */
export const VIEW_MODE_STORAGE_KEY = scopedStorageKey(
  KNOWLEDGE_STORAGE_SCOPE,
  'view-mode',
);

/**
 * 分组开关的存储键：默认开启，显式关过才记住关（见 `ON_FLAG_CODEC`）。
 * 只作用在表格上——网格本来就按分类分文件夹。
 */
export const GROUPED_STORAGE_KEY = scopedStorageKey(
  KNOWLEDGE_STORAGE_SCOPE,
  'grouped',
);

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

/** 状态筛选值：固定三档状态，没有「全部」入口 */
export type StatusFilter = RecordStatus;

/** 状态筛选的分段选项：顺序按学习推进（学习中 → 熟悉 → 已掌握） */
export const STATUS_FILTERS: Array<{
  label: string;
  value: StatusFilter;
}> = [
  { label: '学习中', value: 'learning' },
  { label: '熟悉', value: 'familiar' },
  { label: '已掌握', value: 'mastered' },
];

/**
 * 分类多选清单里「未分类」的占位键：记录分类键是空串时，勾选集合里换这个值指代，
 * 真要匹配时再换回空串（见 `utils/records.ts` 的筛选口径）。
 */
export const UNCATEGORIZED_CATEGORY = '__uncategorized__';

/** 默认筛选：进来先看学习中，按最近更新倒序 */
export const DEFAULT_STATUS_FILTER: StatusFilter = 'learning';

/** 表格默认排序：最近更新新的在前，没更新时间的沉到最后 */
export const DEFAULT_KNOWLEDGE_SORT: KnowledgeSort = {
  direction: 'desc',
  key: 'updated',
};

/** 各列的自然默认方向：下次复习最近的在前、最近更新新的在前 */
export const KNOWLEDGE_SORT_DEFAULTS: Record<KnowledgeSortKey, SortDirection> = {
  nextReview: 'asc',
  updated: 'desc',
};

/** 排序键的中文文案：标题旁说明「按什么取前 20 条」用 */
export const SORT_LABELS: Record<KnowledgeSortKey, string> = {
  nextReview: '下次复习',
  updated: '最近更新',
};

/** 关键词搜索框的占位文案：说明能搜哪几类字段 */
export const SEARCH_PLACEHOLDER = '搜索标题 / 分类 / ID';

/** 首屏骨架屏的行数：只为给一个「正在读」的形状，不假装有数据 */
export const SKELETON_ROWS: readonly number[] = [0, 1, 2, 3, 4];

/**
 * 每个分类最多展示的条数：搜索与筛选始终作用于全库，截断只发生在分类内，
 * 所以「没有符合筛选的结果」不会因为截条而误判。
 */
export const LIST_LIMIT = 20;
