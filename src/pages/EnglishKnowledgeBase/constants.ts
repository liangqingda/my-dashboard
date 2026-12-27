/**
 * 知识库模块的常量：状态文案、筛选选项与占位符。
 * 分类的键与中文标题**不在这里**：唯一来源是记录仓库的 `categories.json`，由中间件随数据下发。
 */

import type { MantineColor } from '@mantine/core';

import type { SortDirection } from '@/hooks/useTableSort';
import { createChoiceParamCodec } from '@/utils/filter-query';
import { scopedStorageKey } from '@/utils/page-storage';

import type { KnowledgeSort, KnowledgeSortKey, RecordStatus } from './types';

/** 字段缺失时的占位，避免出现空单元格 */
export { EMPTY_CELL } from '@/utils/empty-cell';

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
 * 表格按分类切段；网格按学习状态（学习中 / 熟悉 / 已掌握）切段，分类仍是文件夹。
 */
export const GROUPED_STORAGE_KEY = scopedStorageKey(
  KNOWLEDGE_STORAGE_SCOPE,
  'grouped',
);

/** 上次停留的下钻目录层级：从菜单重新进入时回原目录 */
export const TRAIL_STORAGE_KEY = scopedStorageKey(
  KNOWLEDGE_STORAGE_SCOPE,
  'trail',
);

/**
 * 分组收起集合的存储键：收起哪几段（学习状态 / 文件夹段）刷新后保持。
 * 网格与表格传同一个键，一份集合管两档。
 */
export const GROUP_COLLAPSE_STORAGE_KEY = scopedStorageKey(
  KNOWLEDGE_STORAGE_SCOPE,
  'group-collapse',
);

/** 状态文案 */
export const STATUS_LABELS: Record<RecordStatus, string> = {
  familiar: '熟悉',
  learning: '学习中',
  mastered: '已掌握',
};

/** 状态徽标颜色：学习中低调、熟悉信息蓝、已掌握用成功色 */
export const STATUS_COLORS: Record<RecordStatus, MantineColor> = {
  familiar: 'blue',
  learning: 'gray',
  mastered: 'teal',
};

/** 状态筛选值：三档状态 + 「全部」（不按状态筛） */
export type StatusFilter = RecordStatus | 'all';

/** 状态筛选的地址栏参数名：缺省档「全部」不写参数 */
export const STATUS_PARAM = 's';

/** 状态筛选的分段选项：「全部」在最前，其后按学习推进（学习中 → 熟悉 → 已掌握） */
export const STATUS_FILTERS: Array<{
  label: string;
  value: StatusFilter;
}> = [
  { label: '全部', value: 'all' },
  { label: '学习中', value: 'learning' },
  { label: '熟悉', value: 'familiar' },
  { label: '已掌握', value: 'mastered' },
];

/**
 * 分类多选清单里「未分类」的占位键：记录分类键是空串时，勾选集合里换这个值指代，
 * 真要匹配时再换回空串（见 `utils/records.ts` 的筛选口径）。
 */
export const UNCATEGORIZED_CATEGORY = '__uncategorized__';

/** 默认筛选：进来先看全部状态（含学习中 / 熟悉 / 已掌握），按最近更新倒序 */
export const DEFAULT_STATUS_FILTER: StatusFilter = 'all';

/** 状态筛选的编解码：只认四档，读不出来的值回落「全部」；缺省档不写进地址栏 */
export const STATUS_PARAM_CODEC = createChoiceParamCodec<StatusFilter>(
  STATUS_FILTERS.map((filter) => filter.value),
  DEFAULT_STATUS_FILTER,
);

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

/** 排序键的中文文案：标题旁说明「按什么取前几条」用（条数取 `LIST_LIMIT`） */
export const SORT_LABELS: Record<KnowledgeSortKey, string> = {
  nextReview: '下次复习',
  updated: '最近更新',
};

/** 关键词搜索框的占位文案：说明能搜哪几类字段 */
export const SEARCH_PLACEHOLDER = '搜索标题 / 分类 / ID';

/**
 * 每个「状态 × 分类」组合最多展示的条数：搜索与筛选始终作用于全库，截断只发生在组合内，
 * 所以「没有符合筛选的结果」不会因为截条而误判。
 */
export const LIST_LIMIT = 50;
