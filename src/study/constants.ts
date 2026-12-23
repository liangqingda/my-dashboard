/** 技术笔记与英语语法讲解的展示常量。 */

import type { SortDirection } from '@/hooks/useTableSort';

import type { StudySort, StudySortKey } from './types';

/** 表格里字段缺失时的占位，避免出现空单元格 */
export const EMPTY_CELL = '—';

/** 表格默认排序：更新时间新的在前——学习笔记按「最近写了哪篇」看得最多 */
export const DEFAULT_STUDY_SORT: StudySort = {
  direction: 'desc',
  key: 'updated',
};

/** 各列的自然默认方向：标题按拼音升序，更新时间新的在前 */
export const STUDY_SORT_DEFAULTS: Record<StudySortKey, SortDirection> = {
  title: 'asc',
  updated: 'desc',
};

/** 筛选面板的宽度与最大高度：只有关键词一行 + 分类清单，比方案页窄一点 */
export const FILTER_PANEL_WIDTH = 264;

export const FILTER_PANEL_MAX_HEIGHT = 'min(68vh, 560px)';

/**
 * 展示形态：文件夹网格（默认）与表格。
 * 第一项是默认档——没切过、存储被清掉的页面进来就是网格。
 */
export const VIEW_MODES = ['grid', 'table'] as const;

/** 这一页可切的展示形态 */
export type StudyViewMode = (typeof VIEW_MODES)[number];

/**
 * 正文缓存的范围：最多留这么多篇、最久认这么久。
 * 命中缓存就不再重取，TTL 是正文唯一的时间兜底（过期按「没缓存」重取）。
 */
export const NOTE_CACHE_LIMIT = 20;

export const NOTE_CACHE_TTL_MS = 10 * 60 * 1000;
