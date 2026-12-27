/** 技术笔记与英语语法讲解的展示常量。 */

import { createChoiceCodec } from '@/utils/local-storage';

import type { StudyListSort } from './types';

/** 表格里字段缺失时的占位，避免出现空单元格 */
export { EMPTY_CELL } from '@/utils/empty-cell';

/**
 * 文件夹段的段键与段名：分组展示时文件夹自成一段（网格与表格同一档），
 * 段序在固定段（目录）之下、其余条目段之上。
 * 段键只有 `CollectionGrid/constants` 那一份（网格、表格与收起集合全集都读它），这里只换成本页的名字。
 */
export {
  FOLDER_SECTION_KEY as FOLDER_GROUP_KEY,
  FOLDER_SECTION_LABEL as FOLDER_GROUP_LABEL,
} from '@/components/panels/CollectionGrid/constants';

/**
 * 分组展示时笔记只有这一段：文件夹另成一段，这一层的笔记一律落在「Markdown」里，
 * 目录篇排在这一段的第一位（见 `utils/study.ts` 的 `directoriesFirst`）。
 */
export const MARKDOWN_GROUP: { key: string; label: string } = {
  key: 'markdown',
  label: 'Markdown',
};

/**
 * 列表顺序的两档：更新时间固定新的在前，或按这一层目录篇里的链接先后排。
 * 只有两档，所以表头不提供点击换序——换序只在这一处。
 */
export const STUDY_LIST_SORT_OPTIONS: Array<{
  value: StudyListSort;
  label: string;
}> = [
  { label: '更新时间', value: 'updated-desc' },
  { label: '目录顺序', value: 'directory' },
];

/** 没选过时的列表顺序：与全站列表口径一致，最近更新的在前 */
const DEFAULT_STUDY_LIST_SORT: StudyListSort = 'updated-desc';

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

/** 预览弹窗正文筛选的关键词占位：技术笔记与英语语法讲解都是标题 + 正文 */
export const PREVIEW_FILTER_PLACEHOLDER = '标题、正文里搜';
