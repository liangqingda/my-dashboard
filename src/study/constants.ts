/** 技术笔记与英语语法讲解的展示常量。 */

import type { SortDirection } from '@/hooks/useTableSort';
import { createChoiceCodec } from '@/utils/local-storage';

import type { StudyListSort, StudySortKey } from './types';

/** 表格里字段缺失时的占位，避免出现空单元格 */
export const EMPTY_CELL = '—';

/**
 * 文件夹段的段键与段名：分组展示时文件夹自成一段（网格与表格同一档），
 * 段序在固定段（目录）之下、其余条目段之上。
 */
export const FOLDER_GROUP_KEY = 'folder';

export const FOLDER_GROUP_LABEL = '文件夹';

/** 各列的自然默认方向：标题按拼音升序，更新时间新的在前；目录顺序不落列 */
export const STUDY_SORT_DEFAULTS: Record<
  Exclude<StudySortKey, 'directory'>,
  SortDirection
> = {
  title: 'asc',
  updated: 'desc',
};

/**
 * 列表顺序的五个档：表头两列的两个方向（与列标题的切换规则一致），
 * 外加「目录顺序」——按这一层目录篇里的链接先后排。
 */
export const STUDY_LIST_SORT_OPTIONS: Array<{
  value: StudyListSort;
  label: string;
}> = [
  { label: '更新时间 · 新在前', value: 'updated-desc' },
  { label: '更新时间 · 旧在前', value: 'updated-asc' },
  { label: '标题 · A→Z', value: 'title-asc' },
  { label: '标题 · Z→A', value: 'title-desc' },
  { label: '目录顺序', value: 'directory' },
];

/** 没选过时的列表顺序：与全站列表口径一致，最近更新的在前 */
export const DEFAULT_STUDY_LIST_SORT: StudyListSort = 'updated-desc';

/** 列表顺序的编解码：存储被清掉、被手工改坏都回落默认档 */
export const STUDY_LIST_SORT_CODEC = createChoiceCodec<StudyListSort>(
  STUDY_LIST_SORT_OPTIONS.map((option) => option.value),
  DEFAULT_STUDY_LIST_SORT,
);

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
