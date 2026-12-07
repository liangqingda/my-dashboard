/**
 * 技术知识库模块的常量：状态文案、筛选选项与占位符。
 * 分类的键与中文标题不在这里：唯一来源是 learn-tech 的索引，由中间件随数据下发。
 */

import type { MantineColor } from '@mantine/core';

import type { TechStatus } from './types';

/** 字段缺失时的占位，避免出现空单元格 */
export const EMPTY_CELL = '—';

/** 状态文案：与 learn-tech 笔记表头保持一致 */
export const STATUS_LABELS: Record<TechStatus, string> = {
  learning: '在学',
  mastered: '已掌握',
};

/** 状态徽标颜色：在学低调、已掌握用成功色 */
export const STATUS_COLORS: Record<TechStatus, MantineColor> = {
  learning: 'gray',
  mastered: 'teal',
};

/** 状态筛选值：`all` 表示不过滤 */
export type StatusFilter = 'all' | TechStatus;

/** 状态筛选的分段选项：顺序按学习推进（在学 → 已掌握） */
export const STATUS_FILTERS: Array<{
  label: string;
  value: StatusFilter;
}> = [
  { label: '全部', value: 'all' },
  { label: '在学', value: 'learning' },
  { label: '已掌握', value: 'mastered' },
];

/** 分类下拉里「不按分类筛选」的选项，值为空串 */
export const ALL_CATEGORIES = '';

/** 默认筛选：先看全部 */
export const DEFAULT_STATUS_FILTER: StatusFilter = 'all';

/** 关键词搜索框的占位文案：说明能搜哪几类字段 */
export const SEARCH_PLACEHOLDER = '搜索标题 / 结论 / 标签';

/** 搜索框宽度：够放下常见关键词，又不把筛选行挤换行 */
export const SEARCH_WIDTH = 208;

/** 首屏骨架屏的行数：只为给一个「正在读」的形状，不假装有数据 */
export const SKELETON_ROWS: readonly number[] = [0, 1, 2, 3, 4];
