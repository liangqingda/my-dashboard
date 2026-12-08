/**
 * 技术笔记模块的常量。
 * 分类的键、中文标题不在这里：唯一来源是 learn-tech 的索引，由中间件随数据下发。
 */

import { createChoiceCodec, type StoredCodec } from '@/utils/local-storage';
import { scopedStorageKey } from '@/utils/page-storage';

import type { NotesTimeRange } from './types';

/** 表格里字段缺失时的占位，避免出现空单元格 */
export const EMPTY_CELL = '—';

/**
 * 这一页在 localStorage 里的页面标识：对应路由 `/tech/notes`
 * （拼法见 `@/utils/page-storage`）。
 */
export const NOTES_STORAGE_SCOPE = 'tech-notes';

/**
 * 笔记正文缓存的范围：最多留这么多篇、最久认这么久，口径与英语笔记页一致。
 */
export const NOTE_CACHE_LIMIT = 20;

export const NOTE_CACHE_TTL_MS = 10 * 60 * 1000;

/**
 * 原样存字符串的编解码：没写过就是空串。
 * 列表的关键词、指定日期与分类键都用它——三者都只是「一段原样保留的文本」。
 */
export const TEXT_CODEC: StoredCodec<string> = {
  decode: (raw) => raw ?? '',
  encode: (value) => value,
};

/**
 * 列表筛选的存储键：关键词、时间范围、指定日期、分类分四个键存。
 * 和英语笔记页一样黏住——刷新页面重新进入仍沿用上次的条件。
 */
export const NOTES_FILTER_KEYWORD_STORAGE_KEY = scopedStorageKey(
  NOTES_STORAGE_SCOPE,
  'notes-filter-keyword',
);

export const NOTES_FILTER_RANGE_STORAGE_KEY = scopedStorageKey(
  NOTES_STORAGE_SCOPE,
  'notes-filter-range',
);

export const NOTES_FILTER_DATE_STORAGE_KEY = scopedStorageKey(
  NOTES_STORAGE_SCOPE,
  'notes-filter-date',
);

export const NOTES_FILTER_CATEGORY_STORAGE_KEY = scopedStorageKey(
  NOTES_STORAGE_SCOPE,
  'notes-filter-category',
);

/**
 * 分组显示的存储键：刷新页面后保持上次的选择。
 * 默认关闭——与改动前一样平铺，用户自己打开才按分类切段。
 */
export const GROUPED_STORAGE_KEY = scopedStorageKey(
  NOTES_STORAGE_SCOPE,
  'grouped',
);

/** 时间范围的编解码：只认六档，写坏的存储值回落「全部时间」 */
export const NOTES_FILTER_RANGE_CODEC = createChoiceCodec<NotesTimeRange>(
  ['all', 'hour', 'day', 'week', 'month', 'date'],
  'all',
);
